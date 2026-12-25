"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ControlsSpec, GameRecord } from "@gen/spec";
import { api } from "../../lib/api";
import { saveControlsLine } from "../../lib/controls";
import { Glyph } from "../Glyph";
import styles from "./play.module.css";

export function useSaveControls(
  gameId: string,
  editToken: string | undefined,
  _reload: () => Promise<void>,
  flash: (line: string) => void,
): ((controls: ControlsSpec) => Promise<{ ok: boolean; message: string }>) | undefined {
  const save = useCallback(
    async (controls: ControlsSpec) => {
      const res = await saveControlsLine(api, gameId, editToken!, controls);
      flash(res.message);
      return res;
    },
    [gameId, editToken, flash],
  );
  return editToken ? save : undefined;
}

export function ControlsSave({ game }: { game: Pick<GameRecord, "title"> }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open]);

  return (
    <>
      <button type="button" className={`btn ${styles.tool}`} onClick={() => setOpen(true)} data-testid="controls-open" aria-haspopup="dialog">
        <Glyph name="key" size={18} />
        <span className={styles.toolText}>Controls</span>
      </button>
      <dialog
        ref={ref}
        className={`parchment ruled ${styles.dialog}`}
        aria-labelledby="controls-h"
        aria-describedby="controls-d"
        data-testid="controls-dialog"
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === ref.current) setOpen(false);
        }}
      >
        <div className={styles.dialogBody}>
          <span className={styles.dialogSeal} aria-hidden="true">
            <Glyph name="key" size={30} />
          </span>
          <h2 id="controls-h">The controls of “{game.title}”</h2>
          <div id="controls-d" className={styles.dialogText}>
            <p>Change the controls in the game: Pause, then Controls.</p>
            <p>
              Then choose <strong>Save as this game&rsquo;s controls</strong> there to make them the game&rsquo;s own. Everyone who plays it then
              starts with them, and players can still change them for themselves.
            </p>
          </div>
          <div className={styles.dialogActions}>
            <button type="button" className="btn btn-seal" onClick={() => setOpen(false)} autoFocus>
              Got it
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
