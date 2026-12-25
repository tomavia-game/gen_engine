import type { ReactElement, ReactNode } from "react";
import { NAV_ATTR } from "../../nav";
import { Glyph } from "../../Glyph";
import { UI_ATTR } from "../../../input/dom";
import { formatDistance } from "../../waypoint";
import { MarkerBadge, OwIcon } from "../icons";
import { OpenKey } from "../keys";
import { ROUTE_COLOR, WAYPOINT_COLOR } from "../Minimap";
import type { MapItem, MapModel } from "./model";

export const navAttr = { [NAV_ATTR]: "" };
export const uiAttr = { [UI_ATTR]: "" };

export function MapCanvas({ m }: { m: MapModel }): ReactElement {
  if (!m.area) return <p className="gx-ow-nomap">There is no map of this place.</p>;
  return <canvas ref={m.canvasRef} className="gx-ow-mapcanvas" {...m.canvasProps} role="img" aria-label="Map of the world" />;
}

export function CloseButton({ m, bare, className = "" }: { m: MapModel; bare?: boolean; className?: string }): ReactElement {
  return (
    <button type="button" className={`gx-btn gx-ow-close ${className}`.trim()} {...navAttr} onClick={m.close} aria-label="Close the map">
      {bare ? null : <span className="gx-ow-close-t">Close</span>}<OpenKey action="map" /><Glyph action="back" />
    </button>
  );
}

export function ZoomButtons({ m, nav, className = "gx-ow-zoom" }: { m: MapModel; nav?: boolean; className?: string }): ReactElement {
  const attr = nav ? navAttr : {};
  return (
    <div className={className}>
      <button type="button" className="gx-btn gx-ow-zbtn" {...attr} aria-label="Zoom in" onClick={() => m.zoom(1.35)}><OwIcon name="plus" /></button>
      <button type="button" className="gx-btn gx-ow-zbtn" {...attr} aria-label="Zoom out" onClick={() => m.zoom(1 / 1.35)}><OwIcon name="minus" /></button>
      {m.mv?.player ? <button type="button" className="gx-btn gx-ow-zbtn" {...attr} aria-label="Centre on you" onClick={() => m.centre(m.mv!.player!)}><OwIcon name="center" /></button> : null}
    </div>
  );
}

export function LegendRows({ m, className = "gx-ow-legend" }: { m: MapModel; className?: string }): ReactElement {
  return (
    <div className={className} aria-label="Legend">
      <span className="gx-ow-leg"><i className="gx-ow-line" style={{ background: ROUTE_COLOR }} />Route to your next step</span>
      {m.open.waypoint ? <span className="gx-ow-leg"><i className="gx-ow-line" style={{ background: WAYPOINT_COLOR }} />Route to your waypoint</span> : null}
      {m.legend.map((l) => <span key={l.icon} className="gx-ow-leg"><MarkerBadge icon={l.icon} />{l.name}</span>)}
    </div>
  );
}

export function distanceOf(item: MapItem): string {
  return item.dist === null ? "" : formatDistance(item.dist);
}

export function itemAction(m: MapModel, item: MapItem): string {
  if (!item.follow) return "Set a waypoint here";
  return m.open.waypoint ? "Clear your waypoint" : "This is your next step";
}

export function ClearWaypoint({ m, className, children, onFocus }: { m: MapModel; className: string; children?: ReactNode; onFocus?(el: Element): void }): ReactElement | null {
  if (!m.open.waypoint) return null;
  return (
    <button type="button" className={className} {...navAttr} onClick={m.clearWaypoint} onFocus={(ev) => onFocus?.(ev.currentTarget)}>
      {children ?? <><MarkerBadge icon="waypoint" /><span><b>Clear your waypoint</b><small>The route goes back to your next step</small></span></>}
    </button>
  );
}
