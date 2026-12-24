import { useLayoutEffect, useRef, useState, type ReactElement } from "react";
import { useMenu, useNavHandler } from "../../nav";
import { SCROLL_ATTR } from "../../../input/dom";
import { MarkerBadge } from "../icons";
import { MISSION_ICONS } from "../markers";
import { TodoList } from "../flesh/ClarityHud";
import { MenuTabs } from "../Tabs";
import { useMapModel, type MapViewProps, type MapItem } from "./model";
import { columnNav } from "./spatial";
import { ClearWaypoint, CloseButton, LegendRows, MapCanvas, ZoomButtons, distanceOf, navAttr, uiAttr } from "./parts";

interface Thread {
  key: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const sameThreads = (a: Thread[], b: Thread[]) => a.length === b.length && a.every((t, i) => {
  const u = b[i]!;
  return t.key === u.key && Math.abs(t.x1 - u.x1) + Math.abs(t.y1 - u.y1) + Math.abs(t.x2 - u.x2) + Math.abs(t.y2 - u.y2) < 1;
});

export function FoldedMap({ active, ink }: MapViewProps): ReactElement {
  const m = useMapModel({ active, ink });
  const ref = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const notes = useRef(new Map<string, HTMLElement>());
  const [at, setAt] = useState("");
  const [key, setKey] = useState(m.kind !== "touch");
  const [threads, setThreads] = useState<Thread[]>([]);
  const [, bump] = useState(0);
  useMenu(ref, { active, onBack: m.close, onMove: () => m.sound("ui_move") });
  useNavHandler(columnNav(() => ref.current, () => m.sound("ui_move")), active);
  const jobs = m.items.filter((e) => e.follow || MISSION_ICONS.has(e.icon));
  const places = m.items.filter((e) => !e.follow && !MISSION_ICONS.has(e.icon));

  useLayoutEffect(() => {
    const host = svg.current, canvas = m.canvasRef.current;
    if (!host || !canvas) return;
    const hr = host.getBoundingClientRect(), cr = canvas.getBoundingClientRect();
    const out: Thread[] = [];
    for (const e of m.items) {
      const el = notes.current.get(e.key);
      const p = m.project(e.at);
      if (!el || !p || p.x < 4 || p.y < 4 || p.x > cr.width - 4 || p.y > cr.height - 4) continue;
      const nr = el.getBoundingClientRect();
      const box = el.parentElement!.getBoundingClientRect();
      const mid = nr.top + nr.height / 2;
      if (mid < box.top || mid > box.bottom) continue;
      const under = nr.top >= cr.bottom - 2;
      const left = nr.left + nr.width / 2 < cr.left + cr.width / 2;
      const x1 = under ? nr.left + nr.width / 2 : left ? nr.right : nr.left;
      out.push({ key: e.key, x1: x1 - hr.left, y1: (under ? nr.top : mid) - hr.top, x2: cr.left + p.x - hr.left, y2: cr.top + p.y - hr.top });
    }
    setThreads((prev) => (sameThreads(prev, out) ? prev : out));
  });

  const note = (e: MapItem, i: number, small: boolean) => (
    <button key={e.key} type="button" className={`gx-btn gm-note gx-ow-entry${small ? " is-tag" : ""}${e.follow ? " is-goal" : ""}${at === e.key ? " is-at" : ""}`} {...navAttr}
      {...(i === 0 && !small ? { "data-gx-autofocus": "" } : {})}
      ref={(el) => { if (el) notes.current.set(e.key, el); else notes.current.delete(e.key); }}
      onFocus={() => { setAt(e.key); if (!threads.some((t) => t.key === e.key)) m.centre(e.at); }}
      onClick={() => m.choose(e)}>
      <MarkerBadge icon={e.icon} />
      <span><b>{e.title}</b><small>{[e.sub, distanceOf(e)].filter(Boolean).join(" · ")}</small></span>
    </button>
  );
  const scroll = { [SCROLL_ATTR]: "", onScroll: () => bump((n) => n + 1) };
  const how = m.kind === "touch"
    ? "Drag to move the map and pinch to zoom. Tap a spot or a note to set a waypoint."
    : m.kind === "gamepad"
      ? "Up and down go through the notes, and left and right change side. Press A to set a waypoint."
      : "Drag to move the map and scroll to zoom. Click a spot or a note to set a waypoint.";

  return (
    <div className="gx-screen gx-ow-mapwrap" {...uiAttr}>
      <div className="gx-ow-map gm-folded" ref={ref} role="dialog" aria-label="Map">
        <div className="gm-bookmarks" data-gm-col="1">
          <MenuTabs current="map" />
          <button type="button" className="gx-btn gm-keymark" {...navAttr} aria-expanded={key} onClick={() => setKey((k) => !k)}>Key</button>
          <CloseButton m={m} />
        </div>
        <aside className="gm-margin is-left gx-ow-list" data-gm-col="0" {...scroll}>
          <ClearWaypoint m={m} className="gx-btn gm-note gm-clear"><MarkerBadge icon="waypoint" /><span><b>Clear your waypoint</b></span></ClearWaypoint>
          {jobs.map((e, i) => note(e, i, false))}
          {!m.items.length ? <p className="gx-ow-empty">Nothing is marked yet. Explore to find places and people with jobs.</p> : null}
          <TodoList max={4} />
        </aside>
        <div className="gm-paper" data-gm-col="1">
          <MapCanvas m={m} />
          <div className="gm-cartouche">
            <b className="gx-display">{m.mv?.inside ? `${m.mv.inside}, ${m.district}` : m.district}</b>
            {m.route ? <span>Route: {m.route}</span> : null}
          </div>
          {key ? <LegendRows m={m} className="gm-legendbox" /> : null}
          <div className="gm-rose">
            <i aria-hidden>N</i>
            <ZoomButtons m={m} nav className="gm-rosezoom" />
          </div>
          <p className="gm-how">{how}</p>
        </div>
        <aside className="gm-margin is-right" data-gm-col="2" {...scroll}>
          {places.map((e, i) => note(e, i, true))}
        </aside>
        <svg className="gm-threads" ref={svg} aria-hidden>
          {threads.map((t) => <line key={t.key} className={t.key === at ? "is-at" : ""} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} />)}
          {threads.map((t) => <circle key={t.key} className={t.key === at ? "is-at" : ""} cx={t.x2} cy={t.y2} r={3} />)}
        </svg>
      </div>
    </div>
  );
}
