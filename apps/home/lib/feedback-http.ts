import { NextResponse } from "next/server";
import {
  BackendConfigError,
  FeedbackDatabaseError,
  FeedbackValidationError,
} from "@repo/backend";

export const FEEDBACK_CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
} as const;

/**
 * Create a JSON response with CORS headers for cross-origin app requests.
 */
export function jsonWithCors(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: FEEDBACK_CORS_HEADERS,
  });
}

/**
 * Handle CORS preflight requests.
 */
export function optionsWithCors() {
  return new NextResponse(null, {
    status: 204,
    headers: FEEDBACK_CORS_HEADERS,
  });
}

/**
 * Map known backend/validation errors to structured JSON HTTP responses.
 */
export function handleFeedbackHttpError(error: unknown) {
  if (error instanceof FeedbackValidationError) {
    return jsonWithCors({ ok: false, error: error.message }, 400);
  }

  if (
    error instanceof BackendConfigError ||
    error instanceof FeedbackDatabaseError
  ) {
    console.error("[feedback-api]", error);
    return jsonWithCors({ ok: false, error: error.message }, 500);
  }

  console.error("[feedback-api] Unexpected error:", error);
  return jsonWithCors(
    { ok: false, error: "An unexpected error occurred." },
    500,
  );
}
