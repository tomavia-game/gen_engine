import type { Metadata } from "next";
import Link from "next/link";
import { Leaderboard } from "../../../components/evals/Leaderboard";
import { EstTag, JudgedTag, SubNav, suiteHref } from "../../../components/evals/parts";
import styles from "../../../components/evals/evals.module.css";
import { loadEvals } from "../../../lib/evals/data";
import { formatDate, formatUsd } from "../../../lib/evals/format";
import { leaderboards, overview } from "../../../lib/evals/rank";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Model evals",
  description: "How text and image models do on the jobs this engine gives them: cost, speed, validity, bugs, visual complexity and judged quality.",
};

export default function EvalsPage() {
  const { index, present } = loadEvals();
  const o = overview(index);
  const boards = leaderboards(index);
  return (
    <div className="page">
      <header className={styles.head}>
        <p className="eyebrow left">Model evals</p>
        <h1 className={styles.title}>How the models do on this engine&apos;s jobs</h1>
        <p className={styles.lede}>
          We give text and image models the same fixed jobs the engine gives them when it makes a game. They draw art, pick art from the library, combine gameplay elements and write whole games. We
          measure in code what they produce, what it costs and how long it takes. A few columns are scored by blind judges and are marked <JudgedTag />.
        </p>
        {o.runs > 0 ? (
          <p className={styles.lede}>
            <strong>{o.runs}</strong> runs of <strong>{o.subjects}</strong> models and line-ups, newest on <strong>{formatDate(o.newestDate!)}</strong>, for <strong>{formatUsd(o.totalSpendUsd)}</strong> in
            model spend{o.anyEstimated ? " (some of it estimated)" : ""}. Each leaderboard ranks the newest complete run of each model by the mean per item, but only runs with at
            least three repetitions on the newest code and art library; the bracket on each bar and the line under each model are the lowest to the highest repetition mean, and models whose
            spreads overlap share a rank (“=”). Other runs are listed under “Not ranked” with the reason. <em>n</em> is how many values stand behind each number. The amounts marked <EstTag /> are
            estimates. More about how this is done is on the <Link href="/evals/method#ranking">method page</Link>.
          </p>
        ) : (
          <p className={styles.lede}>
            {present ? "The results file has no runs yet." : "No results have been recorded yet."} The leaderboards below fill in once the first runs are committed. The{" "}
            <Link href="/evals/method">method page</Link> explains how they are made.
          </p>
        )}
      </header>

      <SubNav suites={index.suites} current="overview" />

      {boards.map((b) => (
        <Leaderboard key={b.category} board={b} />
      ))}

      {index.suites.length ? (
        <section className={styles.section} aria-labelledby="suites">
          <h2 id="suites">Suites</h2>
          <ul className={styles.list}>
            {index.suites.map((s) => (
              <li key={s.id}>
                <Link href={suiteHref(s.id)}>
                  <strong>{s.title}</strong>
                </Link>
                : {s.about}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
