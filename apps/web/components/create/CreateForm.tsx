"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { api, ApiError } from "../../lib/api";
import { saveJobEntry, setActiveJob } from "../../lib/creator";
import { EXAMPLES } from "../examples";
import { Glyph } from "../Glyph";
import styles from "./CreateForm.module.css";

const MAX = 400;

export function CreateForm() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState(0);
  const ref = useRef<HTMLTextAreaElement>(null);
  const hintId = useId();
  const errId = useId();

  // "Change the idea" from onboarding comes back with ?prompt=...
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("prompt");
    if (q) {
      setPrompt(q.slice(0, MAX));
      ref.current?.focus();
    }
  }, []);

  const trimmed = prompt.trim();
  const canSubmit = trimmed.length >= 8 && !busy;

  async function submit() {
    if (!canSubmit) {
      if (!busy) setError("Give us a little more to go on: a sentence about who you are and what you do.");
      ref.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const job = await api.createJob(trimmed);
      saveJobEntry({ id: job.id, prompt: trimmed, editToken: job.editToken, createdAt: Date.now() });
      if (job.status !== "failed") setActiveJob(job.id);
      router.push(`/make/${encodeURIComponent(job.id)}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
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
        <div className={styles.bar}>
          <p id={hintId} className={styles.hint}>
            <span className={styles.count} aria-live="off">
              {prompt.length}/{MAX}
            </span>
            <span className={styles.keys}>
              <kbd>Enter</kbd> to begin · <kbd>Shift</kbd>+<kbd>Enter</kbd> for a new line
            </span>
          </p>
          <button type="submit" className={`btn btn-seal btn-lg ${styles.submit}`} disabled={busy}>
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
