/**
 * #30: the last few enemies of a wave, or of a room the player is shut in until they are beaten,
 * get a marker, so the player never hunts the screen for the one that is left: a small pin over each when it is on screen, an arrow at the edge
 * pointing at it when it is not. Drawn like the objective waypoint (Waypoint.tsx): its own
 * animation frame loop, projecting through `ctx.project`, writing styles directly.
 */
import { useEffect, useRef, type ReactElement } from "react";
import type { EntityView, SimState } from "@gen/spec";
import { useHud } from "../context";
import { placeWaypoint } from "../waypoint";

/** Wave enemies left at or below this many each get a marker. */
export const WAVE_MARK = 3;

/**
 * The foes to mark now: the living ones of a wave when WAVE_MARK or fewer remain, or of a room the
 * player is shut in until its foes are beaten (SimState.sealFoes), else none.
 */
export function waveStragglers(s: Pick<SimState, "wave" | "entities" | "mode" | "sealFoes">): EntityView[] {
  if (s.mode !== "playing") return [];
  const w = s.wave;
  const pick = (list: readonly number[]) => {
    const ids = new Set(list);
    return s.entities.filter((e) => ids.has(e.id) && e.hp > 0).slice(0, WAVE_MARK);
  };
  if (w?.ids?.length && w.remaining > 0 && w.remaining <= WAVE_MARK) return pick(w.ids);
  if (s.sealFoes?.length && s.sealFoes.length <= WAVE_MARK) return pick(s.sealFoes);
  return [];
}

export function WaveMarkers(): ReactElement | null {
  const { project, store, view } = useHud();
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const arrows = useRef<(SVGSVGElement | null)[]>([]);

  useEffect(() => {
    const host = refs.current[0]?.parentElement;
    if (!project || !host) return;
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const s = store.getState();
      const list = waveStragglers(s);
      const box = host.getBoundingClientRect();
      const em = 16;
      const pe = s.entities.find((e) => e.id === s.player.entity);
      const o = pe ? project(pe.x, pe.y - (view === "side" ? pe.h * 0.5 : 0)) : null;
      for (let i = 0; i < WAVE_MARK; i++) {
        const el = refs.current[i];
        if (!el) continue;
        const e = list[i];
        if (!e || box.width <= 0) {
          if (el.dataset.mode !== "none") el.dataset.mode = "none";
          continue;
        }
        const a = project(e.x, e.y - (view === "side" ? e.h : e.h * 0.5));
        const inset = 2.2 * em;
        const p = placeWaypoint({
          target: { x: a.x, y: a.y - 0.3 * em, visible: a.visible }, origin: o, width: box.width, height: box.height,
          insets: { top: inset, right: inset, bottom: inset, left: inset }, margin: em,
        });
        el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;
        if (p.mode === "edge" && arrows.current[i]) arrows.current[i]!.style.transform = `rotate(${p.angle}rad)`;
        if (el.dataset.mode !== p.mode) el.dataset.mode = p.mode;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [project, store, view]);

  if (!project) return null;
  return (
    <>
      {Array.from({ length: WAVE_MARK }, (_, i) => (
        <div key={i} ref={(el) => { refs.current[i] = el; }} className="gx-wp gx-wm" data-mode="none" aria-hidden>
          <div className="gx-wp-pin">
            <svg viewBox="0 0 24 30" className="gx-wp-pinsvg">
              <path d="M12 28.5C12 28.5 3 18.8 3 11.5a9 9 0 0 1 18 0c0 7.3-9 17-9 17z" />
              <circle cx="12" cy="11.5" r="3.6" />
            </svg>
          </div>
          <svg ref={(el) => { arrows.current[i] = el; }} viewBox="-20 -20 40 40" className="gx-wp-arrow">
            <circle r="11" />
            <path d="M13 -7 L20 0 L13 7 Z" />
          </svg>
        </div>
      ))}
    </>
  );
}
