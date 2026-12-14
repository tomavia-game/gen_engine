/**
 * The objective waypoint: a bobbing marker above the target when it is on screen,
 * an arrow on the screen edge pointing at it when it is not.
 *
 * It follows the camera every animation frame (the HUD store only publishes a few
 * times a second), so it reads the store and projects through `ctx.project` in its
 * own requestAnimationFrame loop and writes styles directly, without re-rendering.
 * Absent `project` or a target, it draws nothing.
 */
import { useEffect, useRef, type ReactElement } from "react";
import type { SimState } from "@gen/spec";
import { useHud } from "../context";
import { waypointTarget } from "../objectives";
import { dodge, formatDistance, nearFade, pinAnchorY, placeWaypoint, type Rect } from "../waypoint";

/** Widgets the edge arrow keeps off. Re-measured every few frames. */
const AVOID = ".gx-tl,.gx-tr,.gx-br,.gx-bc>*,.gx-tc>*,.gx-tbtn,.gx-center>*,[data-gx-avoid]";

function rectOf(el: Element, origin: DOMRect): Rect {
  const r = el.getBoundingClientRect();
  return { left: r.left - origin.left, top: r.top - origin.top, right: r.right - origin.left, bottom: r.bottom - origin.top };
}

function playerOf(s: SimState) {
  return s.entities.find((e) => e.id === s.player.entity) ?? null;
}

export function Waypoint(): ReactElement | null {
  const { project, drawnTop, store, view } = useHud();
  const ref = useRef<HTMLDivElement>(null);
  const arrowRef = useRef<SVGSVGElement>(null);
  const nameRef = useRef<HTMLSpanElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const distRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    const host = el?.parentElement;
    if (!project || !el || !host) return;
    let raf = 0;
    let frame = 0;
    let avoid: Rect[] = [];
    let em = 16;
    let last = { name: "", dist: "", mode: "", side: "" };
    const hide = () => {
      if (last.mode !== "none") {
        el.style.opacity = "0";
        el.dataset.mode = "none";
        last.mode = "none";
      }
    };
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const s = store.getState();
      const t = s.mode === "playing" ? waypointTarget(s) : null;
      if (!t) return hide();
      const live = t.entity !== undefined ? s.entities.find((e) => e.id === t.entity) : undefined;
      const tx = live?.x ?? t.x;
      const ty = live?.y ?? t.y;
      const th = live?.h ?? 1;
      const pe = playerOf(s);
      const box = host.getBoundingClientRect();
      const w = box.width, h = box.height;
      if (w <= 0 || h <= 0) return hide();
      if (frame++ % 12 === 0) {
        em = parseFloat(getComputedStyle(host).fontSize) || 16;
        avoid = Array.from(host.querySelectorAll(AVOID)).map((x) => rectOf(x, box)).filter((r) => r.right > r.left);
      }

      // Anchor clear above the target's drawn top (sprite and its marker), else above its collider.
      const a = project(tx, pinAnchorY(ty, th, view, live ? drawnTop?.(live.id) : null));
      const o = pe ? project(pe.x, pe.y - (view === "side" ? pe.h * 0.5 : 0)) : null;
      const inset = 2.2 * em;
      const p = placeWaypoint({
        target: { x: a.x, y: a.y - 0.4 * em, visible: a.visible },
        origin: o,
        width: w,
        height: h,
        insets: { top: inset, right: inset, bottom: inset, left: inset },
        margin: em,
      });
      const dist = pe ? Math.hypot(tx - pe.x, ty - pe.y) : Infinity;
      let opacity = nearFade(dist);
      let x = p.x, y = p.y, side = "";
      if (p.mode === "on") {
        // Never sit on the player: fade a marker that overlaps them.
        if (o && Math.abs(o.x - x) < 2.4 * em && Math.abs(o.y - y) < 2.4 * em) opacity = Math.min(opacity, 0.3);
        // Open worlds: a target under a HUD panel (the minimap, the mission card) keeps its marker beside the panel.
        if (s.open) {
          const lw = labelRef.current?.offsetWidth ?? 0;
          const ext = { left: Math.max(1.2 * em, lw / 2), right: Math.max(1.2 * em, lw / 2), up: 3.4 * em, down: 0.4 * em };
          ({ x, y } = dodge({ x, y }, ext, avoid, { left: inset, top: inset, right: w - inset, bottom: h - inset }, 0.5 * em));
        }
      } else {
        const c = Math.cos(p.angle), sn = Math.sin(p.angle);
        side = Math.abs(c) * w > Math.abs(sn) * h ? (c > 0 ? "right" : "left") : sn > 0 ? "bottom" : "top";
        const lw = labelRef.current?.offsetWidth ?? 0, lh = labelRef.current?.offsetHeight ?? 0;
        const r = 1.5 * em, reach = 2.1 * em;
        const ext = side === "right" ? { left: reach + lw, right: r, up: r, down: r }
          : side === "left" ? { left: r, right: reach + lw, up: r, down: r }
          : side === "top" ? { left: Math.max(r, lw / 2), right: Math.max(r, lw / 2), up: r, down: reach + lh }
          : { left: Math.max(r, lw / 2), right: Math.max(r, lw / 2), up: reach + lh, down: r };
        ({ x, y } = dodge({ x, y }, ext, avoid, { left: inset, top: inset, right: w - inset, bottom: h - inset }, 0.5 * em));
        if (arrowRef.current) arrowRef.current.style.transform = `rotate(${p.angle}rad)`;
      }
      el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      el.style.opacity = opacity.toFixed(2);
      const distText = p.mode === "edge" && Number.isFinite(dist) ? formatDistance(dist) : "";
      if (last.mode !== p.mode) el.dataset.mode = p.mode;
      if (last.side !== side) el.dataset.side = side;
      if (last.name !== t.label && nameRef.current) nameRef.current.textContent = t.label;
      if (last.dist !== distText && distRef.current) distRef.current.textContent = distText;
      last = { name: t.label, dist: distText, mode: p.mode, side };
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [project, drawnTop, store, view]);

  if (!project) return null;
  return (
    <div ref={ref} className="gx-wp" data-mode="none" style={{ opacity: 0 }} aria-hidden>
      <div className="gx-wp-pin">
        <svg viewBox="0 0 24 30" className="gx-wp-pinsvg">
          <path d="M12 28.5C12 28.5 3 18.8 3 11.5a9 9 0 0 1 18 0c0 7.3-9 17-9 17z" />
          <circle cx="12" cy="11.5" r="3.6" />
        </svg>
      </div>
      <svg ref={arrowRef} viewBox="-20 -20 40 40" className="gx-wp-arrow">
        <circle r="11" />
        <path d="M13 -7 L20 0 L13 7 Z" />
        <path d="M-4 -5 L3 0 L-4 5" className="gx-wp-chev" />
      </svg>
      <div ref={labelRef} className="gx-wp-label">
        <span ref={nameRef} className="gx-wp-name" />
        <span ref={distRef} className="gx-wp-dist" />
      </div>
    </div>
  );
}
