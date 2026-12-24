"use client";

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
  check?: GameCheck;
  info: RevisionInfo;
  available: boolean;
  broken: boolean;
  open: boolean;
  loaded: boolean;
  running?: { job?: Job; prompt: string };
  ended?: { job: Job; notice: RevisionNotice };
  newVersionReady: boolean;
  banner: boolean;
  submitting: boolean;
  postError?: string;
  pollError?: string;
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

  const live = useRef(opts);
  live.current = opts;

  const refresh = useCallback(async (): Promise<GameRecord | undefined> => {
    if (!editToken) return undefined;
    try {
      const g = await api.getGame(gameId, { editToken });
      setInfo(g.revisions);
      setCheck(g.check);
      return g;
    } catch {
      return undefined;
    }
  }, [gameId, editToken]);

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
        }
      }
    },
    [gameId, refresh],
  );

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
