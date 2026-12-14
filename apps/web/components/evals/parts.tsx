/** Small pieces shared by the /evals pages. Server components: no state, no client code. */
import Link from "next/link";
import type { IndexEntry, MetricDef, SuiteInfo } from "@gen/evals/record";
import { betterWords, formatDate, formatValue, shortCommit, formatUsd } from "../../lib/evals/format";
import styles from "./evals.module.css";

export const modelHref = (id: string) => `/evals/models/${encodeURIComponent(id)}`;
export const suiteHref = (id: string) => `/evals/${encodeURIComponent(id)}`;

const PROVIDERS: Record<string, string> = { openai: "OpenAI", anthropic: "Anthropic", subq: "SubQ", mixed: "Mixed" };
export const providerLabel = (p: string) => PROVIDERS[p] ?? p;

const KIND_WORDS: Record<string, string> = { text: "Text model", image: "Image model", lineup: "Line-up" };
export const kindLabel = (k: string) => KIND_WORDS[k] ?? k;

/** "judged": a verdict, not a count. The tooltip is the column's own description when one is given (some judged columns are a model's check or half measured). */
export function JudgedTag({ about }: { about?: string }) {
  return (
    <span className={styles.judgedTag} title={about ?? "A verdict, not a measurement in code; the method page says who gave it"}>
      judged
    </span>
  );
}

/** The column's reference was written by models: the arithmetic is measured, the "right answers" are opinions. */
export function LabelledTag({ about }: { about?: string }) {
  return (
    <span className={styles.labelledTag} data-badge="labelled" title={about ? `Scored in code against labels written by models, not by people. ${about}` : "Scored in code against labels written by models, not by people"}>
      against model-written labels
    </span>
  );
}

/** The badge a column's kind calls for: "judged", "against model-written labels", or none for a measured column. */
export function KindTag({ metric }: { metric: Pick<MetricDef, "kind" | "about"> }) {
  if (metric.kind === "judged") return <JudgedTag about={metric.about} />;
  if (metric.kind === "labelled") return <LabelledTag about={metric.about} />;
  return null;
}

/** The background a judged or labelled column gets in tables. */
export const kindColClass = (metric: Pick<MetricDef, "kind">) => (metric.kind === "judged" ? styles.judgedCol : metric.kind === "labelled" ? styles.labelledCol : undefined);

export function EstTag() {
  return (
    <abbr className={styles.estTag} title="Estimated: a model in this run has no list price, so its dollars use its tier's fallback price">
      est.
    </abbr>
  );
}

/** A value, its tags and its n. The site never shows a number without how many values stand behind it. */
export function Value({ value, n, metric, estimated, block = true, cover }: { value: number; n: number; metric: MetricDef; estimated?: boolean; block?: boolean; cover?: string | null }) {
  return (
    <>
      <span className={styles.value}>{formatValue(value, metric.unit)}</span>
      {estimated && metric.unit === "usd" ? <EstTag /> : null}
      <span className={styles.n} style={block ? undefined : { display: "inline", marginLeft: 6 }}>
        n = {n}
      </span>
      {cover ? <span className={styles.cover}>{cover}</span> : null}
    </>
  );
}

/** Bars repeat the numbers next to them (the mean, and the spread in words), so they are hidden from screen readers. */
export function Bar({ fraction, judged, range }: { fraction: number; judged?: boolean; range?: readonly [number, number] }) {
  return (
    <div className={styles.barWrap} aria-hidden="true">
      <div className={styles.track}>
        <div className={judged ? styles.fillJudged : styles.fill} style={{ width: `${(fraction * 100).toFixed(1)}%` }} />
      </div>
      {/* The spread across repetitions: lowest to highest repetition mean, drawn over the bar. */}
      {range ? <div className={styles.range} style={{ left: `${(range[0] * 100).toFixed(1)}%`, width: `${((range[1] - range[0]) * 100).toFixed(1)}%` }} /> : null}
    </div>
  );
}

export function MetricHeading({ metric }: { metric: MetricDef }) {
  return (
    <>
      {metric.label}
      <KindTag metric={metric} />
      <span className={styles.direction}>{betterWords(metric.better)}</span>
    </>
  );
}

export function SubNav({ suites, current }: { suites: SuiteInfo[]; current?: string }) {
  const links: { href: string; label: string; key: string }[] = [
    { href: "/evals", label: "Overview", key: "overview" },
    ...suites.map((s) => ({ href: suiteHref(s.id), label: s.title, key: s.id })),
    { href: "/evals/method", label: "Method", key: "method" },
  ];
  return (
    <nav aria-label="Evals">
      <ul className={styles.subnav}>
        {links.map((l) => (
          <li key={l.key}>
            <Link href={l.href} aria-current={current === l.key ? "page" : undefined}>
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Run metadata as a table: what produced each number, when and for how much. */
export function RunTable({ runs, showSubject = true, showSuite = false, suiteTitle }: { runs: IndexEntry[]; showSubject?: boolean; showSuite?: boolean; suiteTitle?: (id: string) => string }) {
  return (
    <div className={styles.scroller} tabIndex={0} role="region" aria-label="Runs">
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col" className={`${styles.rowHead} ${styles.left}`}>
              Run
            </th>
            {showSuite ? (
              <th scope="col" className={styles.left}>
                Suite
              </th>
            ) : null}
            {showSubject ? (
              <th scope="col" className={styles.left}>
                Model
              </th>
            ) : null}
            <th scope="col" className={styles.left}>
              Date
            </th>
            <th scope="col" className={styles.left}>
              Commit
            </th>
            <th scope="col" className={styles.left}>
              Runner
            </th>
            <th scope="col">Reps</th>
            <th scope="col">Items finished</th>
            <th scope="col">Spend</th>
            <th scope="col" className={styles.left}>
              Status
            </th>
          </tr>
        </thead>
        <tbody>
          {runs.map((r) => (
            <tr key={r.id}>
              <th scope="row" className={`${styles.rowHead} ${styles.mono}`}>
                {r.id}
              </th>
              {showSuite ? (
                <td className={styles.left}>
                  <Link href={suiteHref(r.suite)}>{suiteTitle ? suiteTitle(r.suite) : r.suite}</Link>
                </td>
              ) : null}
              {showSubject ? (
                <td className={styles.left}>
                  <Link href={modelHref(r.subject.id)}>{r.subject.label}</Link>
                </td>
              ) : null}
              <td className={styles.left}>{formatDate(r.date)}</td>
              <td className={`${styles.left} ${styles.mono}`}>{shortCommit(r.commit)}</td>
              <td className={styles.left}>{r.runner}</td>
              <td>{r.reps}</td>
              <td>
                {r.okItems} of {r.items}
              </td>
              <td>
                {formatUsd(r.spendUsd)}
                {r.usdEstimated ? <EstTag /> : null}
              </td>
              <td className={styles.left}>{r.latest ? "used in tables" : <span className={styles.muted}>older or unfinished</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
