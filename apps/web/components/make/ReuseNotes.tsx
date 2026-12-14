import styles from "./progress.module.css";

/**
 * What the game reused from similar published games (`Job.reuse.lines`, through `reuseLines`), shown to
 * the creator on the progress screen and on their play page. Renders nothing when the list is empty.
 */
export function ReuseNotes({ lines, className }: { lines: readonly string[]; className?: string }) {
  if (!lines.length) return null;
  return (
    <section className={`parchment ${styles.changes} ${className ?? ""}`} aria-labelledby="reuse-h" data-testid="build-reuse">
      <h2 id="reuse-h" className={styles.changesTitle}>
        Built on games like it
      </h2>
      <p className={styles.changesLead}>Your story and your ideas are new. These parts come from similar games in the gallery that played well:</p>
      <ul className={styles.changesList}>
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </section>
  );
}
