import Link from "next/link";
import { Emblem } from "./Emblem";
import styles from "./SiteHeader.module.css";
import { IS_MOCK } from "../lib/site";

export function SiteHeader() {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand} aria-label="gen_engine, home">
          <Emblem size={34} className={styles.emblem} />
          <span className={styles.wordmark}>
            gen<span className={styles.under}>_</span>
            <em>engine</em>
          </span>
          {IS_MOCK ? (
            <span className={styles.mock} title="Running against the mock API">
              mock
            </span>
          ) : null}
        </Link>
        <nav aria-label="Main" className={styles.nav}>
          <Link href="/gallery" className={styles.link}>
            Gallery
          </Link>
          <Link href="/evals" className={styles.link}>
            Evals
          </Link>
          <Link href="/#make" className={`btn btn-brass ${styles.cta}`}>
            New game
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.footInner}>
        <span>Every game is written, painted and playtested in the workshop, then played right here in your browser.</span>
        <span className={styles.footLinks}>
          <Link href="/gallery">Gallery</Link>
          <Link href="/evals">Model evals</Link>
          <Link href="/">Make a game</Link>
        </span>
      </div>
    </footer>
  );
}
