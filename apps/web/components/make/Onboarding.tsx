"use client";

import Link from "next/link";
import { useId, useState } from "react";
import type { ControlsSpec, Job, OnboardingQuestion } from "@gen/spec";
import { controlsBlockedLine, sheetControls } from "../../lib/controls";
import { CONFIRM_LABEL, asksForAge, creatorNotice } from "../../lib/mature";
import { jobModel } from "../../lib/models";
import { counter, defaultAnswers, isCardQuestion, kindOf, layoutSheet, manyFull, manyIds, noteLimit, toggleMany, type SheetSection } from "../../lib/sheet";
import { ModelTag } from "../ModelTag";
import { ControlsSection } from "./ControlsSection";
import styles from "./onboarding.module.css";

export { defaultAnswers };

export interface StartChoice {
  answers: Record<string, string>;
  mode: "generate" | "surprise";
  mature: boolean;
  notes: string;
  review: boolean;
  /** The Controls section's bindings, only where they differ from the defaults; "Surprise me" sends none. */
  controls?: ControlsSpec;
}

/**
 * The design sheet (docs/FLESHOUT.md, O1): the questions intake is least sure about up
 * front, grouped; the rest under "More options"; a free-text note; the 18+ confirmation
 * when the idea has mature themes; and "Show me the plan first", on by default.
 */
export function Onboarding({
  job,
  busy,
  error,
  onStart,
}: {
  job: Job;
  busy: "generate" | "surprise" | null;
  error?: string;
  onStart(choice: StartChoice): void;
}) {
  const [answers, setAnswers] = useState<Record<string, string>>(() => defaultAnswers(job));
  // The 18+ confirmation starts unticked every time; only the creator sees it.
  const [adult, setAdult] = useState(false);
  const [review, setReview] = useState(true);
  const [notes, setNotes] = useState("");
  const [controls, setControls] = useState<ControlsSpec>({});
  const layout = layoutSheet(job.questions ?? [], { notice: job.notice });
  const asks = asksForAge(job);
  const disabled = busy !== null;
  const noteId = useId();
  const max = noteLimit(layout.note);
  const count = counter(notes, max);
  const set = (id: string, v: string) => setAnswers((a) => ({ ...a, [id]: v }));
  // While the controls have an issue the sheet cannot be sent, and the line by the button says why.
  const blocked = controlsBlockedLine(job, answers, controls);
  const blockedId = useId();
  let n = 0;

  const renderSection = (s: SheetSection) => (
    <section key={s.group || "other"} className={styles.section} aria-label={s.group || undefined}>
      {s.group ? <h2 className={styles.group}>{s.group}</h2> : null}
      {s.questions.map((q) => (
        <Question key={q.id} q={q} n={++n} value={answers[q.id]} disabled={disabled} onChange={(v) => set(q.id, v)} />
      ))}
    </section>
  );

  return (
    <form
      className={`parchment ruled ${styles.sheet}`}
      onSubmit={(e) => {
        e.preventDefault();
        if (blocked) return;
        onStart({ answers, mode: "generate", mature: asks && adult, notes, review, controls: sheetControls(job, answers, controls) });
      }}
      aria-busy={disabled}
    >
      <p className={styles.kicker}>Here’s what we heard</p>
      <h1 className={styles.summary}>{job.summary ?? job.prompt}</h1>
      <p className={styles.source}>
        From your idea: <q>{job.prompt}</q>{" "}
        <Link href={`/?prompt=${encodeURIComponent(job.prompt)}`} className={styles.change}>
          Change it
        </Link>
      </p>
      <ModelTag model={jobModel(job)} tone="parchment" className={styles.modelTag} />

      {job.notice ? (
        <div className={styles.notice} role="note" data-testid="unsupported-notice">
          <p className={styles.noticeText}>{job.notice}</p>
          {layout.lead ? (
            <div className={styles.questions}>
              <Question q={layout.lead} n={++n} value={answers[layout.lead.id]} disabled={disabled} onChange={(v) => set(layout.lead!.id, v)} />
            </div>
          ) : null}
        </div>
      ) : null}

      <div className={styles.rule} aria-hidden="true">
        <span>✦</span>
      </div>

      <div className={styles.questions}>{layout.upFront.map(renderSection)}</div>

      {layout.advanced.length ? (
        <details className={styles.more} data-testid="more-options">
          <summary className={styles.moreSummary}>
            More options <small>{layout.advanced.reduce((k, s) => k + s.questions.length, 0)} more choices, already set from your idea</small>
          </summary>
          <div className={styles.questions}>{layout.advanced.map(renderSection)}</div>
        </details>
      ) : null}

      <ControlsSection job={job} answers={answers} value={controls} disabled={disabled} onChange={setControls} />

      {layout.note ? (
        <div className={styles.note}>
          <label htmlFor={noteId} className={styles.legend}>
            {layout.note.text}
          </label>
          {layout.note.help ? <p className={styles.help}>{layout.note.help}</p> : null}
          <textarea
            id={noteId}
            name="notes"
            className={styles.textarea}
            rows={3}
            maxLength={max}
            value={notes}
            disabled={disabled}
            placeholder="A rival who taunts you by phone, a dog who rides along, no swimming…"
            onChange={(e) => setNotes(e.target.value)}
          />
          <p className={styles.count} data-over={count.over || undefined} aria-live="off">
            {count.label}
          </p>
        </div>
      ) : null}

      {asks ? (
        <div className={styles.mature} data-testid="mature-notice">
          <p className={styles.matureText}>{creatorNotice(job)}</p>
          <label className={styles.matureCheck}>
            <input type="checkbox" name="mature" checked={adult} disabled={disabled} onChange={(e) => setAdult(e.target.checked)} />
            <span>{CONFIRM_LABEL}</span>
          </label>
        </div>
      ) : null}

      <label className={styles.reviewCheck}>
        <input type="checkbox" name="review" checked={review} disabled={disabled} onChange={(e) => setReview(e.target.checked)} />
        <span>
          Show me the plan first
          <small>{review ? "You read the plan and can change it before we build. Untick to build straight away." : "We build straight away, without showing a plan."}</small>
        </span>
      </label>

      {error ? (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      ) : null}

      {blocked ? (
        <p id={blockedId} className={styles.error} data-testid="controls-blocked">
          {blocked}
        </p>
      ) : null}

      <div className={styles.actions}>
        <button type="submit" className="btn btn-seal btn-lg" disabled={disabled || !!blocked} aria-describedby={blocked ? blockedId : undefined}>
          {busy === "generate" ? <span className="spinner" aria-hidden="true" /> : null}
          {review ? "Show me the plan" : "Generate"} <span className="arrow" aria-hidden="true">→</span>
        </button>
        <button
          type="button"
          className="btn btn-sepia btn-lg"
          disabled={disabled}
          onClick={() => onStart({ answers: defaultAnswers(job), mode: "surprise", mature: asks && adult, notes: "", review })}
        >
          {busy === "surprise" ? <span className="spinner" aria-hidden="true" /> : null}
          Surprise me
        </button>
      </div>
      <p className={styles.foot}>
        {review ? "The plan takes about a minute; the game about six more." : "About six minutes."} You can leave this page; we’ll keep your place.
      </p>
    </form>
  );
}

function Question({ q, n, value, disabled, onChange }: { q: OnboardingQuestion; n: number; value: string | undefined; disabled: boolean; onChange(v: string): void }) {
  const kind = kindOf(q);
  const cards = isCardQuestion(q);
  const full = kind === "many" && manyFull(q, value);
  const on = new Set(kind === "many" ? manyIds(value) : []);
  return (
    <fieldset className={styles.q} data-kind={kind}>
      <legend className={styles.legend}>
        <span className={styles.qn}>{n}</span>
        {q.text}
      </legend>
      {q.help ? <p className={styles.help}>{q.help}</p> : null}
      {kind === "many" && q.max !== undefined && q.max < q.options.length ? <p className={styles.help}>Pick up to {q.max}.</p> : null}
      <div className={cards ? styles.cards : styles.options}>
        {q.options.map((o) =>
          kind === "many" ? (
            <label key={o.id} className="chip">
              <input
                type="checkbox"
                name={q.id}
                value={o.id}
                checked={on.has(o.id)}
                disabled={disabled || (full && !on.has(o.id))}
                onChange={() => onChange(toggleMany(q, value, o.id))}
              />
              <span>
                {o.label}
                {o.hint ? <small>{o.hint}</small> : null}
              </span>
            </label>
          ) : (
            <label key={o.id} className={cards ? styles.card : "chip"}>
              <input type="radio" name={q.id} value={o.id} checked={value === o.id} disabled={disabled} onChange={() => onChange(o.id)} />
              <span>
                {cards ? <strong>{o.label}</strong> : o.label}
                {o.hint ? <small>{o.hint}</small> : null}
              </span>
            </label>
          ),
        )}
      </div>
    </fieldset>
  );
}
