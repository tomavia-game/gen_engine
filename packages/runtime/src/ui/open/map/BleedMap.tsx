import { useEffect, useRef, useState, type ReactElement } from "react";
import { useMenu, useNavHandler } from "../../nav";
import { Icon } from "../../icons";
import { MarkerBadge } from "../icons";
import { TodoList } from "../flesh/ClarityHud";
import { MenuTabs } from "../Tabs";
import { useMapModel, type MapViewProps } from "./model";
import { ClearWaypoint, CloseButton, LegendRows, MapCanvas, ZoomButtons, distanceOf, navAttr, uiAttr } from "./parts";
import { spatialNav } from "./spatial";

export function BleedMap({ active, ink }: MapViewProps): ReactElement {
  const m = useMapModel({ active, ink, cover: true });
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [fold, setFold] = useState<"" | "key" | "jobs">(m.kind === "touch" ? "" : "key");
  const pins = useRef(new Map<string, HTMLButtonElement>());
  const first = useRef(true);
  const jobs = (m.open.todo ?? []).length > 0;
  const item = m.items[Math.min(at, m.items.length - 1)] ?? null;

  useMenu(ref, { active, onBack: m.close, onMove: () => m.sound("ui_move") });
  useNavHandler(spatialNav(() => ref.current, { moved: () => m.sound("ui_move"), edge: (d) => m.pan(d[0] * 0.3, d[1] * 0.3) }), active);

  const placed = m.items.map((it, i) => ({ it, i, p: m.project(it.at) })).filter((x) => {
    const c = m.canvasRef.current;
    return !!x.p && !!c && x.p.x > 12 && x.p.y > 12 && x.p.x < c.clientWidth - 12 && x.p.y < c.clientHeight - 12;
  });
  const ready = placed.length > 0;
  useEffect(() => {
    const el = first.current ? pins.current.get(placed[0]?.it.key ?? "") : undefined;
    if (!el) return;
    first.current = false;
    el.focus({ preventScroll: true });
  }, [ready]);

  const step = (d: number) => {
    if (!m.items.length) return;
    const next = (at + d + m.items.length) % m.items.length;
    m.sound("ui_move");
    setAt(next);
    m.centre(m.items[next]!.at);
  };
  const toggle = (f: "key" | "jobs") => setFold((x) => (x === f ? "" : f));
  const how = m.kind === "touch"
    ? "Tap a place, or tap the map to set a waypoint."
    : m.kind === "gamepad"
      ? "Use the stick to move between places and press A to set a waypoint."
      : "Use the arrow keys to move between places. Press Enter or click to set a waypoint.";

  return (
    <div className="gx-screen gx-ow-mapwrap" {...uiAttr}>
      <div className="gx-ow-map gm-bleed" ref={ref} role="dialog" aria-label="Map">
        <MapCanvas m={m} />
        <div className="gm-pins">
          {placed.map(({ it, i, p }) => (
            <button key={it.key} type="button" className={`gm-pin gx-ow-entry${it.follow ? " is-goal" : ""}${i === at ? " is-at" : ""}`} {...navAttr}
              ref={(el) => { if (el) pins.current.set(it.key, el); else pins.current.delete(it.key); }}
              style={{ left: `${p!.x.toFixed(1)}px`, top: `${p!.y.toFixed(1)}px` }}
              aria-label={`${it.title}. ${it.sub}`}
              onFocus={() => setAt(i)}
              onClick={() => { setAt(i); m.choose(it); }} />
          ))}
        </div>
        <div className="gm-head">
          <MenuTabs current="map" />
          {m.where ? <span className="gm-where">{m.where}</span> : null}
        </div>
        <CloseButton m={m} className="gm-x" />
        <ZoomButtons m={m} nav className="gm-rail" />
        <div className="gm-fold">
          {fold === "key" ? <LegendRows m={m} className="gm-key" /> : null}
          {fold === "jobs" ? <div className="gm-jobs"><TodoList max={4} heading={false} /></div> : null}
          <div className="gm-foldbar">
            <button type="button" className="gx-btn gm-foldbtn" {...navAttr} aria-expanded={fold === "key"} onClick={() => toggle("key")}>Key</button>
            {jobs ? <button type="button" className="gx-btn gm-foldbtn" {...navAttr} aria-expanded={fold === "jobs"} onClick={() => toggle("jobs")}>Things to do</button> : null}
          </div>
        </div>
        <div className="gm-caption">
          {item ? (
            <>
              <button type="button" className="gx-btn gm-step is-prev" {...navAttr} aria-label="Previous place" onClick={() => step(-1)}><Icon name="chevron" /></button>
              <div className="gm-cap" role="status">
                <span className="gm-cap-k"><MarkerBadge icon={item.icon} />{item.sub}</span>
                <b className="gm-cap-t gx-display">{item.title}</b>
                <span className="gm-cap-d">{[distanceOf(item), `${Math.min(at, m.items.length - 1) + 1} of ${m.items.length}`].filter(Boolean).join(" · ")}</span>
              </div>
              <button type="button" className="gx-btn gm-step is-next" {...navAttr} aria-label="Next place" onClick={() => step(1)}><Icon name="chevron" /></button>
            </>
          ) : <p className="gx-ow-empty">Nothing is marked yet. Explore to find places and people with jobs.</p>}
          <ClearWaypoint m={m} className="gx-btn gm-clear">Clear your waypoint</ClearWaypoint>
        </div>
        <p className="gm-how">{how}</p>
      </div>
    </div>
  );
}
