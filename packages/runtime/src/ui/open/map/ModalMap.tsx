import { useRef, type ReactElement } from "react";
import { useMenu, useNavHandler } from "../../nav";
import { SCROLL_ATTR } from "../../../input/dom";
import { MarkerBadge, OwIcon } from "../icons";
import { TodoList } from "../flesh/ClarityHud";
import { MenuTabs } from "../Tabs";
import { keyFocus, useMapModel, type MapViewProps } from "./model";
import { ClearWaypoint, CloseButton, LegendRows, MapCanvas, ZoomButtons, navAttr, uiAttr } from "./parts";

export function ModalMap({ active, ink }: MapViewProps): ReactElement {
  const m = useMapModel({ active, ink });
  const panelRef = useRef<HTMLDivElement>(null);
  const o = m.open;
  useMenu(panelRef, { active, onBack: m.close, onMove: () => m.sound("ui_move") });
  useNavHandler((n) => {
    if (n === "left" || n === "right") {
      m.zoom(n === "right" ? 1.35 : 1 / 1.35);
      return true;
    }
    return false;
  }, active);
  const howTo = m.kind === "touch"
    ? "Drag to move the map and pinch to zoom. Tap a spot to set a waypoint."
    : m.kind === "gamepad"
      ? "Up and down choose a place, and left and right zoom. Press A to set a waypoint."
      : "Drag to move the map and scroll to zoom. Click a spot to set a waypoint.";
  return (
    <div className="gx-screen gx-scrim gx-ow-mapwrap" {...uiAttr}>
      <div className="gx-panel gx-modal gx-ow-map" ref={panelRef} role="dialog" aria-label="Map">
        <div className="gx-ow-mapbar">
          <MenuTabs current="map" />
          <div className="gx-ow-where">
            {m.where ? <span><OwIcon name="pin" />{m.where}</span> : null}
            {m.route ? <span className="gx-ow-where-goal">Route: {m.route}</span> : null}
          </div>
          <CloseButton m={m} />
        </div>
        <div className="gx-ow-mapbody">
          <div className="gx-ow-mapview">
            <MapCanvas m={m} />
            <ZoomButtons m={m} />
            <p className="gx-ow-howto">{howTo}</p>
          </div>
          <div className="gx-ow-side">
            <div className="gx-ow-list" {...{ [SCROLL_ATTR]: "" }}>
              <ClearWaypoint m={m} className="gx-btn gx-ow-entry is-wp" onFocus={(el) => keyFocus(el) && o.waypoint && m.centre(o.waypoint)} />
              {m.items.map((e, i) => (
                <button key={e.key} type="button" className={`gx-btn gx-ow-entry${e.follow ? " is-goal" : ""}`} {...navAttr}
                  {...(i === 0 && !o.waypoint ? { "data-gx-autofocus": "" } : {})}
                  onFocus={(ev) => keyFocus(ev.currentTarget) && m.centre(e.at)}
                  onClick={() => m.choose(e)}>
                  <MarkerBadge icon={e.icon} />
                  <span><b>{e.title}</b><small>{e.sub}</small></span>
                </button>
              ))}
              {!m.items.length ? <p className="gx-ow-empty">Nothing is marked yet. Explore to find places and people with jobs.</p> : null}
              <TodoList max={4} />
            </div>
            <LegendRows m={m} />
          </div>
        </div>
      </div>
    </div>
  );
}
