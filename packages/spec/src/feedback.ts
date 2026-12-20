/**
 * Feedback players leave on a game from its play page (POST /api/games/:id/feedback), and the
 * operator's list of it (GET /api/feedback, behind a key). Stored privately: never in the public
 * bucket and never under /api/files/. Additive contract: nothing else reads these records.
 */
export const FEEDBACK_LIMITS = {
  /** Longest feedback text, in characters. */
  maxChars: 2000,
  /** Feedback one address may send per UTC day, across every game. */
  perIpPerDay: 20,
  /** Most entries one GET /api/feedback returns. */
  maxList: 500,
} as const;

/** What the play page sends. `rating` is 1 to 5 stars and optional. */
export interface SendFeedbackRequest {
  text: string;
  rating?: number;
}

/** One stored piece of feedback. Nothing about the sender is kept. */
export interface FeedbackEntry {
  id: string;
  gameId: string;
  /** The game's version when the feedback was sent. */
  version: number;
  at: number;
  text: string;
  rating?: number;
}

/** One line of the operator's list: the feedback with the game it is about. */
export interface FeedbackListItem extends FeedbackEntry {
  title: string;
  tagline: string;
  synopsis: string;
  thumbUrl: string;
}

/** Checks a request body; returns the clean request or a player-facing error message. */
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
