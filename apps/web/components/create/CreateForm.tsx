"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { api, ApiError } from "../../lib/api";
import type { ModelChoice } from "@gen/spec";
import { getAccessCode, getModelChoice, saveAccessCode, saveJobEntry, saveModelChoice, setActiveJob } from "../../lib/creator";
import { effectiveModel, jobModel, offeredModels, SAVANT_COPY } from "../../lib/models";
import { EXAMPLES } from "../examples";
import { Glyph } from "../Glyph";
import styles from "./CreateForm.module.css";

/** The server's MAX_PROMPT_CHARS default. */
const MAX = 600;

export function CreateForm() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  // False until this component's script runs. The form is rendered by the server first, and a submit pressed
  // before the script has loaded would be a plain page load that loses the idea; so the button waits for it.
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState(0);
  // The site may ask for an access code before it makes a game (GET /api/health says so; a 401 says so too).
  const [needsCode, setNeedsCode] = useState(false);
  const [code, setCode] = useState("");
  // Model choices the server offers beside the default (GET /api/health), and the creator's
  // remembered choice, which counts only while it is offered.
  const [offered, setOffered] = useState<ModelChoice[]>([]);
  const [remembered, setRemembered] = useState<ModelChoice>("default");
  const model = effectiveModel(remembered, offered);
  const ref = useRef<HTMLTextAreaElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const errId = useId();
  const savantId = useId();
  const savantHelpId = useId();

  useEffect(() => {
    let live = true;
    setCode(getAccessCode());
    setRemembered(getModelChoice());
    // One health read answers both: whether to ask for a code and which models to offer.
    void api.health().then((h) => {
      if (!live) return;
      if (h?.accessCode === true) setNeedsCode(true);
      setOffered(offeredModels(h));
    });
    return () => {
      live = false;
    };
  }, []);

  // "Change the idea" from onboarding comes back with ?prompt=...
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("prompt");
    // Text typed into the server-rendered field before this script ran is kept, not replaced by the empty state.
    const typed = ref.current?.value ?? "";
    if (typed.trim()) setPrompt(typed.slice(0, MAX));
    else if (q) {
      setPrompt(q.slice(0, MAX));
      ref.current?.focus();
    }
    setReady(true);
  }, []);

  const trimmed = prompt.trim();
  const canSubmit = trimmed.length >= 8 && !busy;

  async function submit() {
    if (!canSubmit) {
      if (!busy) setError("Give us a little more to go on: a sentence about who you are and what you do.");
      ref.current?.focus();
      return;
    }
    const sent = code.trim();
    if (needsCode && !sent) {
      setError("Enter the access code to make a game.");
      codeRef.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const job = await api.createJob(trimmed, sent, model);
      saveAccessCode(sent);
      const ran = jobModel(job);
      saveJobEntry({ id: job.id, prompt: trimmed, editToken: job.editToken, createdAt: Date.now(), model: ran === "default" ? undefined : ran });
      if (job.status !== "failed") setActiveJob(job.id);
      router.push(`/make/${encodeURIComponent(job.id)}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        // Asked for a code, or the one sent was wrong: show the field and forget a stored code that no longer works.
        setNeedsCode(true);
        saveAccessCode("");
        setError(sent ? "That access code isn't right. Check it and try again." : err.message);
        setBusy(false);
        requestAnimationFrame(() => codeRef.current?.focus());
        return;
      }
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  function setSavant(on: boolean) {
    const next: ModelChoice = on ? "savant" : "default";
    setRemembered(next);
    saveModelChoice(next);
  }

  function pickExample(text: string) {
    setPrompt(text);
    setError(null);
    setFlash((n) => n + 1);
    const el = ref.current;
    if (el) {
      el.focus();
      requestAnimationFrame(() => el.setSelectionRange(text.length, text.length));
    }
  }

  return (
    <div className={styles.wrap}>
      <form
        id="make"
        className={`parchment ruled ${styles.sheet}`}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        aria-busy={busy}
      >
        <label htmlFor="prompt" className={styles.label}>
          Your idea
        </label>
        <textarea
          id="prompt"
          ref={ref}
          data-flash={flash > 0 ? flash % 2 : undefined}
          className={styles.input}
          value={prompt}
          maxLength={MAX}
          rows={3}
          readOnly={busy}
          placeholder="A lantern-bearer crosses a drowned marsh to deliver the last letters before the fog swallows the village…"
          aria-describedby={`${hintId}${error ? ` ${errId}` : ""}`}
          aria-invalid={error ? true : undefined}
          onChange={(e) => {
            setPrompt(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void submit();
            }
          }}
        />
        {needsCode ? (
          <div className={styles.code}>
            <label htmlFor="access-code" className={styles.codeLabel}>
              Access code
            </label>
            <input
              id="access-code"
              ref={codeRef}
              className={styles.codeInput}
              type="text"
              name="accessCode"
              value={code}
              maxLength={64}
              autoComplete="off"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              readOnly={busy}
              placeholder="Ask whoever shared this site with you"
              onChange={(e) => {
                setCode(e.target.value);
                if (error) setError(null);
              }}
            />
          </div>
        ) : null}
        {offered.includes("savant") ? (
          <div className={styles.model}>
            <button
              type="button"
              id={savantId}
              role="switch"
              aria-checked={model === "savant"}
              aria-describedby={savantHelpId}
              className={styles.switch}
              disabled={busy}
              onClick={() => setSavant(model !== "savant")}
            >
              <span className={styles.thumb} aria-hidden="true" />
            </button>
            <div className={styles.modelText}>
              <label htmlFor={savantId} className={styles.modelLabel}>
                {SAVANT_COPY.label}
              </label>
              <p id={savantHelpId} className={styles.modelHelp}>
                {SAVANT_COPY.help}
              </p>
            </div>
          </div>
        ) : null}
        <div className={styles.bar}>
          <p id={hintId} className={styles.hint}>
            <span className={styles.count} aria-live="off">
              {prompt.length}/{MAX}
            </span>
            <span className={styles.keys}>
              <kbd>Enter</kbd> to begin · <kbd>Shift</kbd>+<kbd>Enter</kbd> for a new line
            </span>
          </p>
          {/* Disabled until the script runs (see `ready`), keeping its normal look so nothing flashes. */}
          <button type="submit" className={`btn btn-seal btn-lg ${styles.submit}`} disabled={busy || !ready} data-waiting={ready ? undefined : ""}>
            {busy ? (
              <>
                <span className="spinner" aria-hidden="true" /> Reading your idea…
              </>
            ) : (
              <>
                Begin <span className="arrow" aria-hidden="true">→</span>
              </>
            )}
          </button>
        </div>
        {error ? (
          <p id={errId} role="alert" className={styles.error}>
            {error}
          </p>
        ) : null}
      </form>

      <section aria-labelledby="examples-h" className={styles.examples}>
        <h2 id="examples-h" className={styles.examplesTitle}>
          Or borrow a spark
        </h2>
        <ul className={styles.cards}>
          {EXAMPLES.map((ex, i) => (
            <li key={ex.genre} style={{ animationDelay: `${120 + i * 70}ms` }} className={styles.cardItem}>
              <button type="button" className={styles.card} onClick={() => pickExample(ex.prompt)} disabled={busy}>
                <span className={styles.genre}>
                  <Glyph name={ex.glyph} size={18} />
                  {ex.genre}
                </span>
                <span className={styles.cardText}>{ex.prompt}</span>
                <span className={styles.use} aria-hidden="true">
                  Use this idea →
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
