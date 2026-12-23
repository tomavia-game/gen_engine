"use client";

/**
 * The creator's revisions of the game on the play page: the count and history (GET the game
 * with the edit token), asking for a revision, polling the running one (resumed after a
 * reload from `revisions.activeJobId` or what this browser remembers), and announcing the end
 * three ways: the banner, the tab title and, when asked for, a browser notification.
 *
 * With no edit token it does nothing and asks the server for nothing.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { GameCheck, GameRecord, Job, RevisionInfo } from "@gen/spec";
import { api, ApiError } from "../../../lib/api";
import { clearRunningRevision, getRunningRevision, saveRunningRevision } from "../../../lib/creator";
import { nextPollDelay } from "../../../lib/progress";
import {
  doneTitle,
  postErrorMessage,
  revisionEnded,
  revisionInfoOrEmpty,
  creatorAreaShown,
  FORM_CLOSED_CODES,
  revisionNotice,
  shouldNotify,
  type RevisionNotice,
} from "../../../lib/revise";

export type NotifyPermission = NotificationPermission | "unsupported";

export function notifyPermission(): NotifyPermission {
  return typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported";
}

interface Active {
  jobId: string;
  prompt: string;
  notify: boolean;
}

export interface RevisionState {
  /** What the last check of this version on a newer engine found, when the server has one (creator only). */
  check?: GameCheck;
  /** Count and history; an empty count until the first answer. */
  info: RevisionInfo;
  /** The server sent `revisions` for this game: editing is offered. Until then, and when it never does, the creator area is hidden. */
  available: boolean;
  /** The server said editing this game cannot go on (revision_broken, revisions_off): the form is disabled. */
  broken: boolean;
  /** The game is an open world (it keeps saves, which a new version starts over). */
  open: boolean;
  /** The first answer with the token has arrived (or failed). */
  loaded: boolean;
  /** The revision that is running now: its last polled job (absent until the first poll) and the request. */
  running?: { job?: Job; prompt: string };
  /** The last revision that ended while this page was open, and what to tell the creator. */
  ended?: { job: Job; notice: RevisionNotice };
  /** A published version newer than the one being played is ready. */
  newVersionReady: boolean;
  /** Show the page banner for `ended`. */
  banner: boolean;
  submitting: boolean;
  /** Why the last request was not accepted (409, 422, 429, 503...), next to the box. */
  postError?: string;
  /** Polling trouble, shown quietly while it retries. */
  pollError?: string;
  /** Problem loading the new version. */
  loadError?: string;
  submit(prompt: string, notify: boolean): Promise<boolean>;
  playNewVersion(): Promise<void>;
  dismissBanner(): void;
}

export function useRevision(opts: {
  game: GameRecord;
  editToken: string | undefined;
  drawerOpen: boolean;
  onNewVersion(game: GameRecord): void;
}): RevisionState {
  const { game, editToken } = opts;
  const gameId = game.id;
  const [info, setInfo] = useState<RevisionInfo>();
  const [check, setCheck] = useState<GameCheck>();
  const [loaded, setLoaded] = useState(false);
  const [broken, setBroken] = useState(false);
  const [active, setActive] = useState<Active>();
  const [job, setJob] = useState<Job>();
  const [ended, setEnded] = useState<{ job: Job; notice: RevisionNotice }>();
  const [nextGame, setNextGame] = useState<GameRecord>();
  const [banner, setBanner] = useState(false);
  const [titlePending, setTitlePending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [postError, setPostError] = useState<string>();
  const [pollError, setPollError] = useState<string>();
  const [loadError, setLoadError] = useState<string>();

  // Read inside async callbacks without re-running effects.
  const live = useRef(opts);
  live.current = opts;

  const refresh = useCallback(async (): Promise<GameRecord | undefined> => {
    if (!editToken) return undefined;
    try {
      const g = await api.getGame(gameId, { editToken });
      // Absent `revisions` means this server offers no editing (REVISIONS=0, or an older server): the area stays hidden.
      setInfo(g.revisions);
      setCheck(g.check);
      return g;
    } catch {
      return undefined;
    }
  }, [gameId, editToken]);

  /** Pick up a running revision: the server's word first, then this browser's memory. */
  const resume = useCallback(
    (g: GameRecord | undefined) => {
      const memo = getRunningRevision(gameId);
      const jobId = g?.revisions?.activeJobId ?? memo?.jobId;
      if (!jobId) return;
      const same = memo?.jobId === jobId;
      setActive((cur) => (cur?.jobId === jobId ? cur : { jobId, prompt: same ? memo.prompt : "", notify: same ? memo.notify : false }));
    },
    [gameId],
  );

  useEffect(() => {
    if (!editToken) return;
    let alive = true;
    void refresh().then((g) => {
      if (!alive) return;
      setLoaded(true);
      resume(g);
    });
    return () => {
      alive = false;
    };
  }, [editToken, refresh, resume]);

  const finish = useCallback(
    async (j: Job, act: Active) => {
      clearRunningRevision(gameId, act.jobId);
      const notice = revisionNotice(j);
      if (!notice) return;
      const g = await refresh();
      setActive(undefined);
      setJob(undefined);
      setEnded({ job: j, notice });
      // A revision that ended while the page was closed may already be the version on screen.
      const playing = live.current.game.version;
      const already = notice.published && (notice.version ?? 0) <= playing;
      if (notice.published && g && g.version > playing) setNextGame(g);
      if (!already) {
        setBanner(true);
        if (notice.published) setTitlePending(true);
      }
      const hidden = typeof document !== "undefined" && document.visibilityState === "hidden";
      if (!already && shouldNotify({ asked: act.notify, permission: notifyPermission(), hidden, drawerOpen: live.current.drawerOpen })) {
        try {
          const n = new Notification(notice.title, {
            body: notice.published ? `${live.current.game.title}: the new version is ready to play.` : `${live.current.game.title} is unchanged. Open the tab to see why.`,
            tag: `revision-${act.jobId}`,
          });
          n.onclick = () => {
            window.focus();
            n.close();
          };
        } catch {
          // Some browsers only allow notifications from a service worker: the banner and title still say it.
        }
      }
    },
    [gameId, refresh],
  );

  // Poll the running revision about once a second until it ends.
  useEffect(() => {
    if (!active) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let errors = 0;
    const ctrl = new AbortController();
    async function tick() {
      if (!active) return;
      let current: Job | undefined;
      let outside = false;
      try {
        current = await api.getJob(active.jobId, { signal: ctrl.signal });
        if (!alive) return;
        errors = 0;
        setPollError(undefined);
        setJob(current);
        if (revisionEnded(current)) {
          void finish(current, active);
          return;
        }
      } catch (err) {
        if (!alive || ctrl.signal.aborted) return;
        if (err instanceof ApiError && err.status === 404 && !err.outside) {
          clearRunningRevision(gameId, active.jobId);
          setActive(undefined);
          setJob(undefined);
          return;
        }
        errors += 1;
        outside = err instanceof ApiError && err.outside;
        setPollError("We lost touch with the workshop for a moment. Still checking on your edit.");
      }
      const delay = nextPollDelay(current, errors, outside) ?? 1_000;
      if (alive) timer = setTimeout(tick, delay);
    }
    void tick();
    return () => {
      alive = false;
      ctrl.abort();
      if (timer) clearTimeout(timer);
    };
  }, [active, finish, gameId]);

  // "Edit done · <title>" until the creator looks at the tab again or loads the version.
  useEffect(() => {
    if (!titlePending) return;
    document.title = doneTitle(document.title, true);
    const seen = () => {
      if (document.visibilityState === "visible") setTitlePending(false);
    };
    document.addEventListener("visibilitychange", seen);
    window.addEventListener("focus", seen);
    return () => {
      document.removeEventListener("visibilitychange", seen);
      window.removeEventListener("focus", seen);
      document.title = doneTitle(document.title, false);
    };
  }, [titlePending]);

  const submit = useCallback(
    async (prompt: string, notify: boolean): Promise<boolean> => {
      if (!editToken) return false;
      setSubmitting(true);
      setPostError(undefined);
      try {
        const res = await api.reviseGame(gameId, { editToken, prompt });
        if (res.game?.revisions) setInfo(res.game.revisions);
        saveRunningRevision(gameId, { jobId: res.job.id, prompt, notify, startedAt: Date.now() });
        setEnded(undefined);
        setBanner(false);
        setTitlePending(false);
        setJob(res.job);
        setActive({ jobId: res.job.id, prompt, notify });
        return true;
      } catch (err) {
        setPostError(postErrorMessage(err));
        if (err instanceof ApiError && err.code !== undefined && FORM_CLOSED_CODES.includes(err.code)) setBroken(true);
        // The count or the running job on the server differs from ours: catch up.
        if (err instanceof ApiError && err.status === 409) void refresh().then(resume);
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [gameId, editToken, refresh, resume],
  );

  const playNewVersion = useCallback(async () => {
    setLoadError(undefined);
    const g = nextGame ?? (await refresh());
    if (!g) {
      setLoadError("We couldn't load the new version. Please try again.");
      return;
    }
    setBanner(false);
    setTitlePending(false);
    setNextGame(undefined);
    live.current.onNewVersion(g);
  }, [nextGame, refresh]);

  const dismissBanner = useCallback(() => {
    setBanner(false);
    setTitlePending(false);
  }, []);

  return {
    info: revisionInfoOrEmpty(info),
    ...(check ? { check } : {}),
    available: creatorAreaShown(editToken, info),
    broken,
    open: !!game.open,
    loaded,
    ...(active ? { running: { job, prompt: active.prompt || job?.prompt || "" } } : {}),
    ...(ended ? { ended } : {}),
    newVersionReady: !!nextGame && nextGame.version > game.version,
    banner,
    submitting,
    postError,
    pollError,
    loadError,
    submit,
    playNewVersion,
    dismissBanner,
  };
}
