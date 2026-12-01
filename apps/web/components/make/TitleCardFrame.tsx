"use client";

import { useState } from "react";
import styles from "./progress.module.css";

/**
 * A gilt frame. Before the title card exists it shows a pencil sketch being
 * drawn; when the card arrives it "develops" in, from sepia haze to colour.
 */
export function TitleCardFrame({ url, title, painting }: { url?: string; title?: string; painting: boolean }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <figure className={styles.frame}>
      <div className={styles.canvas}>
        <div className={styles.sketch} data-hidden={loaded || undefined} aria-hidden="true">
          <svg viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice">
            <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
              <circle className={styles.stroke1} cx="190" cy="110" r="38" strokeWidth="1.6" />
              <path className={styles.stroke2} d="M0 220 C60 190 110 170 170 196 S270 236 330 200 S450 150 520 182 S600 214 640 200" strokeWidth="1.8" />
              <path className={styles.stroke3} d="M0 262 C80 240 150 230 220 252 S360 284 430 256 S560 226 640 246" strokeWidth="1.5" />
              <path className={styles.stroke4} d="M430 214 L444 128 L462 128 L476 214 M438 128 L453 104 L468 128" strokeWidth="1.5" />
              <path className={styles.stroke5} d="M0 306 C90 292 200 300 300 312 S500 318 640 300" strokeWidth="1.2" />
              <path className={styles.stroke6} d="M60 70 C100 64 140 66 170 72 M380 90 C430 82 480 84 520 92" strokeWidth="1" />
            </g>
          </svg>
          <p className={styles.sketchCaption}>{painting ? "Painting the title card…" : "Sketching while the story is written…"}</p>
        </div>
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- generated art from the CDN, any format
          <img
            src={url}
            alt={title ? `Title card for ${title}` : "Title card"}
            className={styles.card}
            data-loaded={loaded || undefined}
            onLoad={() => setLoaded(true)}
          />
        ) : null}
      </div>
    </figure>
  );
}
