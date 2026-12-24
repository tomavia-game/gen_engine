import Link from "next/link";
import styles from "./failure.module.css";

export function Failure({
  refusal,
  missing = false,
  message,
  prompt,
  retrying,
  retryError,
  onRetry,
}: {
  refusal: boolean;
  missing?: boolean;
  message?: string;
  prompt: string;
  retrying: boolean;
  retryError?: string;
  onRetry?(): void;
}) {
  const changeHref = `/?prompt=${encodeURIComponent(prompt)}`;
  return (
    <section className={`parchment ruled ${styles.sheet}`} aria-labelledby="fail-h">
      <svg className={styles.blot} viewBox="0 0 120 120" aria-hidden="true">
        <path
          d="M60 14c10 0 12 10 20 12s18-4 22 6-6 16-2 24 14 12 8 22-18 4-24 10-4 20-18 20-12-14-20-18-22 2-26-8 8-16 6-24-14-14-6-24 18-2 24-8 6-12 16-12z"
          fill="currentColor"
          opacity="0.88"
        />
        <circle cx="104" cy="22" r="5" fill="currentColor" opacity="0.7" />
        <circle cx="16" cy="96" r="3.5" fill="currentColor" opacity="0.6" />
        <path d="M44 58c4-4 8-4 12 0M64 58c4-4 8-4 12 0M50 76c6-4 14-4 20 0" stroke="#f6ecd6" strokeWidth="3" fill="none" strokeLinecap="round" />
      </svg>
      <p className={styles.kicker}>{missing ? "Not found" : refusal ? "Not made" : "The build stopped"}</p>
      <h1 id="fail-h" className={styles.title}>
        {missing ? "We couldn’t find this game" : refusal ? "We can’t make this game" : "Your game was not finished"}
      </h1>
      <p className={styles.message}>
        {message ?? (refusal ? "We can’t make a game from this idea. Try a different one." : "Something went wrong while building your game.")}
      </p>
      {prompt ? (
        <p className={styles.prompt}>
          Your idea: <q>{prompt}</q>
        </p>
      ) : null}
      {retryError ? (
        <p role="alert" className={styles.retryError}>
          {retryError}
        </p>
      ) : null}
      <div className={styles.actions}>
        {missing ? (
          <Link href="/" className="btn btn-seal btn-lg">
            Make a game
          </Link>
        ) : refusal || !onRetry ? (
          <Link href={changeHref} className="btn btn-seal btn-lg">
            Change the idea <span className="arrow" aria-hidden="true">→</span>
          </Link>
        ) : (
          <button type="button" className="btn btn-seal btn-lg" onClick={onRetry} disabled={retrying}>
            {retrying ? <span className="spinner" aria-hidden="true" /> : null}
            Try again
          </button>
        )}
        {missing ? (
          <Link href="/gallery" className="btn btn-sepia btn-lg">
            Browse the gallery
          </Link>
        ) : refusal || !onRetry ? (
          <Link href="/" className="btn btn-sepia btn-lg">
            Write a new idea
          </Link>
        ) : (
          <Link href={changeHref} className="btn btn-sepia btn-lg">
            Change the idea
          </Link>
        )}
      </div>
    </section>
  );
}
