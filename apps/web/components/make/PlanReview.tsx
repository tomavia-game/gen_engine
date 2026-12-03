"use client";

import { useId, useState } from "react";
import { PLAN_LIMITS, type Job } from "@gen/spec";
import { jobModel } from "../../lib/models";
import { counter, minutesLabel, roundsLabel, roundsLeft, viewLabel } from "../../lib/sheet";
import { ModelTag } from "../ModelTag";
import styles from "./planreview.module.css";

/**
 * The plan review (docs/FLESHOUT.md, O1): what the workshop intends to build, in plain
 * words, with "Build this game" and "Change something". A change is checked and the
 * plan rewritten; a refused change shows the reason and leaves the plan as it was.
 */
export function PlanReview({
  job,
  busy,
  error,
  onBuild,
  onChange,
}: {
  job: Job;
  busy: "build" | "change" | null;
  /** Message from the last approve call (a refused change, a network error). */
  error?: string;
  onBuild(): void;
  onChange(changes: string): void;
}) {
  const plan = job.plan!;
  const [changes, setChanges] = useState("");
  const changeId = useId();
  const left = roundsLeft(job);
  const count = counter(changes, PLAN_LIMITS.changesChars);
  const disabled = busy !== null;

  return (
    <article className={`parchment ruled ${styles.sheet}`} aria-busy={disabled}>
      <p className={styles.kicker}>The plan{job.planRound ? `, revision ${job.planRound}` : ""}</p>
      <h1 className={styles.title}>{plan.title}</h1>
      <p className={styles.meta}>
        <span>{viewLabel(plan)}</span>
        <span aria-hidden="true">·</span>
        <span>{minutesLabel(plan.minutes)}</span>
        <ModelTag model={jobModel(job)} tone="parchment" />
      </p>
      <p className={styles.pitch}>{plan.pitch}</p>

      {job.planNote ? (
        <p role="status" className={styles.notice}>
          {job.planNote}
        </p>
      ) : null}

      <section className={styles.block} aria-labelledby="loop-h">
        <h2 id="loop-h" className={styles.h}>How it plays</h2>
        <p>{plan.loop}</p>
      </section>

      <div className={styles.grid}>
        {plan.places.length ? (
          <section className={styles.block} aria-labelledby="places-h">
            <h2 id="places-h" className={styles.h}>Places</h2>
            <ul className={styles.list}>
              {plan.places.map((p) => (
                <li key={p.name}>
                  <strong>{p.name}</strong> {p.about}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {plan.cast.length ? (
          <section className={styles.block} aria-labelledby="cast-h">
            <h2 id="cast-h" className={styles.h}>Cast</h2>
            <ul className={styles.list}>
              {plan.cast.map((c) => (
                <li key={c.name}>
                  <strong>{c.name}</strong>
                  {c.role ? <em>, {c.role}.</em> : null} {c.about}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>

      {plan.story.length ? (
        <section className={styles.block} aria-labelledby="story-h">
          <h2 id="story-h" className={styles.h}>The story</h2>
          <ol className={styles.story}>
            {plan.story.map((s, i) => (
              <li key={`${i}-${s.title}`}>
                <strong>{s.title}</strong> {s.about}
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {plan.systems.length ? (
        <section className={styles.block} aria-labelledby="systems-h">
          <h2 id="systems-h" className={styles.h}>What’s in it</h2>
          <ul className={styles.systems}>
            {plan.systems.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {plan.caveats?.length ? (
        <section className={styles.block} aria-labelledby="caveats-h">
          <h2 id="caveats-h" className={styles.h}>Worth knowing</h2>
          <ul className={styles.list}>
            {plan.caveats.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className={styles.fine}>Names and details may still change a little while the game is written.</p>

      <div className={styles.actions}>
        <button type="button" className="btn btn-seal btn-lg" disabled={disabled} onClick={onBuild}>
          {busy === "build" ? <span className="spinner" aria-hidden="true" /> : null}
          Build this game <span className="arrow" aria-hidden="true">→</span>
        </button>
      </div>

      <form
        className={styles.change}
        onSubmit={(e) => {
          e.preventDefault();
          if (changes.trim() && left > 0) onChange(changes.trim());
        }}
      >
        <label htmlFor={changeId} className={styles.h}>
          Change something
        </label>
        <p className={styles.help}>{roundsLabel(job)}</p>
        <textarea
          id={changeId}
          name="changes"
          className={styles.textarea}
          rows={2}
          maxLength={PLAN_LIMITS.changesChars}
          value={changes}
          disabled={disabled || left === 0}
          placeholder="Make the rival a former partner; fewer boss fights; set it in winter…"
          onChange={(e) => setChanges(e.target.value)}
        />
        <div className={styles.changeBar}>
          <span className={styles.count} aria-live="off">
            {count.label}
          </span>
          <button type="submit" className="btn btn-sepia" disabled={disabled || left === 0 || !changes.trim()}>
            {busy === "change" ? <span className="spinner" aria-hidden="true" /> : null}
            Change the plan
          </button>
        </div>
        {error ? (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        ) : null}
      </form>
    </article>
  );
}
