"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Job, Reveal } from "@gen/spec";
import { api, ApiError } from "../../lib/api";
import { mergeReveal, nextPollDelay } from "../../lib/progress";

export interface JobState {
  job?: Job;
  /** Reveals merged across polls so nothing that appeared disappears. */
  reveal: Reveal;
  /** Latest polling error, cleared on the next success. */
  error?: ApiError;
  notFound: boolean;
  /** Replace the job with a fresher copy from a mutation (start, shots). */
  setJob(job: Job): void;
}

/** Load a job and keep polling it about once a second until it needs input or finishes. */
export function useJob(id: string): JobState {
  const [job, setJobState] = useState<Job>();
  const [reveal, setReveal] = useState<Reveal>({});
  const [error, setError] = useState<ApiError>();
  const [notFound, setNotFound] = useState(false);
  const [kick, setKick] = useState(0);
  const errors = useRef(0);

  const accept = useCallback((j: Job) => {
    setJobState(j);
    setReveal((prev) => mergeReveal(prev, j.reveal ?? {}));
  }, []);

  const setJob = useCallback(
    (j: Job) => {
      accept(j);
      setKick((k) => k + 1); // restart polling, e.g. after start
    },
    [accept],
  );

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ctrl = new AbortController();
    let current: Job | undefined;
    let outside = false;

    async function tick() {
      try {
        const j = await api.getJob(id, { signal: ctrl.signal });
        if (!alive) return;
        errors.current = 0;
        outside = false;
        current = j;
        setError(undefined);
        accept(j);
      } catch (err) {
        if (!alive || ctrl.signal.aborted) return;
        if (err instanceof ApiError && err.status === 404 && !err.outside) {
          setNotFound(true);
          return;
        }
        errors.current += 1;
        outside = err instanceof ApiError && err.outside;
        setError(err instanceof ApiError ? err : new ApiError("We lost touch with the workshop.", 0, true));
      }
      const delay = nextPollDelay(current, errors.current, outside);
      if (alive && delay !== null) timer = setTimeout(tick, delay);
    }

    void tick();
    return () => {
      alive = false;
      ctrl.abort();
      if (timer) clearTimeout(timer);
    };
  }, [id, kick, accept]);

  return { job, reveal, error, notFound, setJob };
}

/** A clock that ticks while `active`, for timers and eased numbers. */
export function useNow(active: boolean, intervalMs = 250): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [active, intervalMs]);
  return now;
}
