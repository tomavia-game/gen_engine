import { useEffect, useRef, type CSSProperties, type ReactElement } from "react";
import type { FeelCue } from "../../contracts";

export interface CrosshairStatus {
  show: boolean;
  hint: boolean;
  hitAge: number;
  kill: boolean;
  feel?: FeelCue | null;
  reload?: number;
}

export type CrosshairPart = "ring" | "dot" | "tick" | "meter" | "hint";
export type CrosshairBusy = "" | "swap" | "reload";

export interface CrosshairCue {
  open: number;
  gap: number;
  aim: number;
  sights: boolean;
  busy: CrosshairBusy;
  progress: number;
}

export const HIT_SHOW = 0.22;
export const CROSSHAIR = { pxPerDegree: 2.2, gapMin: -6, gapMax: 22, openMin: 0.5, openMax: 3, step: 3, restFloor: 0.25 } as const;

export function hitMarker(age: number, kill: boolean): { opacity: number; spread: number } {
  if (!(age >= 0) || age >= HIT_SHOW * (kill ? 1.6 : 1)) return { opacity: 0, spread: 0 };
  const k = age / (HIT_SHOW * (kill ? 1.6 : 1));
  return { opacity: 1 - k * k, spread: (kill ? 9 : 6) + k * 5 };
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export function crosshairCue(feel: FeelCue | null | undefined, reload: number | undefined): CrosshairCue {
  const loading = reload !== undefined && reload < 1;
  const busy: CrosshairBusy = feel && !feel.ready ? "swap" : loading ? "reload" : "";
  const progress = busy === "swap" ? clamp(feel!.swap, 0, 1) : busy === "reload" ? clamp(reload!, 0, 1) : 1;
  if (!feel) return { open: 1, gap: 0, aim: 0, sights: false, busy, progress };
  return {
    open: clamp(feel.spread / Math.max(CROSSHAIR.restFloor, feel.rest), CROSSHAIR.openMin, CROSSHAIR.openMax),
    gap: clamp((feel.spread - feel.rest) * CROSSHAIR.pxPerDegree, CROSSHAIR.gapMin, CROSSHAIR.gapMax),
    aim: clamp(feel.aim, 0, 1),
    sights: feel.sights,
    busy,
    progress,
  };
}

export function cueVars(c: CrosshairCue): Record<string, string> {
  const r = (v: number) => String(Math.round(v * 100) / 100);
  return {
    "--gx-open": r(c.open),
    "--gx-gap": `${r(c.gap)}px`,
    "--gx-gap-step": `${Math.round(c.gap / CROSSHAIR.step) * CROSSHAIR.step}px`,
    "--gx-aim": r(c.aim),
    "--gx-busy": r(c.progress),
    "--gx-busy-step": r(Math.floor(c.progress * 4) / 4),
  };
}

const part = (name: CrosshairPart) => ({ "data-part": name });

const wrap: CSSProperties = { position: "absolute", inset: 0, pointerEvents: "none", zIndex: 2 };
const dot: CSSProperties = {
  position: "absolute", left: "50%", top: "50%", width: 4, height: 4, margin: "-2px 0 0 -2px", borderRadius: "50%",
  background: "#fff", boxShadow: "0 0 0 1.5px rgba(0,0,0,.55)",
};
const ring: CSSProperties = {
  position: "absolute", left: "50%", top: "50%", width: 18, height: 18, margin: "-9px 0 0 -9px", borderRadius: "50%",
  border: "1.5px solid rgba(255,255,255,.55)", boxShadow: "0 0 0 1px rgba(0,0,0,.25)", transform: "scale(var(--gx-open,1))",
};
const tick = (rot: number): CSSProperties => ({
  position: "absolute", left: "50%", top: "50%", width: 7, height: 2, margin: "-1px 0 0 -3.5px",
  background: "#fff", boxShadow: "0 0 0 1px rgba(0,0,0,.45)", transform: `rotate(${rot}deg) translateX(8px)`,
});
const meter: CSSProperties = { position: "absolute", left: "50%", top: "50%", display: "none" };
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
    const set: Record<string, string> = {};
    const attrs: Record<string, string> = {};
    const attr = (el: HTMLElement, name: string, value: string) => {
      if (attrs[name] === value) return;
      attrs[name] = value;
      if (value) el.setAttribute(name, value);
      else el.removeAttribute(name);
    };
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const s = statusRef.current();
      const el = root.current;
      if (s.show !== shown && el) el.style.display = s.show ? "block" : "none";
      shown = s.show;
      if (s.hint !== hinted && hint.current) hint.current.style.display = s.hint ? "block" : "none";
      hinted = s.hint;
      if (!s.show || !el) return;
      const cue = crosshairCue(s.feel, s.reload);
      const vars = cueVars(cue);
      for (const k in vars) {
        if (set[k] === vars[k]) continue;
        set[k] = vars[k]!;
        el.style.setProperty(k, vars[k]!);
      }
      attr(el, "data-busy", cue.busy);
      attr(el, "data-sights", cue.sights && cue.aim > 0.5 ? "up" : "");
      attr(el, "data-open", cue.gap > 1 ? "wide" : "");
      const m = hitMarker(s.hitAge, s.kill);
      marks.current.forEach((mark, i) => {
        if (!mark) return;
        mark.style.opacity = String(m.opacity);
        mark.style.background = s.kill ? "#ff5a4a" : "#fff";
        mark.style.transform = `rotate(${45 + i * 90}deg) translateX(${m.spread}px)`;
      });
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div ref={root} style={{ ...wrap, display: "none" }} data-gx-crosshair="" aria-hidden>
      <div style={ring} {...part("ring")} />
      <div style={dot} {...part("dot")} />
      {[0, 1, 2, 3].map((i) => (
        <div key={i} ref={(el) => { marks.current[i] = el; }} style={{ ...tick(45 + i * 90), opacity: 0 }} {...part("tick")} />
      ))}
      <div style={meter} {...part("meter")} />
      <div ref={hint} style={{ ...hintStyle, display: "none" }} {...part("hint")}>Click to look around. Press Esc to free the mouse.</div>
    </div>
  );
}
