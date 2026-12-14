import Link from "next/link";
import { betterWords } from "../../lib/evals/format";
import { barFraction, isEstimated, type Leaderboard as Board, type LeaderboardBlock } from "../../lib/evals/rank";
import { Bar, JudgedTag, modelHref, providerLabel, suiteHref, Value } from "./parts";
import styles from "./evals.module.css";

/** One category: a block per suite metric that counts toward it, or a plain "No runs yet". */
export function Leaderboard({ board }: { board: Board }) {
  const id = `cat-${board.category}`;
  const hasRows = board.blocks.some((b) => b.rows.length > 0);
  return (
    <section className={styles.section} aria-labelledby={id}>
      <h2 id={id}>{board.label}</h2>
      {!hasRows ? (
        <p className={styles.empty}>
          No runs yet
          {board.blocks.length ? ` (${board.blocks.map((b) => b.suite.title).join(", ")} will report this).` : "."}
        </p>
      ) : (
        <div className={styles.blocks}>
          {board.blocks.map((b) => (
            <Block key={`${b.suite.id}:${b.metric.id}`} block={b} />
          ))}
        </div>
      )}
    </section>
  );
}

function Block({ block }: { block: LeaderboardBlock }) {
  const { suite, metric, rows, max } = block;
  const judged = metric.kind === "judged";
  return (
    <div className={styles.panel}>
      <div className={styles.panelHead}>
        <h3>
          <Link href={suiteHref(suite.id)}>{suite.title}</Link>
        </h3>
        <p className={styles.panelMeta}>
          {metric.label}
          {judged ? <JudgedTag /> : null}, {betterWords(metric.better)}
        </p>
      </div>
      {rows.length === 0 ? (
        <p className={styles.empty}>No runs yet.</p>
      ) : (
        <table className={styles.board}>
          <caption className="visually-hidden">
            {suite.title}: {metric.label}, {betterWords(metric.better)}
          </caption>
          <thead>
            <tr>
              <th scope="col" className={styles.rankCell}>
                #
              </th>
              <th scope="col">Model</th>
              <th scope="col" className={styles.valueCell}>
                Value
              </th>
              <th scope="col" className={styles.barCell}>
                <span className="visually-hidden">Bar</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.item.id}>
                <td className={styles.rankCell}>{r.rank ?? "–"}</td>
                <th scope="row" className={styles.modelCell} style={{ fontWeight: "inherit" }}>
                  <Link href={modelHref(r.item.subject.id)}>{r.item.subject.label}</Link>
                  <span className={styles.provider}>{providerLabel(r.item.subject.provider)}</span>
                </th>
                <td className={styles.valueCell}>
                  <Value value={r.stat.mean} n={r.stat.n} metric={metric} estimated={isEstimated(metric, r.item)} />
                </td>
                <td className={styles.barCell}>
                  <Bar fraction={barFraction(r.stat.mean, max)} judged={judged} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
