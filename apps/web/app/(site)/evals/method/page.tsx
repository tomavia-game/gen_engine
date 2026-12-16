import type { Metadata } from "next";
import Link from "next/link";
import { CATEGORY_LABELS } from "@gen/evals/record";
import { EstTag, JudgedTag, KindTag, kindLabel, modelHref, SubNav, suiteHref } from "../../../../components/evals/parts";
import styles from "../../../../components/evals/evals.module.css";
import { expectedSubjects, loadAgreement, loadEvals, loadRun } from "../../../../lib/evals/data";
import { methodFacts } from "../../../../lib/evals/facts";
import { betterWords, formatDate, shortCommit, UNIT_WORDS } from "../../../../lib/evals/format";
import { findingsText, judgingText, LIVE_CONTEXT_TEXT, methodIntro, PRICES_TEXT, rankingText } from "../../../../lib/evals/method-text";
import { coverage, unrankedRuns } from "../../../../lib/evals/rank";
import { scopeName } from "../../../../lib/evals/suite";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Method · Evals",
  description: "How the model evals are run: the suites, every measure, sample sizes, what was not run, judged scores and prices.",
};

export default function MethodPage() {
  const { index } = loadEvals();
  const cov = coverage(index, expectedSubjects());
  const facts = methodFacts(index, loadRun, loadAgreement());
  const label = new Map([...expectedSubjects(), ...index.runs.map((r) => r.subject)].map((s) => [s.id, s.label]));
  return (
    <div className="page">
      <header className={styles.head}>
        <p className={styles.crumbs}>
          <Link href="/evals">Evals</Link>
          <span aria-hidden="true">/</span>
          <span>Method</span>
        </p>
        <h1 className={styles.title}>Method</h1>
        <p className={styles.lede}>What is measured, how, when, and what the numbers cannot tell you. The suite sections below are written from the recorded results.</p>
      </header>

      <SubNav suites={index.suites} current="method" />

      <section className={styles.section} aria-labelledby="how">
        <h2 id="how">How a run works</h2>
        <div className={styles.prose}>
          {methodIntro(facts).map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="ranking">
        <h2 id="ranking">How models are ranked</h2>
        <div className={styles.prose}>
          {rankingText(facts).map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="judged">
        <h2 id="judged">
          Judged scores <JudgedTag />
        </h2>
        <div className={styles.prose}>
          {judgingText(facts).map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="prices">
        <h2 id="prices">
          Prices and <EstTag />
        </h2>
        <div className={styles.prose}>
          {PRICES_TEXT.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="findings">
        <h2 id="findings">What the ranked runs found</h2>
        <div className={styles.prose}>
          {findingsText(facts).map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="live">
        <h2 id="live">Beside the live site</h2>
        <div className={styles.prose}>
          {LIVE_CONTEXT_TEXT.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </section>

      {index.suites.length === 0 ? (
        <section className={styles.section}>
          <h2>Suites</h2>
          <p className={styles.empty}>No results have been recorded yet, so there is nothing to describe per suite.</p>
        </section>
      ) : null}

      {cov.map(({ suite, run, partial, missing }) => {
        const runs = index.runs.filter((r) => r.suite === suite.id);
        const unranked = unrankedRuns(index, suite);
        const latest = runs.filter((r) => r.latest);
        const dates = runs.map((r) => r.date).sort();
        const commits = [...new Set(runs.map((r) => shortCommit(r.commit)))];
        const hid = `suite-${suite.id}`;
        return (
          <section key={suite.id} className={styles.section} aria-labelledby={hid}>
            <h2 id={hid}>
              <Link href={suiteHref(suite.id)}>{suite.title}</Link>
            </h2>
            <div className={styles.prose}>
              <p>{suite.about}</p>
              <p>
                Measures {kindLabel(suite.subjectKind).toLowerCase()}s. {suite.items.length} items: {suite.items.map((i) => i.label).join("; ")}.
              </p>
              <p>
                {runs.length
                  ? `${runs.length} run${runs.length === 1 ? "" : "s"} from ${formatDate(dates[0]!)} to ${formatDate(dates[dates.length - 1]!)}, at commit${commits.length === 1 ? "" : "s"} ${commits.join(", ")}.`
                  : "Not run yet."}
              </p>
            </div>

            <h3>Measures</h3>
            <div className={styles.scroller} tabIndex={0} role="region" aria-label={`${suite.title}: measures`}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col" className={`${styles.rowHead} ${styles.left}`}>
                      Measure
                    </th>
                    <th scope="col" className={styles.left}>
                      What it counts
                    </th>
                    <th scope="col" className={styles.left}>
                      Unit
                    </th>
                    <th scope="col" className={styles.left}>
                      Direction
                    </th>
                    <th scope="col" className={styles.left}>
                      How
                    </th>
                    <th scope="col" className={styles.left}>
                      Leaderboard
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {suite.metrics.map((m) => (
                    <tr key={m.id}>
                      <th scope="row" className={styles.rowHead}>
                        {m.label}
                        <span className={`${styles.provider} ${styles.mono}`}>{m.id}</span>
                      </th>
                      <td className={`${styles.left} ${styles.wrap}`}>{m.about}</td>
                      <td className={styles.left}>{UNIT_WORDS[m.unit]}</td>
                      <td className={styles.left}>{betterWords(m.better)}</td>
                      <td className={styles.left} data-kind={m.kind}>
                        {m.kind === "measured" ? "measured in code" : <KindTag metric={m} />}
                        {m.scope ? <span className={styles.provider}>{scopeName(m.scope)}</span> : null}
                        {m.notRankedFor?.length ? <span className={styles.reason}>Not ranked for {m.notRankedFor.map((id) => label.get(id) ?? id).join(", ")}{m.notRankedWhy ? `: ${m.notRankedWhy}` : ""}</span> : null}
                      </td>
                      <td className={styles.left}>{m.category ? CATEGORY_LABELS[m.category] : <span className={styles.muted}>–</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h3>Sample sizes</h3>
            {latest.length ? (
              <div className={styles.scroller} tabIndex={0} role="region" aria-label={`${suite.title}: sample sizes`}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col" className={`${styles.rowHead} ${styles.left}`}>
                        Model
                      </th>
                      <th scope="col">Items</th>
                      <th scope="col">Repetitions</th>
                      <th scope="col">Results recorded</th>
                      <th scope="col">Results finished</th>
                    </tr>
                  </thead>
                  <tbody>
                    {latest.map((r) => (
                      <tr key={r.id}>
                        <th scope="row" className={styles.rowHead}>
                          <Link href={modelHref(r.subject.id)}>{r.subject.label}</Link>
                        </th>
                        <td>{loadRun(r).inputs.items.length}</td>
                        <td>{r.reps}</td>
                        <td>{r.items}</td>
                        <td>{r.okItems}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className={styles.empty}>No complete runs yet.</p>
            )}

            <h3>Not run</h3>
            {missing.length || partial.length ? (
              <ul className={styles.list}>
                {missing.length ? <li>No run yet: {missing.map((s) => s.label).join(", ")}.</li> : null}
                {partial.length ? <li>Only an unfinished run: {partial.map((id) => label.get(id) ?? id).join(", ")}.</li> : null}
              </ul>
            ) : (
              <p className={styles.sectionNote}>Every planned {kindLabel(suite.subjectKind).toLowerCase()} has a complete run ({run.length}).</p>
            )}

            <h3>Not ranked</h3>
            {unranked.length ? (
              <ul className={styles.list}>
                {unranked.map((u) => (
                  <li key={u.entry.id}>
                    <Link href={modelHref(u.entry.subject.id)}>{u.entry.subject.label}</Link>: {u.reasons.join("; ")}.
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.sectionNote}>{latest.length ? "Every complete run is ranked on at least one measure." : "No complete runs yet."}</p>
            )}

            {suite.limits.length ? (
              <>
                <h3>Limits</h3>
                <ul className={styles.list}>
                  {suite.limits.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              </>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
