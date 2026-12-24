import { useEffect, useRef, useState, type ReactElement } from "react";
import { useMenu, useNavHandler } from "../../nav";
import { Icon } from "../../icons";
import { SCROLL_ATTR } from "../../../input/dom";
import { MarkerBadge, OwIcon } from "../icons";
import { TodoList } from "../flesh/ClarityHud";
import { MenuTabs } from "../Tabs";
import { clockText } from "../status";
import { useMapModel, type MapViewProps } from "./model";
import { ClearWaypoint, CloseButton, LegendRows, MapCanvas, ZoomButtons, distanceOf, itemAction, navAttr, uiAttr } from "./parts";

type Pane = "place" | "key" | "jobs";

export function DeviceMap({ active, ink }: MapViewProps): ReactElement {
  const m = useMapModel({ active, ink });
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [pane, setPane] = useState<Pane>("place");
  const n = m.items.length;
  const i = Math.min(at, Math.max(0, n - 1));
  const item = m.items[i] ?? null;
  const jobs = (m.open.todo ?? []).length > 0;
  const step = (d: number) => {
    if (!n) return;
    const next = (i + d + n) % n;
    m.sound("ui_move");
    setAt(next);
    setPane("place");
    m.centre(m.items[next]!.at);
  };
  const ready = m.scale() > 0;
  useEffect(() => {
    const me = m.mv?.player;
    if (ready && me && m.items[0]?.follow) m.frame(me, m.items[0].at);
  }, [ready]);
  useMenu(ref, { active, onBack: m.close, onMove: () => m.sound("ui_move") });
  useNavHandler((nav) => {
    if (nav !== "left" && nav !== "right") return false;
    step(nav === "right" ? 1 : -1);
    return true;
  }, active);
  const clock = m.open.clock;
  const tab = (p: Pane, label: string) => (
    <button type="button" className={`gx-btn gm-seg${pane === p ? " is-on" : ""}`} {...navAttr} aria-pressed={pane === p} onClick={() => setPane(p)}>{label}</button>
  );
  return (
    <div className="gx-screen gx-ow-mapwrap" {...uiAttr}>
      <div className="gx-ow-map gm-device" ref={ref} role="dialog" aria-label="Map">
        <div className="gm-status">
          {clock ? <span className="gk-num">{clockText(clock.hour)}</span> : null}
          <span className="gm-status-where"><OwIcon name="pin" />{m.mv?.inside ? `${m.mv.inside}, ${m.district}` : m.district}</span>
          <CloseButton m={m} bare />
        </div>
        <div className="gm-glass">
          <MapCanvas m={m} />
          <ZoomButtons m={m} nav className="gm-zoom" />
        </div>
        <div className="gm-sheet" {...{ [SCROLL_ATTR]: "" }}>
          <div className="gm-segs" role="group">
            {tab("place", "Places")}
            {tab("key", "Key")}
            {jobs ? tab("jobs", "Things to do") : null}
          </div>
          {pane === "place" ? (
            item ? (
              <div className="gm-place">
                <button type="button" className="gx-btn gm-step is-prev" aria-label="Previous place" onClick={() => step(-1)}><Icon name="chevron" /></button>
                <div className="gm-place-body" role="status">
                  <span className="gm-place-k"><MarkerBadge icon={item.icon} />{item.sub}</span>
                  <b className="gm-place-t">{item.title}</b>
                  <span className="gk-num gm-place-d">{[distanceOf(item), `${i + 1} of ${n}`].filter(Boolean).join(" · ")}</span>
                </div>
                <button type="button" className="gx-btn gm-step is-next" aria-label="Next place" onClick={() => step(1)}><Icon name="chevron" /></button>
                <button type="button" className={`gx-btn gm-go gx-ow-entry${item.follow ? " is-goal" : ""}`} {...navAttr} data-gx-autofocus="" onClick={() => m.choose(item)}>{itemAction(m, item)}</button>
                {item.follow ? null : <ClearWaypoint m={m} className="gx-btn gm-clear">Clear your waypoint</ClearWaypoint>}
              </div>
            ) : <p className="gx-ow-empty">Nothing is marked yet. Explore to find places and people with jobs.</p>
          ) : null}
          {pane === "key" ? <LegendRows m={m} className="gm-key" /> : null}
          {pane === "jobs" ? <TodoList max={4} heading={false} /> : null}
        </div>
        <nav className="gm-dock"><MenuTabs current="map" /></nav>
      </div>
    </div>
  );
}
