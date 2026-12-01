"use server";

import { headers } from "next/headers";
import {
  addFeedback,
  extractClientIp,
  getFeedback,
  parseFeedbackFormData,
  type AddFeedbackInput,
  type GetFeedbackParams,
  type GetFeedbackResult,
  type PublicFeedbackEntry,
} from "@repo/backend";

export type FeedbackActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/**
 * Server Action to submit feedback for any app into the `feedback` table.
 */
export async function addFeedbackAction(
  input: AddFeedbackInput | FormData,
): Promise<FeedbackActionResult<PublicFeedbackEntry>> {
  try {
    const payload =
      input instanceof FormData ? parseFeedbackFormData(input) : input;
    const headerStore = await headers();
    const clientIp = extractClientIp(headerStore);
    const data = await addFeedback(payload, { clientIp });

    return { ok: true, data };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to submit feedback.";
    return { ok: false, error: message };
  }
}

/**
 * Server Action to fetch public feedback entries from the `feedback` table.
 */
export async function getFeedbackAction(
  params: GetFeedbackParams = {},
): Promise<FeedbackActionResult<GetFeedbackResult>> {
  try {
    const data = await getFeedback(params);
    return { ok: true, data };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load feedback.";
    return { ok: false, error: message };
  }
}
