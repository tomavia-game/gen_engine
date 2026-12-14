import type { Metadata } from "next";
import Link from "next/link";
import { GameCard } from "../../../components/GameCard";
import { listPublished } from "../../../lib/server/data";
import styles from "./gallery.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Gallery",
  description: "Every game made in the workshop. Each one plays in your browser.",
};

export default async function GalleryPage() {
  const { games, error } = await listPublished(48);
  const now = Date.now();
  return (
    <div className="page">
      <header className={styles.head}>
        <p className="eyebrow left">The gallery</p>
        <h1 className={styles.title}>Freshly bound, ready to play</h1>
        <p className={styles.lede}>Every game made here lands on these shelves when it is finished. Pick one and play it in your browser. You don't need an account.</p>
      </header>

      {games.length > 0 ? (
        <div className={styles.grid}>
          {games.map((g, i) => (
            <GameCard key={g.id} game={g} now={now} priority={i < 3} />
          ))}
        </div>
      ) : (
        <div className={`parchment ruled ${styles.empty}`}>
          <h2>{error ? "The gallery is closed for a moment" : "The shelves are bare"}</h2>
          <p>{error ? "We couldn't load the gallery just now. Try again in a little while." : "No games here yet. Make one and it will be the first."}</p>
          <Link href="/" className="btn btn-seal">
            Make a game <span className="arrow" aria-hidden="true">→</span>
          </Link>
        </div>
      )}
    </div>
  );
}
