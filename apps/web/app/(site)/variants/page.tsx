import type { Metadata } from "next";
import Link from "next/link";
import { contentNotice } from "../../../lib/mature";
import { listVariantSets } from "../../../lib/server/data";
import styles from "./variants.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Variants",
  description: "The same game in several versions, so you can play them and say which one you like.",
  robots: { index: false },
};

export default async function VariantsPage() {
  const { sets, error } = await listVariantSets();
  return (
    <div className="page">
      <header className={styles.head}>
        <p className="eyebrow left">Variants</p>
        <h1 className={styles.title}>Compare versions of a game</h1>
        <p className={styles.lede}>
          Each block is the same game published several times with one thing changed. Play them and answer with the set's name and the letters you like, for example{" "}
          <code className={styles.code}>{sets[0] ? `${sets[0].set}: ${sets[0].games.slice(0, 2).map((g) => g.variant!.key).join(" and ")}` : "hud-city: B and D"}</code>.
        </p>
      </header>

      {sets.length > 1 ? (
        <nav className={styles.index} aria-label="Sets on this page" data-testid="variant-index">
          <ul className={styles.indexList}>
            {sets.map((set) => (
              <li key={set.set}>
                <a href={`#set-${set.set}`} className={styles.indexLink}>
                  <span className={styles.tag}>{set.tag}</span>
                  <span className={styles.indexName}>{set.name}</span>
                  <span className={styles.indexCount}>
                    {set.games.length}
                    <span className="visually-hidden"> versions</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      {sets.length > 0 ? (
        sets.map((set) => (
          <section key={set.set} id={`set-${set.set}`} className={styles.set} aria-labelledby={`set-${set.set}-q`} data-testid="variant-set" data-set={set.set}>
            <div className={styles.setHead}>
              <p className={styles.setId}>
                <span className={styles.tag}>{set.tag}</span>
                <code className={styles.code}>{set.set}</code>
              </p>
              <h2 id={`set-${set.set}-q`} className={styles.question}>
                {set.question}
              </h2>
              <p className={styles.setName}>{set.name}</p>
            </div>
            <ol className={styles.cards}>
              {set.games.map((g) => (
                <li key={g.id} className={styles.card} data-testid="variant-card" data-key={g.variant!.key}>
                  <span className={styles.key} aria-hidden="true">
                    {g.variant!.key}
                  </span>
                  <div className={styles.body}>
                    <h3 className={styles.label}>
                      <Link href={`/g/${encodeURIComponent(g.id)}`} className={styles.link} data-testid="variant-play">
                        <span className="visually-hidden">{g.variant!.key}: </span>
                        {g.variant!.label}
                      </Link>
                    </h3>
                    {g.variant!.note ? <p className={styles.note}>{g.variant!.note}</p> : null}
                    <p className={styles.meta}>
                      {g.mature ? (
                        <span className={styles.mature} title={contentNotice(g)}>
                          Mature
                        </span>
                      ) : null}
                      <span>Version {g.version}</span>
                      <span aria-hidden="true" className={styles.play}>
                        Play →
                      </span>
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ))
      ) : (
        <div className={`parchment ruled ${styles.empty}`}>
          <h2>{error ? "The variants could not be loaded" : "No variants are published"}</h2>
          <p>{error ? "Try again in a little while." : "When a set of versions of one game is published, it appears here with its question."}</p>
          <Link href="/gallery" className="btn btn-seal">
            The gallery <span className="arrow" aria-hidden="true">→</span>
          </Link>
        </div>
      )}
    </div>
  );
}
