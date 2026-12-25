import { useRef, useState, type ReactElement } from "react";
import { useHud } from "../../context";
import { useMenu } from "../../nav";
import { SCROLL_ATTR } from "../../../input/dom";
import { Dress } from "../../kits/made/Dress";
import { MarkerBadge, OwIcon } from "../icons";
import { TodoList } from "../flesh/ClarityHud";
import { MenuTabs } from "../Tabs";
import { useMapModel, type MapViewProps } from "./model";
import { ClearWaypoint, CloseButton, LegendRows, MapCanvas, distanceOf, itemAction, navAttr, uiAttr } from "./parts";

type Page = "places" | "key" | "jobs";

export function MadeMap({ active, ink }: MapViewProps): ReactElement {
  const m = useMapModel({ active, ink });
  const { spec } = useHud();
  const ref = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState<Page>("places");
  const [seen, setSeen] = useState(m.items[0]?.key ?? "");
  const jobs = (m.open.todo ?? []).length > 0;
  useMenu(ref, { active, onBack: m.close, onMove: () => m.sound("ui_move") });
  const tab = (p: Page, label: string) => (
    <button type="button" className={`gx-btn gm-leaf${page === p ? " is-on" : ""}`} {...navAttr} aria-pressed={page === p} onClick={() => setPage(p)}>{label}</button>
  );
  return (
    <div className="gx-screen gx-ow-mapwrap" {...uiAttr}>
      <div className="gx-ow-map gm-plan" ref={ref} role="dialog" aria-label="Map">
        <div className="gm-draft">
          <MapCanvas m={m} />
          <Dress at="sheet" />
          <div className="gm-scale">
            <button type="button" className="gx-btn gx-ow-zbtn" {...navAttr} aria-label="Zoom out" onClick={() => m.zoom(1 / 1.35)}><OwIcon name="minus" /></button>
            <span className="gm-scale-bar" aria-hidden><i /><i /><i /><i /></span>
            <button type="button" className="gx-btn gx-ow-zbtn" {...navAttr} aria-label="Zoom in" onClick={() => m.zoom(1.35)}><OwIcon name="plus" /></button>
            {m.mv?.player ? <button type="button" className="gx-btn gx-ow-zbtn" {...navAttr} aria-label="Centre on you" onClick={() => m.centre(m.mv!.player!)}><OwIcon name="center" /></button> : null}
          </div>
        </div>
        <div className="gm-title">
          <div className="gm-title-t"><b className="gx-display">{m.mv?.inside || m.district}</b><span>{m.mv?.inside ? m.district : spec.meta.title}</span></div>
          <MenuTabs current="map" />
          <CloseButton m={m} />
        </div>
        <div className="gm-schedule" {...{ [SCROLL_ATTR]: "" }}>
          <div className="gm-leaves" role="group">{tab("places", "Places")}{tab("key", "Key")}{jobs ? tab("jobs", "Things to do") : null}</div>
          {page === "places" ? (
            <div className="gm-entries">
              {m.items.length === 0 ? <p className="gx-ow-empty">Nothing is marked yet. Explore to find places and people with jobs.</p> : null}
              {m.items.map((item, i) => (
                <button key={item.key} type="button" className={`gx-btn gm-entry gx-ow-entry${item.follow ? " is-goal" : ""}${seen === item.key ? " is-seen" : ""}`} {...navAttr}
                  {...(i === 0 ? { "data-gx-autofocus": "" } : {})} title={itemAction(m, item)}
                  onFocus={() => { setSeen(item.key); m.setFocus(item.at); }} onBlur={() => m.setFocus(null)} onClick={() => m.choose(item)}>
                  <MarkerBadge icon={item.icon} />
                  <span className="gm-entry-t"><b>{item.title}</b><small>{item.sub}</small></span>
                  <span className="gk-num gm-entry-d">{distanceOf(item)}</span>
                </button>
              ))}
              <ClearWaypoint m={m} className="gx-btn gm-entry gm-unset" />
            </div>
          ) : null}
          {page === "key" ? <LegendRows m={m} className="gm-keys" /> : null}
          {page === "jobs" ? <TodoList max={4} heading={false} /> : null}
        </div>
      </div>
    </div>
  );
}
