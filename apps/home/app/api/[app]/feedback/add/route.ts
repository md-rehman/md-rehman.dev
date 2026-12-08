import {
  addFeedback,
  extractClientIp,
  FeedbackValidationError,
  parseFeedbackFormData,
  type AddFeedbackInput,
} from "@repo/backend";
import {
  handleFeedbackHttpError,
  jsonWithCors,
  optionsWithCors,
} from "../../../../../lib/feedback-http";

export const OPTIONS = optionsWithCors;

async function parsePayload(
  request: Request,
  app: string,
): Promise<{ payload: AddFeedbackInput; honeypot: string | null }> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";

  if (
    contentType.includes("multipart/form-data") ||
    contentType.includes("application/x-www-form-urlencoded")
  ) {
    const formData = await request.formData();
    const rawHp = formData.get("_hp");
    return {
      payload: parseFeedbackFormData(formData, app),
      honeypot: typeof rawHp === "string" ? rawHp : null,
    };
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new FeedbackValidationError("Request body must be valid JSON.");
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new FeedbackValidationError("Request body must be a JSON object.");
  }

  const record = body as Record<string, unknown>;
  return {
    payload: {
      ...(record as Omit<AddFeedbackInput, "app">),
      app,
    },
    honeypot: typeof record._hp === "string" ? record._hp : null,
  };
}

export async function POST(
  request: Request,
  context: { params: Promise<{ app: string }> },
) {
  try {
    const { app } = await context.params;
    const { payload, honeypot } = await parsePayload(request, app);

    if (honeypot && honeypot.trim().length > 0) {
      return jsonWithCors({ ok: true, data: null }, 200);
    }

    const clientIp = extractClientIp(request.headers);
    const data = await addFeedback(payload, { clientIp });

    return jsonWithCors({ ok: true, data }, 201);
  } catch (error) {
    return handleFeedbackHttpError(error);
  }
}
