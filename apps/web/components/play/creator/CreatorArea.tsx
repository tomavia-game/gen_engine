"use client";

/**
 * The creator area of the play page: one drawer, opened from the bar's "Edit game" button,
 * that only the browser holding the game's edit token sees. Players who are not the
 * creator get nothing from here: no button, no drawer, no banner, and no request for the
 * game's `revisions`.
 *
 * The drawer hosts sections, listed in CREATOR_SECTIONS. To add one (stream D's controls):
 *   1. write a component that takes the CreatorContext (or the parts it needs);
 *   2. add `{ id: "controls", title: "Controls", render: (ctx) => <ControlsPanel ... /> }`
 *      to CREATOR_SECTIONS below.
 * With more than one section the drawer shows them as tabs; with one, as a heading. If the
 * section needs state that outlives the drawer (like a running revision), give it a hook
 * and call it in useCreatorArea next to useRevision, then pass it through CreatorContext.
 *
 * PlayClient uses it as:
 *   const creator = useCreatorArea({ game, editToken, onNewVersion: setGame });
 *   ...{creator.button} in the bar's tools, {creator.overlay} at the end of the page.
 */
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { GameRecord } from "@gen/spec";
import { editsLeftText, editsTag, unchangedLine } from "../../../lib/revise";
import { Glyph } from "../../Glyph";
import { RevisePanel } from "./RevisePanel";
import { useRevision, type RevisionState } from "./useRevision";
import playStyles from "../play.module.css";
import styles from "./creator.module.css";

/** What every section is given. */
export interface CreatorContext {
  game: GameRecord;
  editToken: string;
  revision: RevisionState;
  /** Close the drawer (the game keeps running underneath). */
  close(): void;
  /** Load another version of the game in place. */
  onNewVersion(game: GameRecord): void;
}

export interface CreatorSection {
  id: string;
  title: string;
  render(ctx: CreatorContext): ReactNode;
}

/** The drawer's sections, in tab order. */
export const CREATOR_SECTIONS: CreatorSection[] = [{ id: "revise", title: "Revise", render: (ctx) => <RevisePanel revision={ctx.revision} /> }];

export function useCreatorArea(opts: { game: GameRecord; editToken: string | undefined; onNewVersion(game: GameRecord): void }): {
  button: ReactNode;
  overlay: ReactNode;
} {
  const { game, editToken, onNewVersion } = opts;
  const [open, setOpen] = useState(false);
  const revision = useRevision({ game, editToken, drawerOpen: open, onNewVersion });
  const close = useCallback(() => setOpen(false), []);

  // No token, or the server offers no editing for it (no `revisions` in the creator's record): nothing renders.
  if (!editToken || !revision.available) return { button: null, overlay: null };
  const ctx: CreatorContext = { game, editToken, revision, close, onNewVersion };
  const running = !!revision.running;

  return {
    button: (
      <button
        type="button"
        className={`btn ${playStyles.tool} ${styles.editButton}`}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Edit game, ${running ? "an edit is in progress" : editsLeftText(revision.info)}`}
        data-testid="creator-button"
      >
        <Glyph name="book" size={18} />
        <span className={playStyles.toolText}>Edit game</span>
        <span className={styles.tag} data-running={running || undefined} aria-hidden="true">
          {running ? "working" : editsTag(revision.info)}
        </span>
      </button>
    ),
    overlay: (
      <>
        <CreatorDrawer open={open} onClose={close} ctx={ctx} />
        <RevisionBanner revision={revision} onOpen={() => setOpen(true)} />
      </>
    ),
  };
}

function CreatorDrawer({ open, onClose, ctx }: { open: boolean; onClose(): void; ctx: CreatorContext }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState(CREATOR_SECTIONS[0].id);
  const base = useId();
  const sections = CREATOR_SECTIONS;
  const current = sections.find((s) => s.id === tab) ?? sections[0];

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      // Modal: focus stays inside and Escape closes it, so typing never reaches the game.
      d.showModal();
      const first = d.querySelector<HTMLElement>("[data-autofocus]:not(:disabled)") ?? d.querySelector<HTMLElement>("h2");
      first?.focus();
    } else if (!open && d.open) d.close();
  }, [open]);

  // While open, no key reaches the game. If focus fell out of the drawer to the page (a button
  // that disappeared, a field that was disabled), the game's input would take it as its own,
  // so a key then puts focus back in the drawer instead, and Escape still closes it.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const d = ref.current;
      if (!d?.open || d.contains(document.activeElement)) return;
      e.stopPropagation();
      e.preventDefault();
      if (e.key === "Escape") onClose();
      else d.querySelector<HTMLElement>("h2")?.focus();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, onClose]);

  return (
    <dialog
      ref={ref}
      className={`parchment ${styles.drawer}`}
      aria-labelledby={`${base}-h`}
      onClose={() => {
        onClose();
        // Hand the keyboard back to the game: its input listens while focus is on nothing in particular.
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      data-testid="creator-drawer"
    >
      <div className={styles.drawerBody}>
        <div className={styles.drawerHead}>
          <h2 id={`${base}-h`} tabIndex={-1}>
            Edit “{ctx.game.title}”
          </h2>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
            <Glyph name="close" size={18} />
          </button>
        </div>
        {sections.length > 1 ? (
          <div role="tablist" aria-label="Creator tools" className={styles.tabs}>
            {sections.map((s) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                id={`${base}-tab-${s.id}`}
                aria-selected={s.id === current.id}
                aria-controls={`${base}-panel-${s.id}`}
                className={styles.tabButton}
                onClick={() => setTab(s.id)}
              >
                {s.title}
              </button>
            ))}
          </div>
        ) : (
          <h3 className={styles.sectionTitle}>{current.title}</h3>
        )}
        {/* Every section stays mounted so a draft or a running job survives switching tabs. */}
        {sections.map((s) => (
          <div
            key={s.id}
            id={`${base}-panel-${s.id}`}
            role={sections.length > 1 ? "tabpanel" : undefined}
            aria-labelledby={sections.length > 1 ? `${base}-tab-${s.id}` : undefined}
            hidden={s.id !== current.id}
          >
            {s.render(ctx)}
          </div>
        ))}
      </div>
    </dialog>
  );
}

/** On the page, outside the drawer, so it is seen while playing. */
function RevisionBanner({ revision, onOpen }: { revision: RevisionState; onOpen(): void }) {
  const ended = revision.ended;
  if (!revision.banner || !ended) return null;
  const n = ended.notice;
  return (
    <div className={`parchment ${styles.banner}`} role="status" data-testid="revise-banner" data-outcome={n.published ? "published" : "unchanged"}>
      <p className={styles.bannerTitle}>{n.title}</p>
      {n.published ? (
        n.changes.length ? (
          <ul className={styles.bannerChanges}>
            {n.changes.slice(0, 3).map((c, i) => (
              <li key={i}>{c}</li>
            ))}
            {/* Never drop a line without saying so (study issue #203): the rest are in the edit history. */}
            {n.changes.length > 3 ? <li data-testid="revise-banner-more">{`And ${n.changes.length - 3} more ${n.changes.length - 3 === 1 ? "change" : "changes"}: see Your edits.`}</li> : null}
          </ul>
        ) : null
      ) : (
        <p className={styles.bannerText} data-testid="revise-banner-text">
          {n.reason} {unchangedLine(n)}
        </p>
      )}
      {revision.loadError ? (
        <p className={styles.error} role="alert">
          {revision.loadError}
        </p>
      ) : null}
      <div className={styles.bannerActions}>
        {n.published ? (
          <button type="button" className="btn btn-seal" onClick={() => void revision.playNewVersion()} data-testid="play-new-version">
            Play the new version
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-seal"
            onClick={() => {
              revision.dismissBanner();
              onOpen();
            }}
          >
            See why
          </button>
        )}
        <button type="button" className="btn btn-sepia" onClick={revision.dismissBanner}>
          {n.published ? "Not now" : "Close"}
        </button>
      </div>
    </div>
  );
}
