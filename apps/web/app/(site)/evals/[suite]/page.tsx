import type { Metadata } from "next";
import Link from "next/link";
import { RangeBars, Scatter } from "../../../../components/evals/Charts";
import { modelHref, RunTable, SubNav } from "../../../../components/evals/parts";
import { FlagTableView, ResultsTable, SampleCard, TallyTableView } from "../../../../components/evals/Tables";
import styles from "../../../../components/evals/evals.module.css";
import { ALL_SUITE_IDS, loadEvals, loadRun, suiteInfo } from "../../../../lib/evals/data";
import { bestPerColumn, latestRuns, reportedMetrics, unrankedRuns } from "../../../../lib/evals/rank";
import { FLAG_LABELS, TALLY_LABELS } from "../../../../lib/evals/labels";
import { blockEntries, chartPicks, commonItemLabels, coverageSentence, flagTables, hasItemScopes, hasScopes, humanize, itemCoverage, itemOrder, judgeLines, sampleGroups, scopeBlocks, singleSampleNote, scopeHeading, scopeItemCount, scopeName, shownRep, tallyTables } from "../../../../lib/evals/suite";
import { COMMON_SCOPE } from "@gen/evals/common";

type Props = { params: Promise<{ suite: string }> };

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return ALL_SUITE_IDS.map((suite) => ({ suite }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { suite } = await params;
  const info = suiteInfo(suite);
  return { title: `${info?.title ?? humanize(suite)} · Evals`, description: info?.about || undefined };
}

export default async function SuitePage({ params }: Props) {
  const { suite: id } = await params;
  const { index } = loadEvals();
  const suite = suiteInfo(id);
  const title = suite?.title ?? humanize(id);
  const latest = latestRuns(index, id).sort((a, b) => a.subject.label.localeCompare(b.subject.label));
  const allRuns = index.runs.filter((r) => r.suite === id);
  const runs = latest.map(loadRun);
  const metrics = suite ? reportedMetrics(suite, latest) : [];
  const best = bestPerColumn(metrics, latest);
  const unranked = new Map(suite ? unrankedRuns(index, suite).map((u) => [u.entry.subject.id, u.reasons] as const) : []);
  // Said where the items are listed: which of them the ranked runs really cover (from the runs).
  const rankedRuns = runs.filter((r) => !unranked.has(r.subject.id));
  const covers = suite ? coverageSentence(itemCoverage(suite.items, rankedRuns, allRuns.filter((e) => !rankedRuns.some((r) => r.id === e.id)).map(loadRun))) : null;
  const picks = chartPicks(metrics);
  const flags = flagTables(runs);
  const tallies = tallyTables(runs);
  const items = itemOrder(suite, runs);
  const itemLabel = (i: string) => items.find((x) => x.id === i)?.label ?? i;
  const subjects = latest.map((e) => ({ id: e.subject.id, label: e.subject.label }));
  // The same note often applies to several runs ("no list price"): say it once, with who it is about.
  const noteMap = new Map<string, string[]>();
  for (const r of runs) for (const t of new Set([...r.limits.filter((l) => !suite?.limits.includes(l)), ...r.notes])) (noteMap.get(t) ?? noteMap.set(t, []).get(t)!).push(r.subject.label);
  const notes = [...noteMap.entries()];
  const notesFor = new Set(runs.filter((r) => r.notes.length || r.limits.some((l) => !suite?.limits.includes(l))).map((r) => r.subject.id));
  // A suite whose columns carry a scope (sheets, edits) shows one table per scope, each with only the
  // models that report it, so no column or ranking mixes different sets of items.
  const scoped = hasScopes(metrics);
  const blocks = scopeBlocks(metrics);
  const allMetrics = suite?.metrics ?? metrics;
  // Samples follow the same blocks: an item goes under the scope whose columns it reports. The common block of whole
  // games is computed by the index across line-ups, not a set of items, so it has no samples of its own.
  const itemGroups = sampleGroups(metrics, items, runs);
  const itemScoped = hasItemScopes(metrics);
  // The games behind the common block, named in its heading.
  const runById = new Map(runs.map((r) => [r.id, r]));
  const commonLabels = commonItemLabels(latest, (e) => runById.get(e.id)?.items ?? [], items);
  const scatterPoints = picks.scatter
    ? latest.flatMap((e) => {
        const sx = e.summary[picks.scatter!.x.id], sy = e.summary[picks.scatter!.y.id];
        return sx && sy ? [{ id: e.subject.id, label: e.subject.label, x: sx.mean, y: sy.mean, nx: sx.n, ny: sy.n }] : [];
      })
    : [];
  const secondRows = picks.seconds
    ? latest.flatMap((e) => {
        const s = e.summary[picks.seconds!.id];
        return s ? [{ id: e.subject.id, label: e.subject.label, ...s }] : [];
      })
    : [];

  return (
    <div className="page">
      <header className={styles.head}>
        <p className={styles.crumbs}>
          <Link href="/evals">Evals</Link>
          <span aria-hidden="true">/</span>
          <span>Suite</span>
        </p>
        <h1 className={styles.title}>{title}</h1>
        {suite?.about ? <p className={styles.lede}>{suite.about}</p> : null}
        {suite?.items.length ? (
          <p className={styles.lede}>
            <strong>{suite.items.length} items:</strong> {suite.items.map((i) => i.label).join("; ")}.
            {covers ? <> {covers}</> : null}
          </p>
        ) : null}
      </header>

      <SubNav suites={index.suites} current={id} />

      {latest.length === 0 ? (
        <div className={styles.emptyPanel}>
          <p>No runs yet. This page fills in once a run of this suite is committed.</p>
        </div>
      ) : (
        <>
          <section className={styles.section} aria-labelledby="results">
            <h2 id="results">Results</h2>
            <p className={styles.sectionNote}>
              The newest complete run of each model. Each number is the mean per item over every repetition; <em>n</em> is how many values stand behind it, and the line under it is the lowest
              to the highest repetition mean. The best value in each column is highlighted only among runs the <Link href="/evals/method#ranking">ranking rule</Link> ranks: three repetitions, on the
              newest code and art library; overlapping spreads are a tie. Scroll the table sideways on a small screen.
            </p>
            {itemScoped ? (
              <p className={styles.sectionNote}>
                This suite measures different sets of items, and not every model ran every set, so each set has its own table and its own ranking: a number in one table is never compared with a
                model that did not run the same items.
              </p>
            ) : null}
            {blocks.some((b) => b.scope === COMMON_SCOPE) ? (
              <p className={styles.sectionNote}>
                Columns that count shipped games only stand on different games when line-ups shipped different prompts, so they are repeated in a table of their own over the games every compared
                line-up shipped, named in its heading. That table is the one these columns are ranked on.
              </p>
            ) : null}
            {blocks.map((b) => {
              const rows = blockEntries(latest, b);
              if (!rows.length) return null;
              const head = b.scope ? scopeHeading(b.scope, scopeItemCount(rows, b.metrics), b.scope === COMMON_SCOPE ? commonLabels : undefined) : scoped ? "Every item" : undefined;
              const hid = `results-${b.scope ?? "all"}`;
              return (
                <div key={b.scope ?? "all"} data-scope-block={b.scope ?? ""}>
                  {head ? (
                    <h3 id={hid} className={styles.scopeHead}>
                      {head}
                    </h3>
                  ) : null}
                  {b.scope && singleSampleNote(scopeItemCount(rows, b.metrics), id === "games" ? "game" : "item") ? (
                    <p className={styles.sectionNote}>
                      <strong>{singleSampleNote(scopeItemCount(rows, b.metrics), id === "games" ? "game" : "item")}</strong> The spread under each number is across the repetitions of that one {id === "games" ? "game" : "item"}: it
                      says how much one prompt varies, not how a model does.
                    </p>
                  ) : null}
                  <ResultsTable
                    entries={rows}
                    metrics={b.metrics}
                    best={best}
                    unranked={unranked}
                    suiteMetrics={allMetrics}
                    notesFor={notesFor}
                    block={b.scope}
                    caption={`${title}: results per model${b.scope ? `, ${scopeName(b.scope).toLowerCase()}` : ""}`}
                  />
                  {judgeLines(b.metrics).length ? (
                    <p className={styles.sectionNote} data-judged-by="">
                      <strong>Not measured in code alone.</strong> {judgeLines(b.metrics).join(" ")}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </section>

          {scatterPoints.length > 1 || secondRows.length > 1 ? (
            <section className={styles.section} aria-labelledby="charts">
              <h2 id="charts">Charts</h2>
              <div className={styles.charts}>
                {scatterPoints.length > 1 && picks.scatter ? (
                  <Scatter points={scatterPoints} xMetric={picks.scatter.x} yMetric={picks.scatter.y} title={`${picks.scatter.y.label} against ${picks.scatter.x.label.toLowerCase()}`} />
                ) : null}
                {secondRows.length > 1 && picks.seconds ? <RangeBars rows={secondRows} metric={picks.seconds} title={`${picks.seconds.label} per item`} /> : null}
              </div>
            </section>
          ) : null}

          {flags.length || tallies.length ? (
            <section className={styles.section} aria-labelledby="counts">
              <h2 id="counts">Outcomes and counts</h2>
              {flags.map((t) => (
                <div key={`f-${t.name}`} className={styles.section} style={{ marginTop: 0 }}>
                  <h3>{FLAG_LABELS[t.name]!.label}, per item and repetition</h3>
                  <p className={styles.muted}>{FLAG_LABELS[t.name]!.about}</p>
                  <FlagTableView table={t} subjects={subjects} itemLabel={itemLabel} />
                </div>
              ))}
              {tallies.map((t) => (
                <div key={`t-${t.name}`} className={styles.section} style={{ marginTop: 0 }}>
                  <h3>{TALLY_LABELS[t.name]!.label}, summed over every item and repetition</h3>
                  <p className={styles.muted}>{TALLY_LABELS[t.name]!.about}</p>
                  <TallyTableView table={t} subjects={subjects} />
                </div>
              ))}
            </section>
          ) : null}

          <section className={styles.section} aria-labelledby="samples">
            <h2 id="samples">Sample outputs</h2>
            <p className={styles.sectionNote}>One repetition of each item per model, with that repetition&apos;s own numbers. Judged scores list every judge&apos;s score, the mean, the number of judges and the spread.</p>
            {itemGroups.map((g) => (
              <div key={g.scope ?? "all"} data-sample-scope={g.scope ?? ""}>
                {g.heading ? <h3 className={styles.scopeHead}>{g.scope ? scopeName(g.scope) : "Other items"}</h3> : null}
                {g.items.map((it) => (
                  <div key={it.id} className={styles.itemBlock}>
                    {g.heading ? (
                      <h4>
                        {it.label}
                        <span className={styles.itemId}>{it.id}</span>
                      </h4>
                    ) : (
                      <h3>
                        {it.label}
                        <span className={styles.itemId}>{it.id}</span>
                      </h3>
                    )}
                    <div className={styles.samples}>
                      {runs.map((r) => {
                        const shown = shownRep(r, it.id);
                        return shown ? <SampleCard key={r.id} run={r} item={shown} metrics={suite?.metrics ?? []} heading={r.subject.label} headingHref={modelHref(r.subject.id)} /> : null;
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </section>
        </>
      )}

      <section className={styles.section} aria-labelledby="limits">
        <h2 id="limits">Limits and runs</h2>
        {suite?.limits.length ? (
          <>
            <h3>What this suite cannot show</h3>
            <ul className={styles.list}>
              {suite.limits.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </>
        ) : null}
        {notes.length ? (
          <>
            <h3 id="run-notes">Notes on the runs</h3>
            <ul className={styles.list}>
              {notes.map(([text, who]) => (
                <li key={text}>
                  <strong>{who.length === runs.length && runs.length > 1 ? "Every run" : who.join(", ")}:</strong> {text}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {allRuns.length ? <RunTable runs={allRuns} /> : <p className={styles.empty}>No runs yet.</p>}
      </section>
    </div>
  );
}
