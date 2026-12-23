"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { GameBundle, GameRecord } from "@gen/spec";
import { api, ApiError } from "../../lib/api";
import { getEditToken, getJobEntryForGame, isGalleryNoteSeen, markGalleryNoteSeen } from "../../lib/creator";
import { contentNotice, needsContentNotice } from "../../lib/mature";
import { SAVANT_COPY } from "../../lib/models";
import { difficultyLabel } from "../../lib/site";
import { jobNotes, type JobNoteGroup } from "../../lib/notes";
import { Emblem } from "../Emblem";
import { Glyph } from "../Glyph";
import { JobNotes } from "../make/JobNotes";
import { Player } from "../player/Player";
import { useCreatorArea } from "./creator/CreatorArea";
import { FeedbackDialog } from "./FeedbackDialog";
import { ControlsSave, useSaveControls } from "./ControlsSave";
import { PublishDialog } from "./PublishDialog";
import { useFullscreen, useIdle, usePlayLock, usePortraitHint } from "./hooks";
import styles from "./play.module.css";

type Access = "checking" | "ok" | "private";

/** Play telemetry goes to the site's own API (same origin, so the beacon needs no CORS preflight). */
const TELEMETRY = { endpoint: "/api/telemetry", build: process.env.NEXT_PUBLIC_GEN_BUILD || undefined };

const TELEMETRY_NOTE = "This game records anonymous play data (where players go, where they get stuck) to improve future games. You can turn it off in the pause menu.";

export function PlayClient({ initial }: { initial: GameRecord }) {
  const [game, setGame] = useState(initial);
  const [access, setAccess] = useState<Access>(initial.published ? "ok" : "checking");
  const [editToken, setEditToken] = useState<string>();
  // The creator's own browser remembers which model wrote this game (lib/creator.ts); others are not told.
  const [savant, setSavant] = useState(game.model === "savant");
  const [bundle, setBundle] = useState<GameBundle>();
  /** The site's health says it collects play telemetry: only then does the player start the collector and the page say so. */
  const [telemetryOn, setTelemetryOn] = useState(false);
  const [loadError, setLoadError] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [toast, setToast] = useState<string>();
  // The play-data notice as a card over the stage: the whole sentence, wrapped, never clipped by the bar.
  const [dataCard, setDataCard] = useState(false);
  // Only for an old draft made before every finished game went to the gallery (version 0, unpublished).
  const [publishOpen, setPublishOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  // The creator's note: the game is in the gallery, with the job's notes (lib/notes.ts: what changed, what it reused, ...).
  const [jobNoteGroups, setJobNoteGroups] = useState<JobNoteGroup[]>([]);
  const [noteOpen, setNoteOpen] = useState(false);
  const [stageEmpty, setStageEmpty] = useState(false);
  // Mature games show a content notice with a Play button before the game mounts; nobody is asked their age.
  const [noticeAccepted, setNoticeAccepted] = useState(false);
  const showNotice = needsContentNotice(game) && !noticeAccepted;

  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const fs = useFullscreen(rootRef);
  const [barOpen, setBarOpen] = useState(false);
  const idle = useIdle(2800);
  const portrait = usePortraitHint();
  usePlayLock();

  // Unpublished games open only in the browser that made them.
  useEffect(() => {
    const token = getEditToken(game.id);
    setEditToken(token);
    // The record says who wrote the game (GameRecord.model); the creator's own browser also knows it for games made before that was recorded.
    setSavant(game.model === "savant" || (Boolean(token) && getJobEntryForGame(game.id)?.model === "savant"));
    if (!game.published) setAccess(token ? "ok" : "private");
  }, [game.id, game.published]);

  // In the creator's browser, say once that the game is in the gallery, with the job's notes. Others see nothing.
  useEffect(() => {
    if (!editToken || !game.published || isGalleryNoteSeen(game.id)) return;
    // Shown on the first visit only; it stays until closed or until play starts.
    setNoteOpen(true);
    markGalleryNoteSeen(game.id);
  }, [editToken, game.id, game.published]);

  useEffect(() => {
    if (!noteOpen) return;
    const entry = getJobEntryForGame(game.id);
    if (!entry) return;
    let alive = true;
    api
      .getJob(entry.id)
      .then((job) => alive && setJobNoteGroups(jobNotes(job)))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [noteOpen, game.id]);

  const closeNote = useCallback(() => setNoteOpen(false), []);
  const onPlayStart = useCallback(() => {
    setNoteOpen(false);
    setDataCard(false);
  }, []);

  useEffect(() => {
    if (access !== "ok") return;
    let alive = true;
    setLoadError(undefined);
    setBundle(undefined); // a new version (specUrl) shows the curtain while it loads
    // Health is read once per page and shared; the bundle is shown only once it is known, so the
    // player mounts with telemetry on or off from the start (null health: off).
    Promise.all([api.getBundle(game.specUrl), api.health()])
      .then(([b, h]) => {
        if (!alive) return;
        setTelemetryOn(h?.telemetry === true);
        setBundle(b);
      })
      .catch((err: unknown) => alive && setLoadError(err instanceof ApiError ? err.message : "We couldn't load this game."));
    return () => {
      alive = false;
    };
  }, [access, game.specUrl, attempt]);

  // The runtime draws into a canvas; if none appears, say so instead of showing a blank stage.
  useEffect(() => {
    if (!bundle || showNotice) return;
    setStageEmpty(false);
    const t = setTimeout(() => setStageEmpty(!stageRef.current?.querySelector("canvas")), 2500);
    return () => clearTimeout(t);
  }, [bundle, showNotice]);

  // The site's health is asked for as the page opens, so the curtain can show the notice while the game loads.
  useEffect(() => {
    let alive = true;
    void api.health().then((h) => alive && h?.telemetry === true && setTelemetryOn(true));
    return () => {
      alive = false;
    };
  }, []);

  // The card opens by itself once when a game arrives, while the game's own title screen waits for a
  // first press, and is gone with that press: it is read before play, never over it. After that it
  // opens only from the bar's "Play data" label.
  useEffect(() => {
    if (!bundle || !telemetryOn) return;
    setDataCard(true);
  }, [bundle, telemetryOn]);
  useEffect(() => {
    if (!dataCard) return;
    const stage = stageRef.current;
    const close = () => setDataCard(false);
    // Any key that is not just moving focus to the card, and any press on the stage, is the player going on.
    const onKey = (e: KeyboardEvent) => {
      // Keys pressed on the card or on the label that opens it belong to them, not to the game.
      const on = e.target instanceof Element ? e.target.closest('#telemetry-card, [data-testid="telemetry-tag"]') : null;
      if (!on && e.key !== "Tab" && e.key !== "Shift") close();
    };
    window.addEventListener("keydown", onKey);
    stage?.addEventListener("pointerdown", close);
    return () => {
      window.removeEventListener("keydown", onKey);
      stage?.removeEventListener("pointerdown", close);
    };
  }, [dataCard]);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? undefined : t)), 3200);
  }, []);

  async function share() {
    const url = `${window.location.origin}/g/${encodeURIComponent(game.id)}`;
    const note = game.published ? "" : " Only you can open it until you publish.";
    if (navigator.share) {
      try {
        await navigator.share({ title: game.title, text: game.tagline, url });
        return;
      } catch (err) {
        if ((err as { name?: string }).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      flash(`Link copied.${note}`);
    } catch {
      window.prompt("Copy this link:", url);
    }
  }

  /**
   * Loads the game's record again and remounts the player on the version it points at (after
   * the creator saves the game's controls). Stream E's reloadGame() takes this one's place.
   */
  const reloadGame = useCallback(async () => {
    const fresh = await api.getGame(game.id);
    setBundle(undefined);
    setGame(fresh);
    // Load the bundle again even when the record still points at the same file.
    setAttempt((a) => a + 1);
  }, [game.id]);
  const onSaveControls = useSaveControls(game.id, editToken, reloadGame, flash);

  const isCreator = Boolean(editToken);
  // The creator's drawer (Revise, later Controls), its bar button and its banner; nothing for anyone else.
  const creator = useCreatorArea({ game, editToken, onNewVersion: setGame });

  if (access === "private") {
    return (
      <div className={styles.missing}>
        <div className={`parchment ruled ${styles.missingCard}`}>
          <Emblem size={44} />
          <h1>This game isn’t public yet</h1>
          <p>It is an early draft that only its maker can open. You can play other games in the gallery or make your own.</p>
          <div className={styles.missingActions}>
            <Link href="/gallery" className="btn btn-seal">
              Browse the gallery
            </Link>
            <Link href="/" className="btn btn-sepia">
              Make your own
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={rootRef} className={styles.root} data-version={game.version} data-idle={idle || undefined} data-fs={fs.active || undefined} data-bar={barOpen ? "open" : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element -- decorative backdrop from the CDN */}
      <img src={game.thumbUrl} alt="" className={styles.backdrop} aria-hidden="true" />

      <div ref={stageRef} className={styles.stage}>
        {bundle && !showNotice ? (
          <Player
            key={`${game.id}:${game.version}`}
            spec={bundle.spec}
            assets={bundle.assets}
            balance={bundle.balance}
            gameId={game.id}
            version={game.published ? String(game.version) : "draft"}
            telemetry={telemetryOn ? TELEMETRY : undefined}
            onStart={onPlayStart}
            onSaveControls={onSaveControls}
            className={styles.player}
          />
        ) : null}
      </div>

      {!bundle || stageEmpty || showNotice ? (
        <div className={styles.curtain} data-state={loadError ? "error" : showNotice ? "notice" : bundle ? "empty" : "loading"}>
          <p className={styles.curtainKicker}>{game.open ? "An open-world adventure" : game.view === "side" ? "A side-scrolling adventure" : "A top-down adventure"}</p>
          <h1 className={styles.curtainTitle}>{game.title}</h1>
          <p className={styles.curtainTagline}>{game.tagline}</p>
          {showNotice && !loadError ? (
            <div className={styles.notice} role="region" aria-label="Content notice" data-testid="content-notice">
              <span className={styles.noticeKicker}>Content notice</span>
              <p className={styles.noticeText}>{contentNotice(game)}</p>
              <button type="button" className="btn btn-seal" disabled={!bundle} onClick={() => setNoticeAccepted(true)}>
                {bundle ? null : <span className="spinner" aria-hidden="true" />}
                Play <span className="arrow" aria-hidden="true">→</span>
              </button>
            </div>
          ) : loadError ? (
            <div className={styles.curtainStatus} role="alert">
              <span>{loadError}</span>
              <button type="button" className="btn btn-brass" onClick={() => setAttempt((a) => a + 1)}>
                Try again
              </button>
            </div>
          ) : bundle ? (
            <p className={styles.curtainStatus}>The stage is set, but the player hasn’t arrived. (The game runtime isn’t connected in this build.)</p>
          ) : (
            <p className={styles.curtainStatus} role="status">
              <span className="spinner" aria-hidden="true" /> Unrolling the map…
            </p>
          )}
          {telemetryOn ? (
            <p className={styles.telemetryNote} data-testid="telemetry-note">
              {TELEMETRY_NOTE}
            </p>
          ) : null}
        </div>
      ) : null}

      {/* On short screens and in full screen the bar is tucked away behind this tab, so it never covers the game's HUD. */}
      <button
        type="button"
        className={styles.barTab}
        onClick={() => setBarOpen((o) => !o)}
        aria-expanded={barOpen}
        aria-label={barOpen ? "Hide game menu" : "Show game menu"}
      >
        <span aria-hidden="true" />
      </button>

      <header className={styles.bar}>
        <Link href="/" className={styles.home} aria-label="gen_engine home">
          <Emblem size={30} />
        </Link>
        <div className={styles.barTitle}>
          <span className={styles.barName}>{game.title}</span>
          {!game.published ? <span className={styles.privateTag}>Private</span> : null}
          {game.mature ? <span className={styles.matureTag}>Mature</span> : null}
          {difficultyLabel(game.difficulty) ? (
            <span className={styles.levelTag} title="The difficulty it was made and playtested for" data-testid="difficulty-tag">
              {difficultyLabel(game.difficulty)}
            </span>
          ) : null}
          {savant ? (
            <span className={styles.modelTag} title={SAVANT_COPY.tag} data-testid="model-tag">
              <span className="visually-hidden">Written with </span>
              {SAVANT_COPY.short}
            </span>
          ) : null}
          {/* A short label that always fits; the whole sentence is the card over the stage. */}
          {telemetryOn ? (
            <button type="button" className={styles.dataTag} onClick={() => setDataCard((v) => !v)} aria-expanded={dataCard} aria-controls="telemetry-card" aria-label="Play data: what is recorded and how to turn it off" data-testid="telemetry-tag">
              Play data
            </button>
          ) : null}
        </div>
        <div className={styles.tools}>
          {isCreator && game.published ? (
            <Link href="/gallery" className={`btn ${styles.tool} ${styles.galleryTag}`} title="Your game is in the gallery. Anyone with the link can play it." data-testid="in-gallery">
              <Glyph name="check" size={18} />
              <span className={styles.toolText}>In the gallery</span>
              <span className="visually-hidden">: anyone with the link can play it</span>
            </Link>
          ) : null}
          {isCreator && !game.published ? (
            <button type="button" className={`btn btn-seal ${styles.tool} ${styles.publish}`} onClick={() => setPublishOpen(true)}>
              <Glyph name="seal" size={18} />
              <span>Publish</span>
            </button>
          ) : null}
          {isCreator ? <ControlsSave game={game} /> : null}
          {creator.button}
          <button type="button" className={`btn ${styles.tool}`} onClick={() => setFeedbackOpen(true)} aria-label="Send feedback on this game" data-testid="feedback-open">
            <Glyph name="book" size={19} />
            <span className={styles.toolText}>Feedback</span>
          </button>
          <button type="button" className={`btn ${styles.tool}`} onClick={() => void share()} aria-label="Share this game">
            <Glyph name="share" size={19} />
            <span className={styles.toolText}>Share</span>
          </button>
          {fs.supported ? (
            <button
              type="button"
              className={`btn ${styles.tool}`}
              onClick={() => void fs.toggle()}
              aria-label={fs.active ? "Exit full screen" : "Full screen"}
              aria-pressed={fs.active}
            >
              <Glyph name={fs.active ? "shrink" : "expand"} size={19} />
            </button>
          ) : null}
        </div>
      </header>

      {noteOpen && bundle && !showNotice ? (
        <div className={styles.creatorNote} role="note" data-testid="gallery-note">
          <div className={styles.creatorNoteHead}>
            <Glyph name="check" size={22} className={styles.creatorNoteIcon} />
            <p>
              Your game is in the <Link href="/gallery">gallery</Link>. Anyone with the link can play it. Use Share to copy the link.
            </p>
            <button type="button" className={styles.rotateClose} onClick={closeNote} aria-label="Dismiss">
              <Glyph name="close" size={16} />
            </button>
          </div>
          <JobNotes groups={jobNoteGroups} className={styles.creatorNotes} />
        </div>
      ) : null}

      {/* Not drawn while the creator's own note has that place. It stays open underneath, so it shows
          when that note is closed, which is still before play. */}
      {telemetryOn && dataCard && !noteOpen ? (
        <div id="telemetry-card" className={styles.dataCard} role="note" data-testid="telemetry-card">
          <p>{TELEMETRY_NOTE}</p>
          <button type="button" className={styles.dataCardClose} onClick={() => setDataCard(false)} aria-label="Close this notice">
            OK
          </button>
        </div>
      ) : null}

      {portrait.show ? (
        <div className={styles.rotate} role="note">
          <Glyph name="rotate" size={26} className={styles.rotateIcon} />
          <span>Turn your phone sideways for the best view.</span>
          <button type="button" className={styles.rotateClose} onClick={portrait.dismiss} aria-label="Dismiss">
            <Glyph name="close" size={16} />
          </button>
        </div>
      ) : null}

      {/* The game's own end card (won or lost, with Play again) is the only one: a second card here
          outlived a restart from the game's card and covered live play (#30). Share stays in the bar. */}
      {isCreator && editToken ? (
        <PublishDialog
          open={publishOpen}
          game={game}
          editToken={editToken}
          onClose={() => setPublishOpen(false)}
          onPublished={(g) => {
            setGame(g);
            setPublishOpen(false);
            flash("Published. Anyone with the link can play it now.");
          }}
        />
      ) : null}

      <FeedbackDialog
        open={feedbackOpen}
        game={game}
        onClose={() => setFeedbackOpen(false)}
        onSent={() => {
          setFeedbackOpen(false);
          flash("Thanks! Your feedback was sent.");
        }}
      />

      {creator.overlay}

      {toast ? (
        <div className="toast" role="status">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
