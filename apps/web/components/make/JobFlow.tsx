"use client";

import { failureLine } from "../../lib/failure";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { Job } from "@gen/spec";
import { api, ApiError } from "../../lib/api";
import { getJobEntry, rememberGame, saveJobEntry, setActiveJob, type JobEntry } from "../../lib/creator";
import { jobModel } from "../../lib/models";
import { isRefusal, opensGameItself, screenFor } from "../../lib/progress";
import { carryControls } from "../../lib/controls";
import { carryAnswers, startRequest } from "../../lib/sheet";
import { Failure } from "./Failure";
import { Onboarding, type StartChoice } from "./Onboarding";
import { PlanReview } from "./PlanReview";
import { Progress } from "./Progress";
import { ShotTaker } from "./ShotTaker";
import { useJob } from "./useJob";
import styles from "./jobflow.module.css";

const REDIRECT_MS = 1800;

/** Onboarding, progress and failure for one job, chosen by the job's status. */
export function JobFlow({ id }: { id: string }) {
  const router = useRouter();
  const { job, reveal, error, notFound, setJob } = useJob(id);
  const [entry, setEntry] = useState<JobEntry | undefined>();
  const [starting, setStarting] = useState<"generate" | "surprise" | null>(null);
  const [startError, setStartError] = useState<string>();
  const [answering, setAnswering] = useState<"build" | "change" | null>(null);
  const [answerError, setAnswerError] = useState<string>();
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string>();

  useEffect(() => setEntry(getJobEntry(id)), [id]);

  // Keep the edit token: the first response that carries it wins.
  useEffect(() => {
    if (job?.editToken && !getJobEntry(id)?.editToken) setEntry(saveJobEntry({ id, prompt: job.prompt, editToken: job.editToken }));
  }, [id, job?.editToken, job?.prompt]);

  // Remember a non-default model with the job, so the creator's play page can name it too.
  const model = jobModel(job);
  useEffect(() => {
    if (model !== "default" && getJobEntry(id)?.model !== model) setEntry(saveJobEntry({ id, model }));
  }, [id, model]);

  const status = job?.status;
  const gameId = job?.gameId;
  const opens = !!job && opensGameItself(job);
  const delay = REDIRECT_MS;
  useEffect(() => {
    if (status === "running" || status === "needs_shots" || status === "questions" || status === "review") setActiveJob(id);
    if (status === "failed") setActiveJob(null);
    if (status === "done" && gameId) {
      const token = getJobEntry(id)?.editToken ?? job?.editToken;
      if (token) rememberGame(gameId, token);
      saveJobEntry({ id, gameId });
      setActiveJob(null);
      // A build that cut or simplified something keeps the creator here to read what changed (Progress lists it).
      if (!opens) return;
      const t = setTimeout(() => router.replace(`/g/${encodeURIComponent(gameId)}`), delay);
      return () => clearTimeout(t);
    }
  }, [status, gameId, id, router, job?.editToken, opens, delay]);

  async function start({ answers, mode, mature, notes, review, controls }: StartChoice) {
    if (!job) return;
    setStarting(mode);
    setStartError(undefined);
    try {
      const body = startRequest(job, answers, { mature, notes, review, controls });
      const next = await api.startJob(id, body.answers, body.mature === true, { notes: body.notes, review: body.review, controls: body.controls });
      setEntry(saveJobEntry({ id, startedAt: Date.now(), answers: body.answers, notes: body.notes, controls: body.controls }));
      setJob(next);
    } catch (err) {
      setStartError(err instanceof ApiError ? err.message : "We couldn't start the build. Please try again.");
    } finally {
      setStarting(null);
    }
  }

  /** Answers the plan: build it (no changes) or revise it. A refused change keeps the plan and shows why. */
  async function answerPlan(changes?: string) {
    const token = getJobEntry(id)?.editToken ?? job?.editToken;
    if (!token) {
      setAnswerError("This browser doesn't hold the key to this build, so only the person who started it can answer the plan.");
      return;
    }
    setAnswering(changes ? "change" : "build");
    setAnswerError(undefined);
    try {
      const next = await api.approveJob(id, token, changes);
      // The build's clock starts when the plan is approved.
      if (!changes) setEntry(saveJobEntry({ id, startedAt: Date.now() }));
      setJob(next);
    } catch (err) {
      setAnswerError(err instanceof ApiError ? err.message : "We couldn't send that. Please try again.");
    } finally {
      setAnswering(null);
    }
  }

  async function retry() {
    if (!job) return;
    setRetrying(true);
    setRetryError(undefined);
    try {
      // A retry runs on the same model as the job it replaces (if the server still offers it).
      const fresh = await api.createJob(job.prompt, undefined, model);
      const ran = jobModel(fresh);
      saveJobEntry({ id: fresh.id, prompt: job.prompt, editToken: fresh.editToken, createdAt: Date.now(), model: ran === "default" ? undefined : ran });
      if (fresh.status === "questions") {
        const answers = carryAnswers(fresh.questions ?? [], job.answers ?? entry?.answers ?? {});
        const notes = job.notes ?? entry?.notes;
        // The sheet's controls are not on the public job; this browser kept them. Fitted to the new sheet's kind.
        const controls = carryControls(fresh, answers, entry?.controls);
        // A retry of the same idea keeps the creator's earlier 18+ confirmation (the server checks the new job's themes)
        // and their note, and builds straight away: they have seen the questions (and any plan) already.
        await api.startJob(fresh.id, answers, job.mature?.confirmed === true, { notes, controls });
        saveJobEntry({ id: fresh.id, startedAt: Date.now(), answers, notes, controls });
      }
      setActiveJob(fresh.id);
      router.replace(`/make/${encodeURIComponent(fresh.id)}`);
    } catch (err) {
      setRetryError(err instanceof ApiError ? err.message : "That didn't work either. Please try again in a moment.");
      setRetrying(false);
    }
  }

  const onShotsUploaded = useCallback((j: Job) => setJob(j), [setJob]);

  if (notFound) {
    return (
      <Failure
        refusal={false}
        prompt=""
        retrying={false}
        message="We couldn't find that build in the workshop. It may have expired, or the link is incomplete."
      />
    );
  }

  if (!job) {
    return (
      <div className={styles.loading} role="status">
        <span className="spinner" aria-hidden="true" />
        {error ? `${error.message} Retrying…` : "Opening the workshop…"}
      </div>
    );
  }

  const screen = screenFor(job);
  if (screen === "questions") return <Onboarding job={job} busy={starting} error={startError} onStart={start} />;
  if (screen === "review" && job.plan) {
    return <PlanReview job={job} busy={answering} error={answerError} onBuild={() => void answerPlan()} onChange={(c) => void answerPlan(c)} />;
  }
  if (screen === "failed") {
    const refused = isRefusal(job);
    return (
      <Failure
        refusal={refused}
        // A refusal keeps the server's own reason; other failures get a plain sentence for their kind.
        message={refused ? job.error : failureLine(job)}
        prompt={job.prompt}
        retrying={retrying}
        retryError={retryError}
        onRetry={refused ? undefined : retry}
      />
    );
  }

  const startedAt = entry?.startedAt ?? job.createdAt;
  return (
    <>
      <Progress job={job} reveal={reveal} startedAt={startedAt} pollError={error?.message} />
      {job.status === "needs_shots" ? <ShotTaker job={job} onUploaded={onShotsUploaded} /> : null}
      {job.status === "done" && job.gameId ? (
        <div className={styles.ready} role="status">
          <span className={styles.readyText}>
            <strong>{reveal.title ?? "Your game"}</strong> is ready and in the gallery. Anyone with the link can play it.
          </span>
          <Link href={`/g/${encodeURIComponent(job.gameId)}`} className="btn btn-seal">
            Play now <span className="arrow" aria-hidden="true">→</span>
          </Link>
        </div>
      ) : null}
    </>
  );
}
