import Link from "next/link";
import type { GameRecord } from "@gen/spec";
import { contentNotice } from "../lib/mature";
import { timeAgo, viewLabel } from "../lib/site";
import styles from "./GameCard.module.css";

export function GameCard({ game, now, priority = false }: { game: GameRecord; now?: number; priority?: boolean }) {
  return (
    <article className={styles.card}>
      <div className={styles.frame}>
        {/* eslint-disable-next-line @next/next/no-img-element -- CDN thumbnails of any type, sized by CSS */}
        <img src={game.thumbUrl} alt="" className={styles.thumb} loading={priority ? "eager" : "lazy"} decoding="async" />
        <span className={styles.badge}>{viewLabel(game.view, game.open)}</span>
        {game.mature ? (
          <span className={styles.mature} title={contentNotice(game)}>
            Mature
          </span>
        ) : null}
      </div>
      <div className={styles.body}>
        <h3 className={styles.title}>
          <Link href={`/g/${encodeURIComponent(game.id)}`} className={styles.link}>
            {game.title}
          </Link>
        </h3>
        <p className={styles.tagline}>{game.tagline}</p>
        <p className={styles.meta}>
          <time dateTime={new Date(game.createdAt).toISOString()}>{timeAgo(game.createdAt, now)}</time>
          <span aria-hidden="true" className={styles.play}>
            Play →
          </span>
        </p>
      </div>
    </article>
  );
}
