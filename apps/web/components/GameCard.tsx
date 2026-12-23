import Link from "next/link";
import type { GameRecord } from "@gen/spec";
import { contentNotice } from "../lib/mature";
import { modelTag, SAVANT_COPY } from "../lib/models";
import { difficultyLabel, timeAgo, viewLabel } from "../lib/site";
import styles from "./GameCard.module.css";

export function GameCard({ game, now, priority = false }: { game: GameRecord; now?: number; priority?: boolean }) {
  const writer = modelTag(game.model);
  const level = difficultyLabel(game.difficulty);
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
        {game.variant ? (
          <span className={styles.variant} title={`One version of "${game.variant.name}"`} data-testid="card-variant-tag">
            Variant · {game.variant.tag} {game.variant.key}
          </span>
        ) : null}
        {writer ? (
          <span className={styles.writer} title={writer} data-testid="card-model-tag">
            <span className="visually-hidden">Written with </span>
            {SAVANT_COPY.short}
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
          <span className={styles.when}>
            <time dateTime={new Date(game.createdAt).toISOString()}>{timeAgo(game.createdAt, now)}</time>
            {level ? (
              <span className={styles.level} title="The difficulty it was made and playtested for" data-testid="difficulty-tag">
                {level}
              </span>
            ) : null}
          </span>
          <span aria-hidden="true" className={styles.play}>
            Play →
          </span>
        </p>
      </div>
    </article>
  );
}
