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

export type FeedbackActionInput = (AddFeedbackInput & { _hp?: string }) | FormData;

export type FeedbackActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/**
 * Server Action to submit feedback for any app into the `feedback` table.
 */
export async function addFeedbackAction(
  input: FeedbackActionInput,
): Promise<FeedbackActionResult<PublicFeedbackEntry | null>> {
  try {
    const honeypot =
      input instanceof FormData ? input.get("_hp") : input._hp;
    if (typeof honeypot === "string" && honeypot.trim().length > 0) {
      // Silently drop automated bot submissions
      return { ok: true, data: null };
    }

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
