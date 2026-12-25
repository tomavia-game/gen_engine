import Link from "next/link";
import { CreateForm } from "../../components/create/CreateForm";
import { ResumeBanner } from "../../components/create/ResumeBanner";
import { GameCard } from "../../components/GameCard";
import { listPublished } from "../../lib/server/data";
import styles from "./home.module.css";

export const dynamic = "force-dynamic";

const STEPS = [
  { n: "I", title: "Describe it", text: "A sentence or two: who you are, where you are, what you do." },
  { n: "II", title: "Shape the design", text: "Pick the feel, the camera and the length, read the plan, change what you like. Or let us surprise you." },
  { n: "III", title: "Play and share", text: "About six minutes later it's playable here and in the gallery. Send the link to anyone." },
];

export default async function HomePage() {
  const { games } = await listPublished(3);
  const now = Date.now();
  return (
    <div className="page">
      <ResumeBanner />
      <header className={styles.hero}>
        <p className="eyebrow">The game workshop</p>
        <h1 className={styles.title}>
          Tell it a story.
          <br />
          <em>Play it</em> in minutes.
        </h1>
        <p className={styles.lede}>
          Describe a game in a sentence or two. We write it, paint it, playtest it, and hand you the controller, right here in the browser.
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
              Fresh from the workshop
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
