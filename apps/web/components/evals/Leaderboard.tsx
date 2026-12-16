import Link from "next/link";
import { UNRANKED } from "@gen/evals/rank";
import type { IndexEntry, MetricDef, Stat } from "@gen/evals/record";
import { betterWords, rankText, spreadText } from "../../lib/evals/format";
import { barFraction, isEstimated, type Leaderboard as Board, type LeaderboardBlock } from "../../lib/evals/rank";
import { coverageText, resultsBehind, judgeLines, scopeName, singleSampleNote } from "../../lib/evals/suite";
import { Bar, KindTag, modelHref, providerLabel, suiteHref, Value } from "./parts";
import styles from "./evals.module.css";

/** One category: a block per suite metric that counts toward it, or a plain "No runs yet". */
export function Leaderboard({ board }: { board: Board }) {
  const id = `cat-${board.category}`;
  const hasRows = board.blocks.some((b) => b.ranked.length + b.unranked.length > 0);
  return (
    <section className={styles.section} aria-labelledby={id} data-category={board.category}>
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
  const { suite, metric, ranked, unranked, max } = block;
  const empty = ranked.length + unranked.length === 0;
  // A board whose ranked numbers stand on one item says so beside them.
  const isSingle = unranked.some((r) => r.reason === UNRANKED.single);
  const single = isSingle ? singleSampleNote(1, suite.id === "games" ? "game" : "item") : null;
  return (
    <div className={styles.panel} data-board={`${suite.id}:${metric.id}`} data-scope={metric.scope ?? ""} data-kind={metric.kind}>
      <div className={styles.panelHead}>
        <h3>
          <Link href={suiteHref(suite.id)}>{suite.title}</Link>
        </h3>
        <p className={styles.panelMeta}>
          {metric.scope ? <span className={styles.scopeLabel}>{scopeName(metric.scope)}: </span> : null}
          {metric.label}
          <KindTag metric={metric} />, {betterWords(metric.better)}
        </p>
        {single ? <p className={styles.panelMeta}>{single}</p> : null}
        {metric.kind !== "measured" ? (
          <p className={styles.panelMeta} data-judged-by="">
            {metric.kind === "labelled" ? "Scored against " : "Judged by "}
            {(judgeLines([metric])[0] ?? "").replace(`${metric.label}: `, "")}
          </p>
        ) : null}
      </div>
      {empty ? (
        <p className={styles.empty}>No runs yet.</p>
      ) : (
        <table className={styles.board}>
          <caption className="visually-hidden">
            {suite.title}: {metric.scope ? `${scopeName(metric.scope)}, ` : ""}{metric.label}, {betterWords(metric.better)}. Rows with “=” share a rank because their spreads across repetitions overlap; rows under “Not ranked” say why.
          </caption>
          <thead>
            <tr>
              <th scope="col" className={styles.rankCell}>
                #
              </th>
              <th scope="col">Model</th>
              <th scope="col" className={styles.valueCell}>
                Mean
              </th>
              <th scope="col" className={styles.barCell}>
                <span className="visually-hidden">Bar with the spread across repetitions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {ranked.length === 0 ? (
              <tr>
                <td colSpan={4} className={styles.noneRanked}>
                  {isSingle
                    ? "Nothing is ranked here: the numbers stand on one item, which is a single sample."
                    : "Nothing ranked yet: no run meets the rule (three repetitions, on the newest code and art library, at least two runs on the same items)."}
                </td>
              </tr>
            ) : null}
            {ranked.map((r) => (
              <Row key={r.entry.id} entry={r.entry} stat={r.stat} metric={metric} max={max} rank={rankText(r.rank, r.tied)} cover={coverageText(r.stat, resultsBehind(r.entry, metric, suite.metrics))} />
            ))}
          </tbody>
          {unranked.length ? (
            <tbody className={styles.unrankedBody}>
              <tr>
                <th scope="colgroup" colSpan={4} className={styles.unrankedHead}>
                  Not ranked
                </th>
              </tr>
              {unranked.map((r) => (
                <Row key={r.entry.id} entry={r.entry} stat={r.stat} metric={metric} max={max} reason={r.reason} cover={coverageText(r.stat, resultsBehind(r.entry, metric, suite.metrics))} />
              ))}
            </tbody>
          ) : null}
        </table>
      )}
    </div>
  );
}

function Row({ entry, stat, metric, max, rank, reason, cover }: { entry: IndexEntry; stat: Stat; metric: MetricDef; max: number; rank?: string; reason?: string; cover?: string | null }) {
  const spread = spreadText(stat, metric.unit);
  const range = stat.repMin !== undefined && stat.repMax !== undefined && (stat.reps ?? 0) > 1 ? ([barFraction(stat.repMin, max), barFraction(stat.repMax, max)] as const) : undefined;
  return (
    <tr className={reason ? styles.unrankedRow : undefined} data-row={reason ? "unranked" : "ranked"}>
      <td className={styles.rankCell}>{rank ?? <span aria-label="not ranked">–</span>}</td>
      <th scope="row" className={styles.modelCell} style={{ fontWeight: "inherit" }}>
        <Link href={modelHref(entry.subject.id)}>{entry.subject.label}</Link>
        <span className={styles.provider}>{providerLabel(entry.subject.provider)}</span>
        {spread ? <span className={styles.spread}>{spread}</span> : null}
        {reason ? <span className={styles.reason}>Not ranked: {reason}</span> : null}
      </th>
      <td className={styles.valueCell} data-value>
        <Value value={stat.mean} n={stat.n} metric={metric} estimated={isEstimated(metric, entry)} cover={cover} />
      </td>
      <td className={styles.barCell}>
        <Bar fraction={barFraction(stat.mean, max)} judged={metric.kind === "judged"} range={range} />
      </td>
    </tr>
  );
}
