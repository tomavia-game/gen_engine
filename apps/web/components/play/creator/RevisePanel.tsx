"use client";

/**
 * The Revise section of the creator area: how many edits are left, the request box, the
 * running request's stages, how the last one ended, and the history of counted edits.
 * State lives in useRevision; this component only shows it and keeps the draft text.
 */
import { useEffect, useId, useRef, useState } from "react";
import { REVISION_LIMITS } from "@gen/spec";
import { displayPct } from "../../../lib/progress";
import {
  charCount,
  checkLine,
  editsLeft,
  editsLeftText,
  attemptsLeftText,
  canAsk,
  freshStartText,
  historyNewestFirst,
  historyOutcomeText,
  notifyHelp,
  promptProblem,
  REVISE_EXAMPLES,
  unchangedLine,
  USES_ONE_EDIT,
  whenText,
} from "../../../lib/revise";
import { StageLedger } from "../../make/StageLedger";
import { useNow } from "../../make/useJob";
import { notifyPermission, type NotifyPermission, type RevisionState } from "./useRevision";
import styles from "./creator.module.css";

export function RevisePanel({ revision }: { revision: RevisionState }) {
  const { info, running, ended } = revision;
  const left = editsLeft(info);
  // The server refuses once the game's attempts are used, whatever edits are left (code review 6, item 6).
  const askable = canAsk(info);
  const attemptsLine = attemptsLeftText(info);
  const [text, setText] = useState("");
  const [notify, setNotify] = useState(false);
  const [permission, setPermission] = useState<NotifyPermission>("default");
  const [touched, setTouched] = useState(false);
  const ids = { box: useId(), count: useId(), help: useId(), notify: useId(), fresh: useId(), uses: useId() };

  // Read on the client only (the server render knows nothing of the browser's permission).
  useEffect(() => setPermission(notifyPermission()), []);

  const problem = promptProblem(text);
  const over = text.trim().length > REVISION_LIMITS.promptChars;
  const blocked = !!running || !askable || revision.submitting || revision.broken;
  const help = notifyHelp(permission);

  async function toggleNotify(want: boolean) {
    if (!want) return setNotify(false);
    // Asked only now, because the creator ticked the box; never on page load.
    if (permission === "default") {
      try {
        const answer = await Notification.requestPermission();
        setPermission(answer);
        setNotify(answer === "granted");
      } catch {
        setPermission("unsupported");
        setNotify(false);
      }
      return;
    }
    setNotify(permission === "granted");
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (problem || blocked) return;
    if (await revision.submit(text.trim(), notify)) {
      setText("");
      setTouched(false);
    }
  }

  return (
    <div className={styles.revise}>
      {checkLine(revision.check) ? (
        <p className={styles.small} role="note" data-testid="revise-check">
          {checkLine(revision.check)}
        </p>
      ) : null}
      <p className={styles.count} data-testid="revise-count" aria-live="polite">
        {editsLeftText(info)}
      </p>
      {attemptsLine && askable ? (
        <p className={styles.small} data-testid="revise-attempts" aria-live="polite">
          {attemptsLine}
        </p>
      ) : null}

      {running ? <Running revision={revision} /> : null}

      {!running && ended && !ended.notice.published ? (
        <div className={styles.failed} role="status" data-testid="revise-failed">
          <p className={styles.failedTitle}>{ended.notice.title}</p>
          {ended.notice.reason ? <p>{ended.notice.reason}</p> : null}
          <p data-testid="revise-count-line">{unchangedLine(ended.notice)}</p>
          {ended.notice.suggestions.length ? (
            <>
              <p className={styles.small}>You could ask for one of these instead:</p>
              <ul className={styles.suggestions}>
                {ended.notice.suggestions.map((s) => (
                  <li key={s}>
                    <button type="button" className={styles.example} onClick={() => setText(s)} disabled={!askable}>
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      ) : null}

      {!running && ended?.notice.published ? (
        <div className={styles.done} role="status">
          <p className={styles.failedTitle}>{ended.notice.title}</p>
          {revision.newVersionReady ? (
            <button type="button" className="btn btn-seal" onClick={() => void revision.playNewVersion()}>
              Play the new version
            </button>
          ) : (
            <p>You are playing the new version.</p>
          )}
        </div>
      ) : null}

      {askable && !running ? (
        <form className={styles.form} onSubmit={(e) => void send(e)} noValidate>
          <label htmlFor={ids.box} className={styles.label}>
            What should change?
          </label>
          <textarea
            id={ids.box}
            className={styles.box}
            data-autofocus
            rows={4}
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-describedby={`${ids.count} ${ids.help} ${ids.uses} ${ids.fresh}`}
            aria-invalid={touched && !!problem ? true : undefined}
            placeholder="Say what to change, for example: make the last boss easier."
            readOnly={blocked}
          />
          <div className={styles.boxFoot}>
            <span id={ids.help} className={styles.small}>
              One change, in your own words. We change only what you ask about.
            </span>
            <span id={ids.count} className={styles.charCount} data-over={over || undefined} aria-live={over ? "polite" : undefined}>
              {charCount(text)}
            </span>
          </div>
          <div className={styles.examples} aria-label="Examples">
            <span className={styles.small}>For example:</span>
            {REVISE_EXAMPLES.map((ex) => (
              <button key={ex} type="button" className={styles.example} onClick={() => setText(ex)} disabled={blocked}>
                {ex}
              </button>
            ))}
          </div>

          <label className={styles.check} htmlFor={ids.notify}>
            <input
              id={ids.notify}
              type="checkbox"
              checked={notify}
              disabled={permission === "unsupported" || permission === "denied" || blocked}
              onChange={(e) => void toggleNotify(e.target.checked)}
            />
            <span>Tell me when it is done</span>
          </label>
          {help ? <p className={styles.small}>{help}</p> : null}

          {touched && problem ? (
            <p className={styles.error} role="alert">
              {problem}
            </p>
          ) : null}
          {revision.postError ? (
            <p className={styles.error} role="alert" data-testid="revise-error">
              {revision.postError}
            </p>
          ) : null}

          {/* Said before anything is sent, next to the button that sends it (rulings 6 and 17). */}
          <div className={styles.actions}>
            <button type="submit" className="btn btn-seal" disabled={blocked || (!!problem && touched)} data-testid="revise-submit">
              {revision.submitting ? <span className="spinner" aria-hidden="true" /> : null}
              Make this edit
            </button>
            <div className={styles.before}>
              <p id={ids.uses} className={styles.fresh} data-testid="revise-uses">
                {USES_ONE_EDIT}
              </p>
              <p id={ids.fresh} className={styles.fresh} data-testid="revise-fresh">
                {freshStartText(revision.open)}
              </p>
            </div>
          </div>
        </form>
      ) : null}

      {left > 0 && !askable && !running ? (
        <p className={styles.small} data-testid="revise-attempts">
          {attemptsLine} You can always make a new game from the home page.
        </p>
      ) : null}
      {left === 0 && !running ? (
        <p className={styles.small}>Every edit is used, so this game can't be changed any more. You can always make a new game from the home page.</p>
      ) : null}
      {left === 0 && revision.postError ? (
        <p className={styles.error} role="alert" data-testid="revise-error">
          {revision.postError}
        </p>
      ) : null}

      <History revision={revision} />
    </div>
  );
}

function Running({ revision }: { revision: RevisionState }) {
  const job = revision.running?.job;
  const now = useNow(true, 250);
  // Eased and never backwards, as on the progress screen.
  const [pct, setPct] = useState(job?.pct ?? 0);
  const last = useRef(now);
  useEffect(() => {
    const dt = now - last.current;
    last.current = now;
    setPct((p) => displayPct(p, job?.pct ?? 0, dt, false));
  }, [now, job?.pct]);
  // The form it replaces had focus: keep focus in the drawer, on what is happening now.
  const own = useRef<HTMLElement>(null);
  useEffect(() => {
    const ae = document.activeElement;
    if (!ae || ae === document.body) own.current?.focus();
  }, []);
  return (
    <section ref={own} tabIndex={-1} className={styles.running} aria-label="Your edit in progress" data-testid="revise-running">
      <p className={styles.small}>You asked:</p>
      <blockquote className={styles.request}>{revision.running?.prompt || job?.prompt}</blockquote>
      <div className={styles.meter} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label="Edit progress">
        <span style={{ width: `${Math.round(pct)}%` }} />
      </div>
      <p className={styles.small}>{Math.round(pct)}% done</p>
      {job?.stages?.length ? (
        <div className={styles.ledger}>
          <StageLedger stages={job.stages} />
        </div>
      ) : (
        <p className={styles.small}>
          <span className="spinner" aria-hidden="true" /> Starting…
        </p>
      )}
      {revision.pollError ? <p className={styles.small}>{revision.pollError}</p> : null}
      <p className={styles.small}>You can close this and keep playing. We will tell you on this page when it is done.</p>
    </section>
  );
}

function History({ revision }: { revision: RevisionState }) {
  const entries = historyNewestFirst(revision.info);
  const now = useNow(entries.length > 0, 30_000);
  if (!entries.length) return null;
  return (
    <section className={styles.history} aria-labelledby="revise-history-h">
      <h3 id="revise-history-h">Your edits</h3>
      <ol data-testid="revise-history">
        {entries.map((e) => (
          <li key={e.n} className={styles.entry}>
            <div className={styles.entryHead}>
              <strong>Edit {e.n}</strong>
              <time dateTime={new Date(e.at).toISOString()}>{whenText(e.at, now)}</time>
            </div>
            <p className={styles.entryPrompt}>“{e.prompt}”</p>
            <p className={styles.small} data-testid="revise-history-outcome" data-outcome={e.outcome ?? "published"}>
              {historyOutcomeText(e)}
            </p>
            {e.changes.length ? (
              <ul className={styles.changes}>
                {e.changes.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
