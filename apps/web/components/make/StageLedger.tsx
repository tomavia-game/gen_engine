import type { StageStatus } from "@gen/spec";
import { formatStageMs, stageRows } from "../../lib/progress";
import styles from "./progress.module.css";

const STATUS_TEXT: Record<StageStatus["status"], string> = {
  pending: "waiting",
  running: "in progress",
  done: "done",
  failed: "stopped",
  skipped: "not needed",
};

function Marker({ status }: { status: StageStatus["status"] }) {
  return (
    <span className={styles.marker} data-status={status} aria-hidden="true">
      {status === "done" ? (
        <svg viewBox="0 0 24 24" width="22" height="22">
          <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="2 1.6" />
          <path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : status === "failed" ? (
        <svg viewBox="0 0 24 24" width="22" height="22">
          <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <path d="M8.5 8.5l7 7M15.5 8.5l-7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      ) : status === "running" ? (
        <svg viewBox="0 0 24 24" width="22" height="22" className={styles.markerSpin}>
          <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
          <path d="M12 3a9 9 0 0 1 9 9" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      ) : status === "skipped" ? (
        <svg viewBox="0 0 24 24" width="22" height="22">
          <path d="M7 12h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" width="22" height="22">
          <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      )}
    </span>
  );
}

/** The work order: each pipeline stage with its live status, time taken and current note. */
export function StageLedger({ stages }: { stages: readonly StageStatus[] }) {
  const rows = stageRows(stages);
  return (
    <ol className={styles.ledger} aria-label="Build stages">
      {rows.map((s) => (
        <li key={s.id} className={styles.row} data-status={s.status} data-current={s.current || undefined}>
          <Marker status={s.status} />
          <div className={styles.rowBody}>
            <span className={styles.rowLabel}>
              {s.label}
              <span className="visually-hidden">, {STATUS_TEXT[s.status]}</span>
            </span>
            {s.note && (s.status === "running" || s.status === "failed") ? <span className={styles.rowNote}>{s.note}</span> : null}
          </div>
          <span className={styles.rowTime}>{s.status === "done" ? formatStageMs(s.ms) : ""}</span>
        </li>
      ))}
    </ol>
  );
}
