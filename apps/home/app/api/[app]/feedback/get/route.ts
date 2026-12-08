import { getFeedback } from "@repo/backend";
import {
  handleFeedbackHttpError,
  jsonWithCors,
  optionsWithCors,
} from "../../../../../lib/feedback-http";

export const OPTIONS = optionsWithCors;

export async function GET(
  request: Request,
  context: { params: Promise<{ app: string }> },
) {
  try {
    const { app } = await context.params;
    const { searchParams } = new URL(request.url);

    const result = await getFeedback({
      app,
      category: searchParams.get("category"),
      status: searchParams.get("status"),
      limit: searchParams.get("limit"),
      offset: searchParams.get("offset"),
    });

    return jsonWithCors(
      {
        ok: true,
        data: result.items,
        pagination: result.pagination,
      },
      200,
    );
  } catch (error) {
    return handleFeedbackHttpError(error);
  }
}
