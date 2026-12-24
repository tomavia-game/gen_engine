import { useRef, useState, type ReactElement } from "react";
import { useMenu, useNavHandler } from "../../nav";
import { SCROLL_ATTR } from "../../../input/dom";
import { MarkerBadge } from "../icons";
import { TodoList } from "../flesh/ClarityHud";
import { MenuTabs } from "../Tabs";
import { keyFocus, useMapModel, type MapViewProps } from "./model";
import { ClearWaypoint, CloseButton, LegendRows, MapCanvas, ZoomButtons, distanceOf, navAttr, uiAttr } from "./parts";

export function StageMap({ active, ink }: MapViewProps): ReactElement {
  const m = useMapModel({ active, ink });
  const ref = useRef<HTMLDivElement>(null);
  const [key, setKey] = useState(false);
  const jobs = (m.open.todo ?? []).length > 0;
  useMenu(ref, { active, horizontal: true, onBack: m.close, onMove: () => m.sound("ui_move") });
  useNavHandler((n) => {
    if (n !== "up" && n !== "down") return false;
    m.zoom(n === "up" ? 1.35 : 1 / 1.35);
    return true;
  }, active);
  const how = m.kind === "touch"
    ? "Swipe through the cards. Tap a card or the map to set a waypoint."
    : m.kind === "gamepad"
      ? "Left and right pick a place, and up and down zoom."
      : "Left and right pick a place, and up and down zoom. Click to set a waypoint.";
  return (
    <div className="gx-screen gx-ow-mapwrap" {...uiAttr}>
      <div className="gx-ow-map gm-stage" ref={ref} role="dialog" aria-label="Map">
        <header className="gm-marquee">
          <h2 className="gm-word gx-display">Map</h2>
          {m.district ? <span className="gm-district gx-display">{m.mv?.inside ? `${m.mv.inside}, ${m.district}` : m.district}</span> : null}
          <MenuTabs current="map" />
          <button type="button" className="gx-btn gm-keybtn" {...navAttr} aria-expanded={key} onClick={() => setKey((k) => !k)}>Key</button>
          <CloseButton m={m} />
        </header>
        <div className="gm-screen">
          <MapCanvas m={m} />
          <ZoomButtons m={m} className="gm-pad" />
          {key ? <LegendRows m={m} className="gm-keycard" /> : null}
          <p className="gm-how">{how}</p>
        </div>
        <div className="gm-ribbon gx-ow-list" {...{ [SCROLL_ATTR]: "" }}>
          <ClearWaypoint m={m} className="gx-btn gm-card gm-clear"><MarkerBadge icon="waypoint" /><b>Clear your waypoint</b></ClearWaypoint>
          {m.items.map((e, i) => (
            <button key={e.key} type="button" className={`gx-btn gm-card gx-ow-entry${e.follow ? " is-goal" : ""}`} {...navAttr}
              {...(i === 0 ? { "data-gx-autofocus": "" } : {})}
              onFocus={(ev) => { if (keyFocus(ev.currentTarget)) m.centre(e.at); ev.currentTarget.scrollIntoView?.({ block: "nearest", inline: "nearest" }); }}
              onClick={() => m.choose(e)}>
              <MarkerBadge icon={e.icon} />
              <b>{e.title}</b>
              <small>{e.sub}</small>
              <i className="gk-num gm-far">{distanceOf(e)}</i>
            </button>
          ))}
          {!m.items.length ? <p className="gx-ow-empty">Nothing is marked yet. Explore to find places and people with jobs.</p> : null}
          {jobs ? <div className="gm-card gm-jobs"><TodoList max={4} /></div> : null}
        </div>
      </div>
    </div>
  );
}
