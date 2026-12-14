/** The suite page's tables: results, flags, tallies, and the per-item sample cards. */
import Link from "next/link";
import type { EvalItem, EvalRun, IndexEntry, MetricDef, Stat } from "@gen/evals/record";
import { itemView } from "@gen/evals/catalogue";
import { FLAG_LABELS, TALLY_LABELS } from "../../lib/evals/labels";
import { formatValue, spreadText } from "../../lib/evals/format";
import { isEstimated } from "../../lib/evals/rank";
import { coverageText, flagCellText, flagCount, humanize, resultsBehind, type FlagTable, type TallyTable } from "../../lib/evals/suite";
import { EstTag, JudgedTag, KindTag, kindColClass, MetricHeading, modelHref, providerLabel, Value } from "./parts";
import styles from "./evals.module.css";

/**
 * Rows are subjects, columns every metric a latest run reports; the best value per column is marked.
 * A cell a run does not report says so in words, and links to the run notes when the run has any.
 */
export function ResultsTable({ entries, metrics, best, caption, unranked, suiteMetrics, notesFor, block }: { entries: IndexEntry[]; metrics: MetricDef[]; best: Map<string, Set<string>>; caption: string; unranked?: Map<string, string[]>; suiteMetrics?: MetricDef[]; notesFor?: Set<string>; block?: string }) {
  return (
    <div className={styles.scroller} tabIndex={0} role="region" aria-label={caption}>
      <table className={styles.table} data-results={block ?? "all"}>
        <caption className="visually-hidden">{caption}. Under each mean: n, then the lowest to the highest repetition mean. The best value in each ranked column is marked “best”.</caption>
        <thead>
          <tr>
            <th scope="col" className={`${styles.rowHead} ${styles.left}`}>
              Model
            </th>
            {metrics.map((m) => (
              <th key={m.id} scope="col" className={kindColClass(m)} data-metric={m.id} data-scope={m.scope ?? ""} data-kind={m.kind}>
                <MetricHeading metric={m} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr key={e.id}>
              <th scope="row" className={styles.rowHead}>
                <Link href={modelHref(e.subject.id)}>{e.subject.label}</Link>
                <span className={styles.provider}>{providerLabel(e.subject.provider)}</span>
                {unranked?.get(e.subject.id) ? <span className={styles.reason}>Not ranked: {unranked.get(e.subject.id)!.join("; ")}</span> : null}
              </th>
              {metrics.map((m) => {
                const s = e.summary[m.id];
                const isBest = !!best.get(m.id)?.has(e.subject.id);
                const cls = [isBest ? styles.best : "", kindColClass(m) ?? ""].filter(Boolean).join(" ") || undefined;
                return (
                  <td key={m.id} className={cls}>
                    {s ? (
                      <>
                        <Value value={s.mean} n={s.n} metric={m} estimated={isEstimated(m, e)} cover={coverageText(s, resultsBehind(e, m, suiteMetrics ?? metrics))} />
                        <CellSpread stat={s} metric={m} />
                        {isBest ? <span className="visually-hidden"> (best)</span> : null}
                      </>
                    ) : notesFor?.has(e.subject.id) ? (
                      <a href="#run-notes" className={styles.notReported} title="This run does not report this measure; the notes on the runs below say more">
                        — not reported, see notes
                      </a>
                    ) : (
                      <span className={styles.notReported} title="This run does not report this measure">
                        — not reported
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The spread across repetitions in a table cell: short, with the full sentence as its title. */
function CellSpread({ stat, metric }: { stat: Stat; metric: MetricDef }) {
  const full = spreadText(stat, metric.unit);
  if (!full || stat.repMin === undefined || stat.repMax === undefined) return null;
  const short = stat.reps === 1 ? "1 rep" : formatValue(stat.repMin, metric.unit) === formatValue(stat.repMax, metric.unit) ? `${stat.reps} reps, same` : `${formatValue(stat.repMin, metric.unit)}–${formatValue(stat.repMax, metric.unit)}, ${stat.reps} reps`;
  return (
    <span className={styles.cellSpread} title={full}>
      <span className="visually-hidden">{full}</span>
      <span aria-hidden="true">{short}</span>
    </span>
  );
}

/** One cell per item and model, every repetition written out: "r1 yes · r2 – · r3 –" with "1 of 3" under it. */
export function FlagTableView({ table, subjects, itemLabel }: { table: FlagTable; subjects: { id: string; label: string }[]; itemLabel: (id: string) => string }) {
  const rows = subjects.filter((s) => table.cells.has(s.id));
  return (
    <div className={styles.scroller} tabIndex={0} role="region" aria-label={FLAG_LABELS[table.name]?.label ?? "Outcome"}>
      <table className={styles.table}>
        <caption className="visually-hidden">{FLAG_LABELS[table.name]?.label ?? "Outcome"} per item and model, one value per repetition (r1, r2, r3); “–” means that repetition did not set it</caption>
        <thead>
          <tr>
            <th scope="col" className={`${styles.rowHead} ${styles.left}`}>
              Model
            </th>
            {table.items.map((i) => (
              <th key={i} scope="col" className={styles.left}>
                {itemLabel(i)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.id}>
              <th scope="row" className={styles.rowHead}>
                <Link href={modelHref(s.id)}>{s.label}</Link>
              </th>
              {table.items.map((i) => {
                const cell = table.cells.get(s.id)?.get(i);
                return (
                  <td key={i} className={`${styles.left} ${styles.mono}`} data-flag-reps={cell ? cell.reps.length : 0}>
                    {cell ? (
                      <>
                        <span className={styles.flagReps}>{flagCellText(cell)}</span>
                        {cell.reps.length > 1 && cell.reps.some((r) => r.value === undefined) ? <span className={styles.cellSpread}>set in {flagCount(cell)} repetitions</span> : null}
                      </>
                    ) : (
                      <span className={styles.notReported}>— not set</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Counted lists: one row per name (an issue code, a cut), one column per model, summed over every item. */
export function TallyTableView({ table, subjects }: { table: TallyTable; subjects: { id: string; label: string }[] }) {
  const cols = subjects.filter((s) => table.cells.has(s.id));
  return (
    <div className={styles.scroller} tabIndex={0} role="region" aria-label={TALLY_LABELS[table.name]?.label ?? "Count"}>
      <table className={styles.table}>
        <caption className="visually-hidden">{TALLY_LABELS[table.name]?.label ?? "Count"}: how often each one occurred, summed over every item and every repetition, per model</caption>
        <thead>
          <tr>
            <th scope="col" className={`${styles.rowHead} ${styles.left}`}>
              {TALLY_LABELS[table.name]?.label ?? "Count"}
            </th>
            {cols.map((s) => (
              <th key={s.id} scope="col">
                {s.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.keys.map((k) => (
            <tr key={k}>
              <th scope="row" className={`${styles.rowHead} ${styles.mono}`}>
                {k}
              </th>
              {cols.map((s) => {
                const v = table.cells.get(s.id)?.get(k);
                return <td key={s.id}>{v ? v : <span className={styles.muted}>0</span>}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One model's output for one item: the sample, its own numbers and any judged scores. */
export function SampleCard({ run, item, metrics, heading, headingHref }: { run: EvalRun; item: EvalItem; metrics: MetricDef[]; heading: string; headingHref?: string }) {
  const defs = new Map(metrics.map((m) => [m.id, m]));
  const sample = item.samples?.[0];
  const reps = run.items.filter((i) => i.item === item.item).length;
  // The item as its own block reports it: an edit shows the edit columns (its usable verdict among them), never the sheet checks.
  // Only values with a column definition: a raw key is never shown as a label.
  const own = Object.entries(itemView(run.suite, item).metrics).filter(([k]) => !["ok", "seconds", "usd"].includes(k) && defs.has(k));
  return (
    <article className={item.ok ? styles.sample : styles.sampleFailed}>
      <div className={styles.sampleHead}>
        {headingHref ? <Link href={headingHref}>{heading}</Link> : <strong>{heading}</strong>}
        <span className={item.ok ? styles.ok : styles.error}>{item.ok ? "finished" : "failed"}</span>
      </div>
      {sample ? (
        // Plain <img>: samples are small static WebP files; the image optimiser adds nothing for them.
        // eslint-disable-next-line @next/next/no-img-element
        <img className={styles.sampleImg} src={sample} width={256} height={256} loading="lazy" decoding="async" alt={`${heading}: output for ${item.item}, repetition ${item.rep}`} />
      ) : null}
      {item.excerpt ? <pre className={styles.excerpt}>{item.excerpt}</pre> : null}
      {item.error ? <p className={styles.error}>{item.error}</p> : null}
      <dl className={styles.facts}>
        <dt>Repetition shown</dt>
        <dd>
          {item.rep} of {reps}
        </dd>
        <dt>Seconds</dt>
        <dd>{formatValue(item.seconds, "seconds")}</dd>
        <dt>Dollars</dt>
        <dd>
          {formatValue(item.usd, "usd")}
          {run.usdEstimated ? <EstTag /> : null}
        </dd>
        {own.map(([k, v]) => {
          const d = defs.get(k);
          return (
            <Fact
              key={k}
              wide={d?.kind === "labelled"}
              label={
                <>
                  {d?.label ?? humanize(k)}
                  {d ? <KindTag metric={d} /> : null}
                </>
              }
              value={d ? formatValue(v, d.unit) : formatValue(v, "count")}
            />
          );
        })}
        {Object.entries(item.judged ?? {}).map(([k, j]) => {
          const d = defs.get(`judged.${k}`) ?? defs.get(`edit.judged.${k}`);
          return (
            <Fact
              key={`j-${k}`}
              wide
              label={
                <>
                  {d?.label ?? humanize(k)}
                  <JudgedTag />
                </>
              }
              value={
                <>
                  {j.mean.toFixed(2)} <span className={styles.muted}>({j.scores.join(", ")}; n = {j.n}, spread {j.spread})</span>
                </>
              }
            />
          );
        })}
      </dl>
    </article>
  );
}

function Fact({ label, value, wide }: { label: React.ReactNode; value: React.ReactNode; wide?: boolean }) {
  return (
    <>
      <dt className={wide ? styles.factWide : undefined}>{label}</dt>
      <dd className={wide ? styles.factWide : undefined}>{value}</dd>
    </>
  );
}
