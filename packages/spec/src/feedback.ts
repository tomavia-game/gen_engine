export const FEEDBACK_LIMITS = {
  maxChars: 2000,
  perIpPerDay: 20,
  maxList: 500,
} as const;

export interface SendFeedbackRequest {
  text: string;
  rating?: number;
}

export interface FeedbackEntry {
  id: string;
  gameId: string;
  version: number;
  at: number;
  text: string;
  rating?: number;
}

export interface FeedbackListItem extends FeedbackEntry {
  title: string;
  tagline: string;
  synopsis: string;
  thumbUrl: string;
}

export function parseFeedback(body: unknown): SendFeedbackRequest | string {
  if (!body || typeof body !== "object") return "Write some feedback first.";
  const b = body as { text?: unknown; rating?: unknown };
  const text = typeof b.text === "string" ? b.text.trim() : "";
  if (!text) return "Write some feedback first.";
  if (text.length > FEEDBACK_LIMITS.maxChars) return `Keep feedback under ${FEEDBACK_LIMITS.maxChars} characters.`;
  if (b.rating === undefined || b.rating === null) return { text };
  if (typeof b.rating !== "number" || !Number.isInteger(b.rating) || b.rating < 1 || b.rating > 5) return "A rating is 1 to 5 stars.";
  return { text, rating: b.rating };
}
