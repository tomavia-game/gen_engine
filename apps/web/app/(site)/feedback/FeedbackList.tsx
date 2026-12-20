"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FeedbackListItem } from "@gen/spec";
import { api, ApiError } from "../../../lib/api";
import styles from "./feedback.module.css";

const KEY = "gen.feedbackKey";

/** Groups feedback by game, newest feedback first; asks for the key when the server wants one. */
export function FeedbackList() {
  const [key, setKey] = useState("");
  const [items, setItems] = useState<FeedbackListItem[]>();
  const [error, setError] = useState<string>();
  const [needKey, setNeedKey] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (k: string) => {
    setBusy(true);
    setError(undefined);
    try {
      setItems(await api.listFeedback(k));
      setNeedKey(false);
      if (k) localStorage.setItem(KEY, k);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setNeedKey(true);
        if (k) setError("That key is not right.");
      } else setError(err instanceof ApiError ? err.message : "Couldn't load feedback.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    const k = localStorage.getItem(KEY) ?? "";
    setKey(k);
    void load(k);
  }, [load]);

  const games = useMemo(() => {
    const by = new Map<string, FeedbackListItem[]>();
    for (const f of items ?? []) by.set(f.gameId, [...(by.get(f.gameId) ?? []), f]);
    return [...by.values()];
  }, [items]);

  return (
    <>
      <header className={styles.head}>
        <p className="eyebrow left">Private</p>
        <h1 className={styles.title}>Player feedback</h1>
        <p className={styles.lede}>
          {items ? `${items.length} piece${items.length === 1 ? "" : "s"} of feedback on ${games.length} game${games.length === 1 ? "" : "s"}, newest first.` : "Feedback players left from each game's play page."}
        </p>
      </header>

      {needKey ? (
        <form
          className={`parchment ruled ${styles.keyForm}`}
          onSubmit={(e) => {
            e.preventDefault();
            void load(key.trim());
          }}
        >
          <label htmlFor="fb-key">Feedback key</label>
          <input id="fb-key" type="password" value={key} onChange={(e) => setKey(e.target.value)} autoFocus data-testid="feedback-key" />
          <button type="submit" className="btn btn-seal" disabled={busy || !key.trim()}>
            Open
          </button>
        </form>
      ) : null}
      {error ? <p role="alert" className={styles.error}>{error}</p> : null}
      {items && games.length === 0 ? <p className={styles.lede}>No feedback yet.</p> : null}

      <div className={styles.list}>
        {games.map((list) => {
          const g = list[0]!;
          const stars = list.filter((f) => f.rating).map((f) => f.rating!);
          const avg = stars.length ? (stars.reduce((a, b) => a + b, 0) / stars.length).toFixed(1) : null;
          return (
            <section key={g.gameId} className={`parchment ${styles.game}`} data-testid="feedback-game">
              <Link href={`/g/${g.gameId}`} className={styles.thumb}>
                {g.thumbUrl ? <img src={g.thumbUrl} alt="" /> : null}
              </Link>
              <div className={styles.info}>
                <h2>
                  <Link href={`/g/${g.gameId}`}>{g.title}</Link>
                </h2>
                {g.tagline ? <p className={styles.tagline}>{g.tagline}</p> : null}
                {g.synopsis ? <p className={styles.synopsis}>{g.synopsis}</p> : null}
                <p className={styles.meta}>
                  <Link href={`/g/${g.gameId}`}>Play the game →</Link> · {list.length} feedback{avg ? ` · ★ ${avg} average` : ""}
                </p>
                <ul className={styles.entries}>
                  {list.map((f) => (
                    <li key={f.id}>
                      <div className={styles.entryHead}>
                        {f.rating ? <span className={styles.stars}>{"★".repeat(f.rating)}{"☆".repeat(5 - f.rating)}</span> : null}
                        <time dateTime={new Date(f.at).toISOString()}>{new Date(f.at).toLocaleString()}</time>
                        <span>version {f.version}</span>
                      </div>
                      <p className={styles.text}>{f.text}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
