"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TelemetryStatus } from "@gen/runtime";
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

const TELEMETRY = { endpoint: "/api/telemetry", build: process.env.NEXT_PUBLIC_GEN_BUILD || undefined };

const TELEMETRY_NOTE = "This game records anonymous play data (where players go, where they get stuck) to improve future games. You can turn it off in the pause menu.";

const NOT_RECORDED: Record<string, string> = {
  off: "play data is switched off on this site.",
  draft: "this game is still a draft.",
  unpublished: "this game is not published.",
  session_cap: "this connection has reached today's limit of recorded plays for this game.",
  game_cap: "this game has reached today's limit of recorded plays.",
  unknown_game: "the server does not know this game.",
  switched_off: "you switched play data off.",
  browser: "your browser asks sites not to track you.",
};

function recordingLine(s: TelemetryStatus): string | null {
  if (s.state === "refused" || s.state === "stopped") return `Not recorded: ${NOT_RECORDED[s.why ?? ""] ?? "the server did not keep this play."}`;
  if (s.state === "waiting") return `Not reaching the server: ${s.queued} ${s.queued === 1 ? "report is" : "reports are"} waiting and will be sent when the connection is back.`;
  return s.sent > 0 ? `Recording: ${s.sent} ${s.sent === 1 ? "report" : "reports"} sent.` : null;
}

const isProbe = () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("probe") === "1";

export interface VariantSibling {
  id: string;
  key: string;
  label: string;
}

export function PlayClient({ initial, siblings }: { initial: GameRecord; siblings?: VariantSibling[] }) {
  const [game, setGame] = useState(initial);
  const [access, setAccess] = useState<Access>(initial.published ? "ok" : "checking");
  const [editToken, setEditToken] = useState<string>();
  const [savant, setSavant] = useState(game.model === "savant");
  const [bundle, setBundle] = useState<GameBundle>();
  const [telemetryOn, setTelemetryOn] = useState(false);
  const [recording, setRecording] = useState<TelemetryStatus>();
  const telemetry = useMemo(() => ({ ...TELEMETRY, probe: isProbe(), onStatus: setRecording }), []);
  const [loadError, setLoadError] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [toast, setToast] = useState<string>();
  const [dataCard, setDataCard] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [jobNoteGroups, setJobNoteGroups] = useState<JobNoteGroup[]>([]);
  const [noteOpen, setNoteOpen] = useState(false);
  const [stageEmpty, setStageEmpty] = useState(false);
  const [noticeAccepted, setNoticeAccepted] = useState(false);
  const showNotice = needsContentNotice(game) && !noticeAccepted;

  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const fs = useFullscreen(rootRef);
  const [barOpen, setBarOpen] = useState(false);
  const idle = useIdle(2800);
  const portrait = usePortraitHint();
  usePlayLock();

  useEffect(() => {
    const token = getEditToken(game.id);
    setEditToken(token);
    setSavant(game.model === "savant" || (Boolean(token) && getJobEntryForGame(game.id)?.model === "savant"));
    if (!game.published) setAccess(token ? "ok" : "private");
  }, [game.id, game.published]);

  useEffect(() => {
    if (!editToken || !game.published || isGalleryNoteSeen(game.id)) return;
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
    setBundle(undefined);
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

  useEffect(() => {
    if (!bundle || showNotice) return;
    setStageEmpty(false);
    const t = setTimeout(() => setStageEmpty(!stageRef.current?.querySelector("canvas")), 2500);
    return () => clearTimeout(t);
  }, [bundle, showNotice]);

  useEffect(() => {
    let alive = true;
    void api.health().then((h) => alive && h?.telemetry === true && setTelemetryOn(true));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!bundle || !telemetryOn || showNotice) return;
    setDataCard(true);
  }, [bundle, telemetryOn, showNotice]);
  useEffect(() => {
    if (!dataCard) return;
    const stage = stageRef.current;
    const close = () => setDataCard(false);
    const onKey = (e: KeyboardEvent) => {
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
    const note = game.published ? "" : " Nobody else can open it until you publish it.";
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

  const reloadGame = useCallback(async () => {
    const fresh = await api.getGame(game.id);
    setBundle(undefined);
    setGame(fresh);
    setAttempt((a) => a + 1);
  }, [game.id]);
  const onSaveControls = useSaveControls(game.id, editToken, reloadGame, flash);

  const recordingText = recording ? recordingLine(recording) : null;
  const isCreator = Boolean(editToken);
  const creator = useCreatorArea({ game, editToken, onNewVersion: setGame });

  if (access === "private") {
    return (
      <div className={styles.missing}>
        <div className={`parchment ruled ${styles.missingCard}`}>
          <Emblem size={44} />
          <h1>This game is private</h1>
          <p>Only the person who made it can open it. You can play other games in the gallery or make your own.</p>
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
            telemetry={telemetryOn ? telemetry : undefined}
            onStart={onPlayStart}
            onSaveControls={onSaveControls}
            className={styles.player}
          />
        ) : null}
      </div>

      {!bundle || stageEmpty || showNotice ? (
        <div className={styles.curtain} data-state={loadError ? "error" : showNotice ? "notice" : bundle ? "empty" : "loading"}>
          <p className={styles.curtainKicker}>{game.open ? "Open-world game" : game.view === "side" ? "Side-scrolling game" : "Top-down game"}</p>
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
            <p className={styles.curtainStatus}>The game could not start because this copy of the site was built without the game player.</p>
          ) : (
            <p className={styles.curtainStatus} role="status">
              <span className="spinner" aria-hidden="true" /> Loading the game…
            </p>
          )}
          {telemetryOn ? (
            <p className={styles.telemetryNote} data-testid="telemetry-note">
              {TELEMETRY_NOTE}
            </p>
          ) : null}
        </div>
      ) : null}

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
          {game.variant ? (
            <nav className={styles.variantNav} aria-label={`Versions of ${game.variant.name}`} data-testid="variant-nav">
              <Link href={`/variants#set-${game.variant.set}`} className={styles.variantTag} title={game.variant.question} data-testid="variant-tag">
                Variant
              </Link>
              {(siblings ?? []).map((s) =>
                s.id === game.id ? (
                  <span key={s.id} className={styles.variantKey} aria-current="page" title={s.label}>
                    {s.key}
                  </span>
                ) : (
                  <a key={s.id} href={`/g/${encodeURIComponent(s.id)}`} className={styles.variantKey} title={s.label}>
                    {s.key}
                  </a>
                ),
              )}
            </nav>
          ) : null}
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
          {telemetryOn ? (
            <button type="button" className={styles.dataTag} onClick={() => setDataCard((v) => !v)} aria-expanded={dataCard} aria-controls="telemetry-card" aria-label="Play data: what is recorded and how to turn it off" data-testid="telemetry-tag" data-state={recording?.state ?? "sending"}>
              {recording?.state === "waiting" ? "Play data: waiting" : recording?.state === "refused" || recording?.state === "stopped" ? "Play data: off" : "Play data"}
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
          {jobNoteGroups.length ? (
            <details className={styles.creatorNoteMore}>
              <summary>{jobNoteGroups.map((g) => g.heading).join(", ")}</summary>
              <JobNotes groups={jobNoteGroups} className={styles.creatorNotes} />
            </details>
          ) : null}
        </div>
      ) : null}

      {telemetryOn && dataCard && !noteOpen ? (
        <div id="telemetry-card" className={styles.dataCard} role="note" data-testid="telemetry-card">
          <div className={styles.dataCardText}>
            <p>{TELEMETRY_NOTE}</p>
            {recording && recordingText ? (
              <p data-testid="telemetry-status" data-state={recording.state}>
                {recordingText}
              </p>
            ) : null}
          </div>
          <button type="button" className={styles.dataCardClose} onClick={() => setDataCard(false)} aria-label="Close this notice">
            OK
          </button>
        </div>
      ) : null}

      {portrait.show ? (
        <div className={styles.rotate} role="note">
          <Glyph name="rotate" size={26} className={styles.rotateIcon} />
          <span>The game is easier to see with your phone turned sideways.</span>
          <button type="button" className={styles.rotateClose} onClick={portrait.dismiss} aria-label="Dismiss">
            <Glyph name="close" size={16} />
          </button>
        </div>
      ) : null}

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
