import { createHash } from "crypto";
import { createBackendSupabaseClient } from "./supabase";

export const FEEDBACK_CATEGORIES = [
  "general",
  "bug",
  "docs",
  "feature_request",
] as const;

export const FEEDBACK_STATUSES = [
  "new",
  "in_review",
  "archived",
  "resolved",
] as const;

export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

/**
 * Columns safe to expose on public read/write responses.
 * Deliberately excludes `email` and `ip_hash` to protect user privacy.
 */
export const PUBLIC_FEEDBACK_COLUMNS =
  "id, created_at, updated_at, app, rating, feedback, category, status, page_url, library_version, metadata";

const FEEDBACK_TABLE = "feedback";
const APP_SLUG_REGEX = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_FEEDBACK_LENGTH = 5000;
const MAX_EMAIL_LENGTH = 254;
const MAX_URL_LENGTH = 2048;
const MAX_VERSION_LENGTH = 64;
const MAX_METADATA_BYTES = 16 * 1024;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/**
 * Public-facing feedback record (PII columns omitted).
 */
export interface PublicFeedbackEntry {
  id: string;
  created_at: string;
  updated_at: string;
  app: string | null;
  rating: number;
  feedback: string | null;
  category: FeedbackCategory;
  status: FeedbackStatus;
  page_url: string | null;
  library_version: string | null;
  metadata: Record<string, unknown>;
}

export interface AddFeedbackInput {
  app: string;
  rating: number | string;
  feedback?: string | null;
  email?: string | null;
  category?: FeedbackCategory | string | null;
  page_url?: string | null;
  library_version?: string | null;
  metadata?: Record<string, unknown> | string | null;
}

export interface AddFeedbackContext {
  clientIp?: string | null;
}

export interface GetFeedbackParams {
  app?: string | null;
  category?: FeedbackCategory | string | null;
  status?: FeedbackStatus | string | null;
  limit?: number | string | null;
  offset?: number | string | null;
}

export interface GetFeedbackResult {
  items: PublicFeedbackEntry[];
  pagination: {
    limit: number;
    offset: number;
    total: number;
  };
}

/**
 * Thrown when incoming feedback payload or query parameters fail validation.
 */
export class FeedbackValidationError extends Error {
  readonly statusCode = 400;

  constructor(message: string) {
    super(message);
    this.name = "FeedbackValidationError";
  }
}

/**
 * Thrown when Supabase returns an unexpected database error.
 */
export class FeedbackDatabaseError extends Error {
  readonly statusCode = 500;

  constructor(message: string) {
    super(message);
    this.name = "FeedbackDatabaseError";
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Normalize and validate an app identifier slug (e.g. "react-native-ruler-date-picker").
 */
export function normalizeAppSlug(value: unknown): string {
  if (typeof value !== "string") {
    throw new FeedbackValidationError("A valid app identifier is required.");
  }

  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    throw new FeedbackValidationError("Invalid URL encoding in app identifier.");
  }

  const normalized = decoded.trim().toLowerCase();
  if (!APP_SLUG_REGEX.test(normalized)) {
    throw new FeedbackValidationError(
      "App identifier must be 1–64 characters of lowercase letters, numbers, '.', '_', or '-'.",
    );
  }

  return normalized;
}

function normalizeOptionalString(
  value: unknown,
  field: string,
  maxLength: number,
): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    throw new FeedbackValidationError(`Field '${field}' must be a string.`);
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > maxLength) {
    throw new FeedbackValidationError(
      `Field '${field}' must be at most ${maxLength} characters.`,
    );
  }
  return trimmed;
}

function normalizeRating(value: unknown): number {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : NaN;

  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 5) {
    throw new FeedbackValidationError(
      "Field 'rating' is required and must be an integer between 1 and 5.",
    );
  }
  return parsed;
}

function normalizeEmail(value: unknown): string | null {
  const email = normalizeOptionalString(value, "email", MAX_EMAIL_LENGTH);
  if (!email) return null;

  const lowercased = email.toLowerCase();
  if (!EMAIL_REGEX.test(lowercased)) {
    throw new FeedbackValidationError("Field 'email' must be a valid email address.");
  }
  return lowercased;
}

function normalizePageUrl(value: unknown): string | null {
  const pageUrl = normalizeOptionalString(value, "page_url", MAX_URL_LENGTH);
  if (!pageUrl) return null;

  if (pageUrl.startsWith("/")) {
    return pageUrl;
  }

  try {
    const parsed = new URL(pageUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new FeedbackValidationError(
        "Field 'page_url' must use http, https, or a relative path.",
      );
    }
    return pageUrl;
  } catch (err) {
    if (err instanceof FeedbackValidationError) throw err;
    throw new FeedbackValidationError("Field 'page_url' must be a valid URL.");
  }
}

function normalizeEnum<T extends readonly string[]>(
  value: unknown,
  allowed: T,
  field: string,
): T[number] | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  if (typeof value !== "string") {
    throw new FeedbackValidationError(`Field '${field}' must be a string.`);
  }
  const normalized = value.trim().toLowerCase();
  if (!normalized) return undefined;
  if (!allowed.includes(normalized)) {
    throw new FeedbackValidationError(
      `Invalid ${field} '${normalized}'. Allowed values: ${allowed.join(", ")}.`,
    );
  }
  return normalized as T[number];
}

function normalizeMetadata(value: unknown): Record<string, unknown> {
  if (value === undefined || value === null || value === "") {
    return {};
  }

  let obj: unknown = value;
  if (typeof value === "string") {
    try {
      obj = JSON.parse(value);
    } catch {
      throw new FeedbackValidationError("Field 'metadata' must be valid JSON.");
    }
  }

  if (!isPlainObject(obj)) {
    throw new FeedbackValidationError("Field 'metadata' must be a JSON object.");
  }

  const serialized = JSON.stringify(obj);
  if (Buffer.byteLength(serialized, "utf8") > MAX_METADATA_BYTES) {
    throw new FeedbackValidationError(
      `Field 'metadata' exceeds maximum size of ${MAX_METADATA_BYTES} bytes.`,
    );
  }

  return obj;
}

function normalizePositiveInt(
  value: unknown,
  field: string,
  fallback: number,
  max: number,
): number {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new FeedbackValidationError(
      `Parameter '${field}' must be a non-negative integer.`,
    );
  }
  return Math.min(parsed, max);
}

/**
 * Extract the client IP address from incoming request headers.
 */
export function extractClientIp(headersLike: {
  get(name: string): string | null;
}): string | null {
  const forwarded = headersLike.get("x-forwarded-for");
  if (forwarded) {
    const firstIp = forwarded.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }
  const realIp = headersLike.get("x-real-ip")?.trim();
  return realIp || null;
}

/**
 * Hash a client IP with an optional server salt before storing in `ip_hash`.
 */
export function hashClientIp(ip?: string | null): string | null {
  if (!ip) return null;
  const trimmed = ip.trim();
  if (!trimmed) return null;

  const salt = process.env.FEEDBACK_IP_SALT ?? "";
  return createHash("sha256").update(`${salt}:${trimmed}`).digest("hex");
}

/**
 * Convert a FormData submission into an `AddFeedbackInput` payload.
 */
export function parseFeedbackFormData(
  formData: FormData,
  appOverride?: string,
): AddFeedbackInput {
  const readString = (key: string): string | null => {
    const entry = formData.get(key);
    return typeof entry === "string" ? entry : null;
  };

  return {
    app: appOverride ?? readString("app") ?? "",
    rating: readString("rating") ?? "",
    feedback: readString("feedback"),
    email: readString("email"),
    category: readString("category"),
    page_url: readString("page_url"),
    library_version: readString("library_version"),
    metadata: readString("metadata"),
  };
}

/**
 * Insert a new feedback entry into the Supabase `feedback` table.
 */
export async function addFeedback(
  input: AddFeedbackInput,
  context: AddFeedbackContext = {},
): Promise<PublicFeedbackEntry> {
  const app = normalizeAppSlug(input.app);
  const rating = normalizeRating(input.rating);
  const feedback = normalizeOptionalString(
    input.feedback,
    "feedback",
    MAX_FEEDBACK_LENGTH,
  );
  const email = normalizeEmail(input.email);
  const category =
    normalizeEnum(input.category, FEEDBACK_CATEGORIES, "category") ?? "general";
  const page_url = normalizePageUrl(input.page_url);
  const library_version = normalizeOptionalString(
    input.library_version,
    "library_version",
    MAX_VERSION_LENGTH,
  );
  const metadata = normalizeMetadata(input.metadata);
  const ip_hash = hashClientIp(context.clientIp);

  const supabase = createBackendSupabaseClient();

  const { data, error } = await supabase
    .from(FEEDBACK_TABLE)
    .insert({
      app,
      rating,
      feedback,
      email,
      category,
      page_url,
      library_version,
      metadata,
      ip_hash,
    })
    .select(PUBLIC_FEEDBACK_COLUMNS)
    .single();

  if (error) {
    throw new FeedbackDatabaseError(
      `Failed to save feedback: ${error.message}`,
    );
  }

  return data as unknown as PublicFeedbackEntry;
}

/**
 * Fetch public feedback entries from the Supabase `feedback` table.
 * Explicitly excludes PII (`email`, `ip_hash`).
 */
export async function getFeedback(
  params: GetFeedbackParams = {},
): Promise<GetFeedbackResult> {
  const app =
    params.app !== undefined && params.app !== null && params.app !== ""
      ? normalizeAppSlug(params.app)
      : undefined;
  const category = normalizeEnum(
    params.category,
    FEEDBACK_CATEGORIES,
    "category",
  );
  const status = normalizeEnum(params.status, FEEDBACK_STATUSES, "status");
  const limit = Math.max(
    1,
    normalizePositiveInt(params.limit, "limit", DEFAULT_LIMIT, MAX_LIMIT),
  );
  const offset = normalizePositiveInt(
    params.offset,
    "offset",
    0,
    Number.MAX_SAFE_INTEGER,
  );

  const supabase = createBackendSupabaseClient();

  let query = supabase
    .from(FEEDBACK_TABLE)
    .select(PUBLIC_FEEDBACK_COLUMNS, { count: "exact" })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (app) {
    query = query.eq("app", app);
  }
  if (category) {
    query = query.eq("category", category);
  }
  if (status) {
    query = query.eq("status", status);
  }

  const { data, error, count } = await query;

  if (error) {
    throw new FeedbackDatabaseError(
      `Failed to fetch feedback: ${error.message}`,
    );
  }

  return {
    items: (data ?? []) as unknown as PublicFeedbackEntry[],
    pagination: {
      limit,
      offset,
      total: count ?? 0,
    },
  };
}
