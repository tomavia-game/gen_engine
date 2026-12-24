"use client";

import type { PrivateLoad } from "./usePrivate";
import styles from "./play-data.module.css";

export function KeyForm({ state }: { state: PrivateLoad<unknown> }) {
  return (
    <>
      {state.needKey ? (
        <form
          className={`parchment ruled ${styles.keyForm}`}
          onSubmit={(e) => {
            e.preventDefault();
            state.open();
          }}
        >
          <label htmlFor="pd-key">Feedback key</label>
          <input id="pd-key" type="password" value={state.key} onChange={(e) => state.setKey(e.target.value)} autoFocus data-testid="play-data-key" />
          <button type="submit" className="btn btn-seal" disabled={state.busy || !state.key.trim()}>
            Open
          </button>
        </form>
      ) : null}
      {state.error ? (
        <p role="alert" className={styles.error}>
          {state.error}
        </p>
      ) : null}
    </>
  );
}
