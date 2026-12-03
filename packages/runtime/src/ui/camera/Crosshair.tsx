/**
 * F1 (docs/FLESHOUT.md): the crosshair of the chase and first-person cameras, with hit
 * feedback, and the "click to look around" line while the mouse is not captured.
 *
 * Drawn over the game by the player shell, never over menus. It runs its own animation
 * frame loop and writes styles directly, so the HUD's React tree does not re-render at 60
 * Hz for it. Takes no clicks (pointer-events: none).
 */
import { useEffect, useRef, type CSSProperties, type ReactElement } from "react";

export interface CrosshairStatus {
  /** Draw the crosshair (a look camera on foot, in play). */
  show: boolean;
  /** Show the "click to look around" line (keyboard and mouse, mouse not captured). */
  hint: boolean;
  /** Seconds since the player's last hit landed (Infinity for none), and whether it killed. */
  hitAge: number;
  kill: boolean;
}

/** How long the hit marker shows, seconds. */
export const HIT_SHOW = 0.22;

/** The marker's look for a hit `age` seconds ago: opacity and spread in px (pure, tested). */
export function hitMarker(age: number, kill: boolean): { opacity: number; spread: number } {
  if (!(age >= 0) || age >= HIT_SHOW * (kill ? 1.6 : 1)) return { opacity: 0, spread: 0 };
  const k = age / (HIT_SHOW * (kill ? 1.6 : 1));
  return { opacity: 1 - k * k, spread: (kill ? 9 : 6) + k * 5 };
}

const wrap: CSSProperties = { position: "absolute", inset: 0, pointerEvents: "none", zIndex: 2 };
const dot: CSSProperties = {
  position: "absolute", left: "50%", top: "50%", width: 4, height: 4, margin: "-2px 0 0 -2px", borderRadius: "50%",
  background: "#fff", boxShadow: "0 0 0 1.5px rgba(0,0,0,.55)",
};
const ring: CSSProperties = {
  position: "absolute", left: "50%", top: "50%", width: 18, height: 18, margin: "-9px 0 0 -9px", borderRadius: "50%",
  border: "1.5px solid rgba(255,255,255,.55)", boxShadow: "0 0 0 1px rgba(0,0,0,.25)",
};
const tick = (rot: number): CSSProperties => ({
  position: "absolute", left: "50%", top: "50%", width: 7, height: 2, margin: "-1px 0 0 -3.5px",
  background: "#fff", boxShadow: "0 0 0 1px rgba(0,0,0,.45)", transform: `rotate(${rot}deg) translateX(8px)`,
});
const hintStyle: CSSProperties = {
  position: "absolute", left: "50%", top: "calc(50% + 26px)", transform: "translateX(-50%)", whiteSpace: "nowrap",
  padding: "4px 10px", borderRadius: 6, background: "rgba(12,10,18,.7)", color: "#f4ecdf",
  font: "600 13px/1.3 system-ui, sans-serif", letterSpacing: ".01em",
};

export function Crosshair({ status }: { status: () => CrosshairStatus }): ReactElement {
  const root = useRef<HTMLDivElement>(null);
  const marks = useRef<(HTMLDivElement | null)[]>([]);
  const hint = useRef<HTMLDivElement>(null);
  const statusRef = useRef(status);
  statusRef.current = status;

  useEffect(() => {
    let raf = 0;
    let shown: boolean | null = null;
    let hinted: boolean | null = null;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const s = statusRef.current();
      if (s.show !== shown && root.current) root.current.style.display = s.show ? "block" : "none";
      shown = s.show;
      if (s.hint !== hinted && hint.current) hint.current.style.display = s.hint ? "block" : "none";
      hinted = s.hint;
      if (!s.show) return;
      const m = hitMarker(s.hitAge, s.kill);
      marks.current.forEach((el, i) => {
        if (!el) return;
        el.style.opacity = String(m.opacity);
        el.style.background = s.kill ? "#ff5a4a" : "#fff";
        el.style.transform = `rotate(${45 + i * 90}deg) translateX(${m.spread}px)`;
      });
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div ref={root} style={{ ...wrap, display: "none" }} data-gx-crosshair="" aria-hidden>
      <div style={ring} />
      <div style={dot} />
      {[0, 1, 2, 3].map((i) => (
        <div key={i} ref={(el) => { marks.current[i] = el; }} style={{ ...tick(45 + i * 90), opacity: 0 }} />
      ))}
      <div ref={hint} style={{ ...hintStyle, display: "none" }}>Click to look around. Esc frees the mouse.</div>
    </div>
  );
}
