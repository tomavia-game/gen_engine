"use client";

import { useEffect, useRef, useState } from "react";
import type { GameRecord } from "@gen/spec";
import { api, ApiError } from "../../lib/api";
import { Glyph } from "../Glyph";
import styles from "./play.module.css";

/** Confirm before making the link public. Native <dialog> gives focus trapping and Escape for free. */
export function PublishDialog({
  open,
  game,
  editToken,
  onClose,
  onPublished,
}: {
  open: boolean;
  game: GameRecord;
  editToken: string;
  onClose(): void;
  onPublished(game: GameRecord): void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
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

  async function publish() {
    setBusy(true);
    setError(undefined);
    try {
      onPublished(await api.publishGame(game.id, editToken));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Publishing didn't work. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      className={`parchment ruled ${styles.dialog}`}
      aria-labelledby="publish-h"
      aria-describedby="publish-d"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className={styles.dialogBody}>
        <span className={styles.dialogSeal} aria-hidden="true">
          <Glyph name="seal" size={30} />
        </span>
        <h2 id="publish-h">Publish “{game.title}”?</h2>
        <div id="publish-d" className={styles.dialogText}>
          <p>
            Right now only this browser can open the game. <strong>Publishing makes the link public</strong>: anyone who has it can play,
            no account needed, and the game may appear in the gallery.
          </p>
          <p>Its title card becomes the picture people see when the link is shared.</p>
        </div>
        {error ? (
          <p role="alert" className={styles.dialogError}>
            {error}
          </p>
        ) : null}
        <div className={styles.dialogActions}>
          <button type="button" className="btn btn-seal" onClick={() => void publish()} disabled={busy} autoFocus>
            {busy ? <span className="spinner" aria-hidden="true" /> : null}
            Publish it
          </button>
          <button type="button" className="btn btn-sepia" onClick={onClose} disabled={busy}>
            Not yet
          </button>
        </div>
      </div>
    </dialog>
  );
}
