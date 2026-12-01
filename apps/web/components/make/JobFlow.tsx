"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { Job } from "@gen/spec";
import { api, ApiError } from "../../lib/api";
import { getJobEntry, rememberGame, saveJobEntry, setActiveJob, type JobEntry } from "../../lib/creator";
import { isRefusal, screenFor } from "../../lib/progress";
import { Failure } from "./Failure";
import { Onboarding } from "./Onboarding";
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
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string>();

  useEffect(() => setEntry(getJobEntry(id)), [id]);

  // Keep the edit token: the first response that carries it wins.
  useEffect(() => {
    if (job?.editToken && !getJobEntry(id)?.editToken) setEntry(saveJobEntry({ id, prompt: job.prompt, editToken: job.editToken }));
  }, [id, job?.editToken, job?.prompt]);

  const status = job?.status;
  const gameId = job?.gameId;
  useEffect(() => {
    if (status === "running" || status === "needs_shots" || status === "questions") setActiveJob(id);
    if (status === "failed") setActiveJob(null);
    if (status === "done" && gameId) {
      const token = getJobEntry(id)?.editToken ?? job?.editToken;
      if (token) rememberGame(gameId, token);
      saveJobEntry({ id, gameId });
      setActiveJob(null);
      const t = setTimeout(() => router.replace(`/g/${encodeURIComponent(gameId)}`), REDIRECT_MS);
      return () => clearTimeout(t);
    }
  }, [status, gameId, id, router, job?.editToken]);

  async function start(answers: Record<string, string>, mode: "generate" | "surprise", mature: boolean) {
    setStarting(mode);
    setStartError(undefined);
    try {
      const next = await api.startJob(id, answers, mature);
      setEntry(saveJobEntry({ id, startedAt: Date.now(), answers }));
      setJob(next);
    } catch (err) {
      setStartError(err instanceof ApiError ? err.message : "We couldn't start the build. Please try again.");
    } finally {
      setStarting(null);
    }
  }

  async function retry() {
    if (!job) return;
    setRetrying(true);
    setRetryError(undefined);
    try {
      const fresh = await api.createJob(job.prompt);
      saveJobEntry({ id: fresh.id, prompt: job.prompt, editToken: fresh.editToken, createdAt: Date.now() });
      if (fresh.status === "questions") {
        const answers = job.answers ?? entry?.answers ?? {};
        // A retry of the same idea keeps the creator's earlier 18+ confirmation (the server checks the new job's themes).
        await api.startJob(fresh.id, answers, job.mature?.confirmed === true);
        saveJobEntry({ id: fresh.id, startedAt: Date.now(), answers });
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
  if (screen === "failed") {
    const refused = isRefusal(job);
    return (
      <Failure
        refusal={refused}
        message={job.error}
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
            <strong>{reveal.title ?? "Your game"}</strong> is ready.
          </span>
          <Link href={`/g/${encodeURIComponent(job.gameId)}`} className="btn btn-seal">
            Play now <span className="arrow" aria-hidden="true">→</span>
          </Link>
        </div>
      ) : null}
    </>
  );
}
