import type { JobNoteGroup } from "../../lib/notes";
import styles from "./progress.module.css";

/**
 * Everything the creator is told about a finished job (`jobNotes` in lib/notes.ts), one parchment
 * section per group, on the progress screen and in the creator's note on the play page. Renders
 * nothing when there are no groups. Each section keeps the test id `build-<group id>`.
 */
export function JobNotes({ groups, className }: { groups: readonly JobNoteGroup[]; className?: string }) {
  if (!groups.length) return null;
  return (
    <div className={styles.jobNotes} data-testid="job-notes">
      {groups.map((g) => (
        <section
          key={g.id}
          className={`parchment ${styles.changes} ${className ?? ""}`}
          aria-labelledby={`note-${g.id}-h`}
          data-testid={`build-${g.id}`}
          data-tone={g.tone ?? "info"}
        >
          <h2 id={`note-${g.id}-h`} className={styles.changesTitle}>
            {g.heading}
          </h2>
          {g.lead ? <p className={styles.changesLead}>{g.lead}</p> : null}
          <ul className={styles.changesList}>
            {g.lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
