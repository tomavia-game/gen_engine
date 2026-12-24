import Link from "next/link";
import { CreateForm } from "../../components/create/CreateForm";
import { ResumeBanner } from "../../components/create/ResumeBanner";
import { GameCard } from "../../components/GameCard";
import { listPublished } from "../../lib/server/data";
import styles from "./home.module.css";

export const dynamic = "force-dynamic";

const STEPS = [
  { n: "I", title: "Describe it", text: "Write a sentence or two about who you play, where the game is set and what you do in it." },
  { n: "II", title: "Answer a few questions", text: "You choose things like the difficulty, the length and the camera, or let us choose. You can read the plan and change it before the game is made." },
  { n: "III", title: "Play it", text: "Making the game takes about six minutes. It is then listed in the gallery, and anyone with the link can play it." },
];

export default async function HomePage() {
  const { games } = await listPublished(3);
  const now = Date.now();
  return (
    <div className="page">
      <ResumeBanner />
      <header className={styles.hero}>
        <p className="eyebrow">Browser games from a description</p>
        <h1 className={styles.title}>
          Describe a game.
          <br />
          <em>Play it</em> in a few minutes.
        </h1>
        <p className={styles.lede}>
          Write one or two sentences about the game you want. We make it, check that it can be finished, and put it on a page where you can play it.
        </p>
      </header>

      <CreateForm />

      <section className={styles.steps} aria-label="How it works">
        {STEPS.map((s) => (
          <div key={s.n} className={styles.step}>
            <span className={styles.numeral} aria-hidden="true">
              {s.n}
            </span>
            <div>
              <h2 className={styles.stepTitle}>{s.title}</h2>
              <p className={styles.stepText}>{s.text}</p>
            </div>
          </div>
        ))}
      </section>

      {games.length > 0 ? (
        <section className={styles.recent} aria-labelledby="recent-h">
          <div className={styles.recentHead}>
            <h2 id="recent-h" className={styles.recentTitle}>
              Newest games
            </h2>
            <Link href="/gallery" className={styles.more}>
              See the gallery →
            </Link>
          </div>
          <div className={styles.recentGrid}>
            {games.map((g) => (
              <GameCard key={g.id} game={g} now={now} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
