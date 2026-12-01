"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getActiveJob, setActiveJob, type JobEntry } from "../../lib/creator";
import styles from "./ResumeBanner.module.css";

const STALE_MS = 2 * 60 * 60 * 1000;

/** If this browser left a game in the workshop, offer the way back. */
export function ResumeBanner() {
  const [entry, setEntry] = useState<JobEntry | null>(null);

  useEffect(() => {
    const e = getActiveJob();
    if (e && Date.now() - e.createdAt < STALE_MS) setEntry(e);
  }, []);

  if (!entry) return null;
  const short = entry.prompt.length > 90 ? `${entry.prompt.slice(0, 87)}…` : entry.prompt;
  return (
    <aside className={styles.banner} aria-label="Game in progress">
      <span className={styles.dot} aria-hidden="true" />
      <p className={styles.text}>
        <strong>Still in the workshop:</strong> <em>“{short}”</em>
      </p>
      <div className={styles.actions}>
        <Link href={`/make/${encodeURIComponent(entry.id)}`} className="btn btn-brass">
          Return to it
        </Link>
        <button
          type="button"
          className="btn btn-quiet"
          onClick={() => {
            setActiveJob(null);
            setEntry(null);
          }}
        >
          Dismiss
        </button>
      </div>
    </aside>
  );
}
