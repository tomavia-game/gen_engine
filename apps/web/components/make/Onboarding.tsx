"use client";

import Link from "next/link";
import { useState } from "react";
import type { Job } from "@gen/spec";
import { CONFIRM_LABEL, asksForAge, creatorNotice } from "../../lib/mature";
import styles from "./onboarding.module.css";

export function defaultAnswers(job: Pick<Job, "questions">): Record<string, string> {
  return Object.fromEntries((job.questions ?? []).map((q) => [q.id, q.default]));
}

export function Onboarding({
  job,
  busy,
  error,
  onStart,
}: {
  job: Job;
  busy: "generate" | "surprise" | null;
  error?: string;
  onStart(answers: Record<string, string>, mode: "generate" | "surprise", mature: boolean): void;
}) {
  const [answers, setAnswers] = useState<Record<string, string>>(() => defaultAnswers(job));
  // The 18+ confirmation starts unticked every time; only the creator sees it.
  const [adult, setAdult] = useState(false);
  const questions = job.questions ?? [];
  const asks = asksForAge(job);

  return (
    <form
      className={`parchment ruled ${styles.sheet}`}
      onSubmit={(e) => {
        e.preventDefault();
        onStart(answers, "generate", asks && adult);
      }}
      aria-busy={busy !== null}
    >
      <p className={styles.kicker}>Here’s what we heard</p>
      <h1 className={styles.summary}>{job.summary ?? job.prompt}</h1>
      <p className={styles.source}>
        From your idea: <q>{job.prompt}</q>{" "}
        <Link href={`/?prompt=${encodeURIComponent(job.prompt)}`} className={styles.change}>
          Change it
        </Link>
      </p>

      <div className={styles.rule} aria-hidden="true">
        <span>✦</span>
      </div>

      <div className={styles.questions}>
        {questions.map((q, qi) => (
          <fieldset key={q.id} className={styles.q} style={{ animationDelay: `${150 + qi * 90}ms` }}>
            <legend className={styles.legend}>
              <span className={styles.qn}>{qi + 1}</span>
              {q.text}
            </legend>
            <div className={styles.options}>
              {q.options.map((o) => (
                <label key={o.id} className="chip">
                  <input
                    type="radio"
                    name={q.id}
                    value={o.id}
                    checked={answers[q.id] === o.id}
                    disabled={busy !== null}
                    onChange={() => setAnswers((a) => ({ ...a, [q.id]: o.id }))}
                  />
                  <span>
                    {o.label}
                    {o.hint ? <small>{o.hint}</small> : null}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>

      {asks ? (
        <div className={styles.mature} data-testid="mature-notice">
          <p className={styles.matureText}>{creatorNotice(job)}</p>
          <label className={styles.matureCheck}>
            <input type="checkbox" name="mature" checked={adult} disabled={busy !== null} onChange={(e) => setAdult(e.target.checked)} />
            <span>{CONFIRM_LABEL}</span>
          </label>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      ) : null}

      <div className={styles.actions}>
        <button type="submit" className="btn btn-seal btn-lg" disabled={busy !== null}>
          {busy === "generate" ? <span className="spinner" aria-hidden="true" /> : null}
          Generate <span className="arrow" aria-hidden="true">→</span>
        </button>
        <button type="button" className="btn btn-sepia btn-lg" disabled={busy !== null} onClick={() => onStart(defaultAnswers(job), "surprise", asks && adult)}>
          {busy === "surprise" ? <span className="spinner" aria-hidden="true" /> : null}
          Surprise me
        </button>
      </div>
      <p className={styles.foot}>About three minutes. You can leave this page; we’ll keep your place.</p>
    </form>
  );
}
