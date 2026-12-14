"use client";

import { useEffect, useRef, useState } from "react";
import type { Job, Reveal } from "@gen/spec";
import { jobModel } from "../../lib/models";
import { buildChanges, displayPct, headline, newReveals, playtestLine, timing } from "../../lib/progress";
import { ModelTag } from "../ModelTag";
import { Dial } from "./Dial";
import { StageLedger } from "./StageLedger";
import { TitleCardFrame } from "./TitleCardFrame";
import { useNow } from "./useJob";
import styles from "./progress.module.css";

/** Shown in the notebook before the design has anything to say. */
const WHISPERS = [
  "Every game is played start to finish by bots before you ever see it.",
  "Keyboard, gamepad or touch: the controls are tuned once and every game inherits them.",
  "The title card doubles as the picture people see when you share the link.",
  "Nothing here is a template. The rules, the places and the people are written for your idea.",
  "If a bot gets stuck, the workshop mends the level and tries again.",
];

function splitNote(note: string): [string, string] {
  const m = /^([^:]{2,24}):\s+(.*)$/.exec(note);
  return m ? [m[1], m[2]] : ["", note];
}

export function Progress({ job, reveal, startedAt, pollError }: { job: Job; reveal: Reveal; startedAt: number; pollError?: string }) {
  const done = job.status === "done";
  const now = useNow(!done, 200);
  const time = timing(startedAt, now);

  // Eased percentage that never goes backwards.
  const [pct, setPct] = useState(job.pct);
  const last = useRef(now);
  useEffect(() => {
    const dt = now - last.current;
    last.current = now;
    setPct((p) => displayPct(p, job.pct, dt, done));
  }, [now, job.pct, done]);

  // Screen reader narration of stage changes and reveals.
  const [announce, setAnnounce] = useState("");
  const prevReveal = useRef<Reveal | undefined>(undefined);
  const prevHeadline = useRef("");
  useEffect(() => {
    const parts: string[] = [];
    const h = headline(job);
    if (h !== prevHeadline.current) parts.push(h);
    prevHeadline.current = h;
    for (const k of newReveals(prevReveal.current, reveal)) {
      if (k === "title" && reveal.title) parts.push(`It's called ${reveal.title}.`);
      if (k === "titleCardUrl") parts.push("The title card is painted.");
      if (k === "cast" && reveal.cast?.length) parts.push(`Cast: ${reveal.cast.join(", ")}.`);
      if (k === "regions" && reveal.regions?.length) parts.push(`Places: ${reveal.regions.join(", ")}.`);
    }
    prevReveal.current = reveal;
    if (parts.length) setAnnounce(parts.join(" "));
  }, [job, reveal]);

  const [whisper, setWhisper] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setWhisper((w) => (w + 1) % WHISPERS.length), 6500);
    return () => clearInterval(t);
  }, []);

  const fillRunning = job.stages.some((s) => s.id === "fill" && s.status === "running");
  const notes = reveal.notes ?? [];
  const changes = buildChanges(job);
  const playtest = playtestLine(job);

  return (
    <div className={styles.layout}>
      <header className={styles.head}>
        <p className="eyebrow left">{done ? "Fresh from the workshop" : "In the workshop"}</p>
        <h1 className={styles.title} data-revealed={reveal.title ? true : undefined} key={reveal.title ?? "pending"}>
          {reveal.title ?? "Your game is taking shape"}
        </h1>
        <p className={styles.tagline} key={reveal.tagline ?? job.summary}>
          {reveal.tagline ?? job.summary ?? job.prompt}
        </p>
        <ModelTag model={jobModel(job)} tone="ink" />
        {playtest ? (
          <p className={styles.playtest} data-testid="playtest-line">
            {playtest}
          </p>
        ) : null}
        {changes.length ? (
          <section className={`parchment ${styles.changes}`} aria-labelledby="changes-h" data-testid="build-changes">
            <h2 id="changes-h" className={styles.changesTitle}>
              What we changed to make it playable
            </h2>
            <p className={styles.changesLead}>The bots could not finish the game as planned, so the workshop changed it:</p>
            <ul className={styles.changesList}>
              {changes.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </section>
        ) : null}
      </header>

      <div className={styles.stage}>
        <TitleCardFrame url={reveal.titleCardUrl} title={reveal.title} painting={fillRunning} />

        <div className={styles.reveals}>
          <section className={styles.panel} aria-labelledby="cast-h">
            <h2 id="cast-h" className={styles.panelTitle}>
              Dramatis personae
            </h2>
            {reveal.cast?.length ? (
              <ul className={styles.cast}>
                {reveal.cast.map((name, i) => (
                  <li key={name} style={{ animationDelay: `${i * 90}ms` }}>
                    {name}
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.placeholder}>Casting…</p>
            )}
          </section>
          <section className={styles.panel} aria-labelledby="map-h">
            <h2 id="map-h" className={styles.panelTitle}>
              The map
            </h2>
            {reveal.regions?.length ? (
              <ol className={styles.route}>
                {reveal.regions.map((name, i) => (
                  <li key={name} style={{ animationDelay: `${i * 110}ms` }}>
                    {name}
                  </li>
                ))}
              </ol>
            ) : (
              <p className={styles.placeholder}>Surveying…</p>
            )}
          </section>
        </div>
      </div>

      <aside className={styles.side}>
        <div className={styles.gauge}>
          <Dial pct={done ? 100 : pct} elapsedMs={time.elapsedMs} done={done} />
          <p className={styles.gaugeNote} aria-hidden="true">
            {done ? "Ready." : time.overTarget ? "Taking a little longer than usual. Hang on." : headline(job)}
          </p>
        </div>
        <div className={`parchment ${styles.ledgerCard}`}>
          <h2 className={styles.ledgerTitle}>Work order</h2>
          <StageLedger stages={job.stages} />
        </div>
        {pollError ? (
          <p className={styles.pollError} role="status">
            {pollError} Retrying…
          </p>
        ) : null}
      </aside>

      <section className={styles.notebook} aria-labelledby="notes-h">
        <h2 id="notes-h" className={styles.notebookTitle}>
          From the designer’s notebook
        </h2>
        <ul className={styles.notes}>
          {notes.map((n, i) => {
            const [lead, rest] = splitNote(n);
            return (
              <li key={n} className={`parchment ${styles.note}`} style={{ ["--tilt" as string]: `${i % 2 ? 0.6 : -0.5}deg` }}>
                {lead ? <strong>{lead}. </strong> : null}
                {rest}
              </li>
            );
          })}
          {notes.length < 2 ? (
            <li className={styles.whisper} key={`w${whisper}`} aria-hidden="true">
              {WHISPERS[whisper]}
            </li>
          ) : null}
        </ul>
      </section>

      <p className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announce}
      </p>
    </div>
  );
}
