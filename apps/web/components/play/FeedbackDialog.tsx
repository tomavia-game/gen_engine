"use client";

import { useEffect, useRef, useState } from "react";
import { FEEDBACK_LIMITS, type GameRecord } from "@gen/spec";
import { api, ApiError } from "../../lib/api";
import styles from "./play.module.css";

/** A player's feedback on the game: optional stars and a few words. Shown to everyone who plays. */
export function FeedbackDialog({ open, game, onClose, onSent }: { open: boolean; game: GameRecord; onClose(): void; onSent(): void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [rating, setRating] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setError(undefined);
      d.showModal();
    } else if (!open && d.open) d.close();
  }, [open]);

  async function send() {
    setBusy(true);
    setError(undefined);
    try {
      await api.sendFeedback(game.id, { text: text.trim(), ...(rating ? { rating } : {}) });
      setText("");
      setRating(undefined);
      onSent();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Sending didn't work. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      className={`parchment ruled ${styles.dialog}`}
      aria-labelledby="feedback-h"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      data-testid="feedback-dialog"
    >
      <form
        className={styles.dialogBody}
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) void send();
        }}
      >
        <h2 id="feedback-h">How was “{game.title}”?</h2>
        <div className={styles.dialogText}>
          <p>Tell us what you liked, what was confusing or what broke. Your feedback is read by the people who make the workshop.</p>
        </div>
        <div className={styles.feedbackStars} role="radiogroup" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={`${n} star${n > 1 ? "s" : ""}`}
              className={styles.feedbackStar}
              data-on={rating !== undefined && n <= rating ? "" : undefined}
              onClick={() => setRating(rating === n ? undefined : n)}
            >
              ★
            </button>
          ))}
        </div>
        <textarea
          className={styles.feedbackText}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={FEEDBACK_LIMITS.maxChars}
          rows={5}
          placeholder="Your feedback"
          aria-label="Your feedback"
          data-testid="feedback-text"
          autoFocus
        />
        {error ? (
          <p role="alert" className={styles.dialogError}>
            {error}
          </p>
        ) : null}
        <div className={styles.dialogActions}>
          <button type="submit" className="btn btn-seal" disabled={busy || !text.trim()} data-testid="feedback-send">
            {busy ? <span className="spinner" aria-hidden="true" /> : null}
            Send feedback
          </button>
          <button type="button" className="btn btn-sepia" onClick={onClose} disabled={busy}>
            Cancel
          </button>
        </div>
      </form>
    </dialog>
  );
}
