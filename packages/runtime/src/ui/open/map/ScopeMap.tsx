import { useRef, useState, type ReactElement } from "react";
import { useMenu, useNavHandler } from "../../nav";
import { SCROLL_ATTR } from "../../../input/dom";
import { formatDistance } from "../../waypoint";
import { MarkerBadge, OwIcon } from "../icons";
import { TodoList } from "../flesh/ClarityHud";
import { MenuTabs } from "../Tabs";
import { bearingText, useMapModel, type MapViewProps } from "./model";
import { ClearWaypoint, CloseButton, LegendRows, MapCanvas, distanceOf, navAttr, uiAttr } from "./parts";

export function ScopeMap({ active, ink }: MapViewProps): ReactElement {
  const m = useMapModel({ active, ink });
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const item = m.items[Math.min(at, m.items.length - 1)] ?? null;
  const me = m.mv?.player ?? null;
  useMenu(ref, { active, onBack: m.close, onMove: () => m.sound("ui_move") });
  useNavHandler((n) => {
    if (n !== "left" && n !== "right") return false;
    const turn = (e: { bearing: number | null }) => (((e.bearing ?? 0) % 360) + 360) % 360;
    const from = item ? turn(item) : 0;
    const ahead = (e: { bearing: number | null }) => (((n === "right" ? turn(e) - from : from - turn(e)) % 360) + 360) % 360;
    let next = -1;
    m.items.forEach((e, i) => {
      if (e !== item && (next < 0 || (ahead(e) || 360) < (ahead(m.items[next]!) || 360))) next = i;
    });
    const row = next < 0 ? null : ref.current?.querySelectorAll<HTMLElement>(".gx-ow-entry")[next];
    if (row) {
      row.focus({ preventScroll: true });
      row.scrollIntoView?.({ block: "nearest" });
      m.sound("ui_move");
    }
    return true;
  }, active);
  const track = (i: number) => {
    const it = m.items[i];
    if (!it) return;
    setAt(i);
    m.setFocus(it.at);
    if (me) m.frame(me, it.at);
    else m.centre(it.at);
  };
  const range = m.reach();
  return (
    <div className="gx-screen gx-ow-mapwrap" {...uiAttr}>
      <div className="gx-ow-map gm-scope" ref={ref} role="dialog" aria-label="Map">
        <header className="gm-console"><MenuTabs current="map" /><CloseButton m={m} bare /></header>
        <section className="gm-contacts">
          <div className="gm-table" role="table" aria-label="Places" {...{ [SCROLL_ATTR]: "" }}>
            <div className="gm-tr gm-th" role="row"><span role="columnheader">No.</span><span role="columnheader">Place</span><span role="columnheader">Distance</span><span role="columnheader">Direction</span></div>
            <ClearWaypoint m={m} className="gx-btn gm-tr gm-clear"><span /><span>Clear your waypoint</span></ClearWaypoint>
            {m.items.map((e, i) => (
              <button key={e.key} type="button" role="row" className={`gx-btn gm-tr gx-ow-entry${e.follow ? " is-goal" : ""}${i === at ? " is-at" : ""}`} {...navAttr}
                {...(i === 0 ? { "data-gx-autofocus": "" } : {})} onFocus={() => track(i)} onClick={() => m.choose(e)}>
                <span className="gk-num gm-no" role="cell">{String(i + 1).padStart(2, "0")}</span>
                <span className="gm-name" role="cell"><MarkerBadge icon={e.icon} /><b>{e.title}</b><small>{e.sub}</small></span>
                <span className="gk-num" role="cell">{distanceOf(e)}</span>
                <span className="gk-num" role="cell">{bearingText(e.bearing)}</span>
              </button>
            ))}
            {!m.items.length ? <p className="gx-ow-empty">Nothing is marked yet. Explore to find places and people with jobs.</p> : null}
            <TodoList max={4} />
          </div>
        </section>
        <section className="gm-dish">
          <div className="gm-lens">
            <MapCanvas m={m} />
            <i className="gm-n" aria-hidden>N</i>
          </div>
        </section>
        <footer className="gm-readout">
          <div className="gm-read"><span className="gk-k">You</span><b>{m.mv?.inside ? `${m.mv.inside}, ${m.district}` : m.district}</b></div>
          {item ? <div className="gm-read gm-read-target" role="status"><span className="gk-k">Place</span><b>{item.title}</b><span className="gk-num">{[distanceOf(item), bearingText(item.bearing)].filter(Boolean).join(" / ")}</span></div> : null}
          <div className="gm-read gm-range">
            <span className="gk-k">Range</span>
            <button type="button" className="gx-btn gx-ow-zbtn" {...navAttr} aria-label="Zoom in" onClick={() => m.zoom(1.35)}><OwIcon name="minus" /></button>
            <b className="gk-num">{range > 0 ? formatDistance(range) : ""}</b>
            <button type="button" className="gx-btn gx-ow-zbtn" {...navAttr} aria-label="Zoom out" onClick={() => m.zoom(1 / 1.35)}><OwIcon name="plus" /></button>
            {me ? <button type="button" className="gx-btn gx-ow-zbtn" {...navAttr} aria-label="Centre on you" onClick={() => m.centre(me)}><OwIcon name="center" /></button> : null}
          </div>
          <LegendRows m={m} className="gm-read gm-codes" />
        </footer>
      </div>
    </div>
  );
}
