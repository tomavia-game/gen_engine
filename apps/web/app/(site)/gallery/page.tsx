import type { Metadata } from "next";
import Link from "next/link";
import { GameCard } from "../../../components/GameCard";
import { listPublished, listVariantSets } from "../../../lib/server/data";
import styles from "./gallery.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Gallery",
  description: "All the games made on this site. You can play them in your browser.",
};

const PAGE = 24;

export default async function GalleryPage({ searchParams }: { searchParams: Promise<{ before?: string }> }) {
  const raw = Number((await searchParams).before);
  const before = Number.isInteger(raw) && raw > 0 ? raw : undefined;
  const [{ games, next, error }, { sets }] = await Promise.all([listPublished(PAGE, before), listVariantSets()]);
  const now = Date.now();
  return (
    <div className="page">
      <header className={styles.head}>
        <p className="eyebrow left">Gallery</p>
        <h1 className={styles.title}>Games you can play now</h1>
        <p className={styles.lede}>These are the games people have made on this site, newest first. They run in your browser and you don't need an account.</p>
        {sets.length > 0 ? (
          <p className={styles.variants}>
            <Link href="/variants" data-testid="gallery-variants">
              Compare versions of the same game <span aria-hidden="true">→</span>
            </Link>
          </p>
        ) : null}
      </header>

      {games.length > 0 ? (
        <>
          <div className={styles.grid}>
            {games.map((g, i) => (
              <GameCard key={g.id} game={g} now={now} priority={i < 3} />
            ))}
          </div>
          {next || before ? (
            <nav className={styles.pages} aria-label="More games">
              {before ? (
                <Link href="/gallery" className="btn btn-brass" data-testid="gallery-newest">
                  Newest games
                </Link>
              ) : null}
              {next ? (
                <Link href={`/gallery?before=${next}`} className="btn btn-brass" data-testid="gallery-older">
                  Older games <span className="arrow" aria-hidden="true">→</span>
                </Link>
              ) : null}
            </nav>
          ) : null}
        </>
      ) : (
        <div className={`parchment ruled ${styles.empty}`}>
          <h2>{error ? "The gallery did not load" : before ? "No older games" : "There are no games yet"}</h2>
          <p>{error ? "We couldn't load the list of games. Try again in a few minutes." : before ? "You have reached the end of the list." : "When someone makes a game, it is listed here."}</p>
          <Link href="/" className="btn btn-seal">
            Make a game <span className="arrow" aria-hidden="true">→</span>
          </Link>
        </div>
      )}

      {sets.length > 0 ? (
        <section className={styles.sets} aria-labelledby="sets-h" data-testid="gallery-sets">
          <h2 id="sets-h" className={styles.setsTitle}>
            Versions to compare
          </h2>
          <p className={styles.setsLede}>Each row is one game that we published in several versions, with one thing changed between them. These versions are not in the list above.</p>
          <ul className={styles.setList}>
            {sets.map((set) => (
              <li key={set.set} className={styles.setRow} data-testid="gallery-set" data-set={set.set}>
                <span className={styles.setTag}>{set.tag}</span>
                <div className={styles.setBody}>
                  <h3 className={styles.setName}>
                    <Link href={`/variants#set-${set.set}`} className={styles.setLink}>
                      {set.name}
                    </Link>
                  </h3>
                  <p className={styles.setQuestion}>{set.question}</p>
                </div>
                <span className={styles.setCount}>
                  {set.games.length === 1 ? "1 version" : `${set.games.length} versions`} <span aria-hidden="true">→</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
