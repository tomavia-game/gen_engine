import type { Metadata } from "next";
import Link from "next/link";
import type { IndexEntry, SuiteInfo } from "@gen/evals/record";
import { EstTag, KindTag, kindLabel, modelHref, providerLabel, RunTable, SubNav, suiteHref } from "../../../../../components/evals/parts";
import { SampleCard } from "../../../../../components/evals/Tables";
import styles from "../../../../../components/evals/evals.module.css";
import { allSubjects, loadEvals, loadRun } from "../../../../../lib/evals/data";
import { betterWords, formatValue, placeText, spreadText } from "../../../../../lib/evals/format";
import { isEstimated, latestRuns, lineupsWith, rankOf, reportedMetrics } from "../../../../../lib/evals/rank";
import { coverageText, itemOrder, resultsBehind, scopeName, shownRep } from "../../../../../lib/evals/suite";

type Props = { params: Promise<{ id: string }> };

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return allSubjects().map((s) => ({ id: s.id }));
}

const subjectOf = (id: string) => allSubjects().find((s) => s.id === decodeURIComponent(id));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const s = subjectOf(id);
  return { title: `${s?.label ?? id} · Evals`, description: s ? `Eval results for ${s.label}: every suite it was measured in, with its rank among the others.` : undefined };
}

export default async function ModelPage({ params }: Props) {
  const { id: raw } = await params;
  const subject = subjectOf(raw)!;
  const { index } = loadEvals();
  const mine = index.runs.filter((r) => r.subject.id === subject.id);
  const suiteOrder = index.suites.map((s) => s.id as string);
  // In the suites' own order, the same as the overview and the sub-navigation.
  const latestMine = mine.filter((r) => r.latest).sort((a, b) => suiteOrder.indexOf(a.suite) - suiteOrder.indexOf(b.suite));
  const suiteById = new Map<string, SuiteInfo>(index.suites.map((s) => [s.id, s]));
  const lineups = lineupsWith(subject, allSubjects());
  const lineupRuns = latestRuns(index).filter((r) => lineups.some((l) => l.id === r.subject.id));
  const members = subject.kind === "lineup" ? allSubjects().filter((s) => s.kind === "text" && lineupsWith(s, [subject]).length) : [];
  const applicable = index.suites.filter((s) => s.subjectKind === subject.kind);
  const notRun = applicable.filter((s) => !latestMine.some((r) => r.suite === s.id));

  return (
    <div className="page">
      <header className={styles.head}>
        <p className={styles.crumbs}>
          <Link href="/evals">Evals</Link>
          <span aria-hidden="true">/</span>
          <span>Models</span>
        </p>
        <h1 className={styles.title}>{subject.label}</h1>
        <p className={styles.lede}>
          {kindLabel(subject.kind)} from {providerLabel(subject.provider)}.{" "}
          {Object.entries(subject.models).map(([role, model], i) => (
            <span key={role}>
              {i ? ", " : ""}
              {subject.kind === "lineup" ? `${role}: ` : "Model id: "}
              <span className={styles.mono}>{model}</span>
            </span>
          ))}
          .
        </p>
        {members.length ? (
          <p className={styles.lede}>
            Its models:{" "}
            {members.map((m, i) => (
              <span key={m.id}>
                {i ? ", " : ""}
                <Link href={modelHref(m.id)}>{m.label}</Link>
              </span>
            ))}
            .
          </p>
        ) : null}
        {notRun.length ? <p className={styles.lede}>Not run yet in: {notRun.map((s) => s.title).join(", ")}.</p> : null}
        <p className={styles.lede}>
          A place such as “=2nd of 7” counts only runs the <Link href="/evals/method#ranking">ranking rule</Link> ranks (three repetitions, on the newest code and art library); “=” means its spread
          across repetitions overlaps a neighbour&apos;s, so the two are a tie. Otherwise the reason it is not ranked is given.
        </p>
      </header>

      <SubNav suites={index.suites} />

      {latestMine.length === 0 ? (
        <div className={styles.emptyPanel}>
          <p>{mine.length ? "Only unfinished runs so far; nothing is ranked until a run completes." : "No runs yet for this model."}</p>
        </div>
      ) : null}

      {latestMine.map((entry) => {
        const suite = suiteById.get(entry.suite);
        return suite ? <SuiteResults key={entry.id} suite={suite} entry={entry} peers={latestRuns(index, entry.suite)} showSamples /> : null;
      })}

      {lineupRuns.length ? (
        <section className={styles.section} aria-labelledby="lineups">
          <h2 id="lineups">Whole games, as part of a line-up</h2>
          <p className={styles.sectionNote}>
            Whole games are written by three models together, so these numbers belong to the line-up, not to {subject.label} alone. Ranks are among line-ups.
          </p>
          {lineupRuns.map((entry) => {
            const suite = suiteById.get(entry.suite);
            return suite ? <SuiteResults key={entry.id} suite={suite} entry={entry} peers={latestRuns(index, entry.suite)} asLineup /> : null;
          })}
        </section>
      ) : null}

      {mine.length ? (
        <section className={styles.section} aria-labelledby="runs">
          <h2 id="runs">Runs</h2>
          <RunTable runs={mine} showSubject={false} showSuite suiteTitle={(s) => suiteById.get(s)?.title ?? s} />
        </section>
      ) : null}
    </div>
  );
}

/** One suite's headline numbers for one run, each with its place among the suite's other latest runs. */
function SuiteResults({ suite, entry, peers, showSamples, asLineup }: { suite: SuiteInfo; entry: IndexEntry; peers: IndexEntry[]; showSamples?: boolean; asLineup?: boolean }) {
  const metrics = reportedMetrics(suite, [entry]);
  const run = loadRun(entry);
  const items = itemOrder(suite, [run]);
  const hid = `s-${suite.id}-${entry.subject.id}`.replace(/[^a-z0-9-]/gi, "_");
  return (
    <section className={styles.section} aria-labelledby={hid}>
      <h2 id={hid}>
        <Link href={suiteHref(suite.id)}>{suite.title}</Link>
        {asLineup ? (
          <>
            {", as part of the line-up "}
            <Link href={modelHref(entry.subject.id)}>{entry.subject.label}</Link>
          </>
        ) : null}
      </h2>
      <div className={styles.headline}>
        {metrics.map((m) => {
          const s = entry.summary[m.id]!;
          const r = rankOf(peers, m, entry.subject.id);
          return (
            <div key={m.id} className={styles.stat}>
              <span className={styles.statLabel} data-kind={m.kind}>
                {m.scope ? `${scopeName(m.scope)}: ` : ""}
                {m.label}
                <KindTag metric={m} />
              </span>
              <span className={styles.statValue}>
                {formatValue(s.mean, m.unit)}
                {isEstimated(m, entry) ? <EstTag /> : null}
              </span>
              <span className={styles.n} style={{ display: "inline" }}>
                n = {s.n} · {betterWords(m.better)}
              </span>
              {coverageText(s, resultsBehind(entry, m, suite.metrics)) ? <span className={styles.cover}>{coverageText(s, resultsBehind(entry, m, suite.metrics))}</span> : null}
              {spreadText(s, m.unit) ? <span className={styles.spread}>{spreadText(s, m.unit)}</span> : null}
              {r && !("reason" in r && m.better === "none") ? <span className={"reason" in r ? styles.reason : styles.statRank}>{placeText(r)}</span> : null}
            </div>
          );
        })}
      </div>
      {showSamples ? (
        <div className={styles.samples}>
          {items.map((it) => {
            const shown = shownRep(run, it.id);
            return shown ? <SampleCard key={it.id} run={run} item={shown} metrics={suite.metrics} heading={it.label} /> : null;
          })}
        </div>
      ) : null}
    </section>
  );
}
