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
): Promise<AddFeedbackInput> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";

  if (
    contentType.includes("multipart/form-data") ||
    contentType.includes("application/x-www-form-urlencoded")
  ) {
    const formData = await request.formData();
    return parseFeedbackFormData(formData, app);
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

  return {
    ...(body as Omit<AddFeedbackInput, "app">),
    app,
  };
}

export async function POST(
  request: Request,
  context: { params: Promise<{ app: string }> },
) {
  try {
    const { app } = await context.params;
    const payload = await parsePayload(request, app);
    const clientIp = extractClientIp(request.headers);
    const data = await addFeedback(payload, { clientIp });

    return jsonWithCors({ ok: true, data }, 201);
  } catch (error) {
    return handleFeedbackHttpError(error);
  }
}
