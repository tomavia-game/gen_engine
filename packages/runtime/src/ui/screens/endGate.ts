/**
 * When the end card's "Play again" may take a key (#154). Restarting throws the finished
 * run away, so the card is strict about what counts as a deliberate press:
 *
 *   - nothing for `END_GUARD.ms` after the card appears, and not before it has been drawn
 *     `END_GUARD.frames` times: on a slow page (a few frames a second) wall time alone can
 *     run out before the player has seen the card at all;
 *   - a key counts only when it went down after the guard ended (its keydown's timestamp,
 *     not the moment the handler runs: a slow page delivers a queued press late), so a key
 *     pressed for the last line of a conversation, or held through the win, never restarts;
 *   - a key's auto-repeat never counts.
 *
 * A pad's or touch confirm carries no key; it counts once the time and frames are met (the
 * input layer only emits a pad confirm on a fresh press of A). A mouse click on the button is
 * always deliberate and does not come through here.
 *
 * Pure: times are in the units of `performance.now()` and `KeyboardEvent.timeStamp`.
 */
export const END_GUARD = { ms: 1500, frames: 10 } as const;

/** The keydown that caused a confirm, when it came from the keyboard. */
export interface ConfirmKey {
  code: string;
  /** The keydown's timestamp. */
  at: number;
  repeat: boolean;
}

export class EndGate {
  private openedAt = -1;
  private frames = 0;

  constructor(private readonly guard: { ms: number; frames: number } = END_GUARD) {}

  /** The card is on screen (its first commit). */
  open(now: number): void {
    this.openedAt = now;
    this.frames = 0;
  }

  /** The card was drawn once more. */
  frame(): void {
    this.frames++;
  }

  /** A confirm arrived at `now`; `key` is its keydown, or null for a pad or touch. */
  allows(now: number, key: ConfirmKey | null): boolean {
    if (this.openedAt < 0) return false;
    const ready = this.openedAt + this.guard.ms;
    if (now < ready || this.frames < this.guard.frames) return false;
    if (!key) return true;
    return !key.repeat && key.at >= ready;
  }
}
