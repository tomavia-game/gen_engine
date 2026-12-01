import { TARGET_MS, formatClock } from "../../lib/progress";
import styles from "./progress.module.css";

/**
 * A brass gauge. The outer ring is the clock (elapsed against the three-minute
 * target, one tick per five seconds); the inner ring is overall progress.
 */
export function Dial({ pct, elapsedMs, done }: { pct: number; elapsedMs: number; done: boolean }) {
  const size = 220;
  const c = size / 2;
  const rOuter = 98;
  const rInner = 78;
  const circ = 2 * Math.PI * rInner;
  const ticks = TARGET_MS / 5000;
  const lit = Math.min(ticks, Math.floor(elapsedMs / 5000));
  const over = elapsedMs > TARGET_MS;
  const shown = Math.round(pct);

  return (
    <div className={styles.dial} data-done={done || undefined}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true" className={styles.dialSvg}>
        <defs>
          <linearGradient id="dial-brass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f6e2b0" />
            <stop offset="0.6" stopColor="#d8b169" />
            <stop offset="1" stopColor="#977139" />
          </linearGradient>
        </defs>
        <circle cx={c} cy={c} r={rOuter + 8} fill="rgba(8,13,25,0.6)" stroke="rgba(216,177,105,0.25)" />
        {Array.from({ length: ticks }, (_, i) => {
          const major = i % 6 === 0;
          return (
            <line
              key={i}
              x1={c}
              y1={c - rOuter - 4}
              x2={c}
              y2={c - rOuter + (major ? 6 : 2)}
              stroke={i < lit ? (over ? "#d8593f" : "url(#dial-brass)") : "rgba(241,232,212,0.18)"}
              strokeWidth={major ? 2.2 : 1.4}
              strokeLinecap="round"
              transform={`rotate(${(i / ticks) * 360} ${c} ${c})`}
            />
          );
        })}
        <circle cx={c} cy={c} r={rInner} fill="none" stroke="rgba(241,232,212,0.08)" strokeWidth="10" />
        <circle
          className={styles.dialArc}
          cx={c}
          cy={c}
          r={rInner}
          fill="none"
          stroke="url(#dial-brass)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - Math.max(0.005, pct / 100))}
          transform={`rotate(-90 ${c} ${c})`}
        />
        <circle cx={c} cy={c} r={rInner - 14} fill="none" stroke="rgba(216,177,105,0.18)" />
      </svg>
      <div className={styles.dialCenter}>
        <span className={styles.dialPct}>
          {shown}
          <span className={styles.dialPctSign}>%</span>
        </span>
        <span className={styles.dialTime}>
          {formatClock(elapsedMs)} <span>of {formatClock(TARGET_MS)}</span>
        </span>
      </div>
      <span className="visually-hidden">
        {shown} percent done, {formatClock(elapsedMs)} elapsed of a three minute target
      </span>
    </div>
  );
}
