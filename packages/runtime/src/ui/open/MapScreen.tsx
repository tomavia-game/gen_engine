/**
 * The map screen (menu "map"). Pan by dragging, zoom with the wheel, pinch or left and
 * right; click or tap a spot to put a waypoint there. Beside it, a list of where to
 * go: the current objective, every mission on offer with who gives it and where, and
 * the places found so far. Focusing an entry centres the map on it; choosing it sets
 * the waypoint, so keyboard and gamepad players get there without a pointer.
 */
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent, type ReactElement } from "react";
import { districtAt, type MapMarker } from "@gen/spec";
import { useHud } from "../context";
import { useMenu, useNavHandler, NAV_ATTR } from "../nav";
import { Glyph } from "../Glyph";
import { UI_ATTR, SCROLL_ATTR } from "../../input/dom";
import { formatDistance } from "../waypoint";
import { decodeExplored, isExplored, chunkGrid, mapView, markerPoint, routeGoal, routeTo, paletteFor, type Pt } from "./geo";
import { chunkCanvases, drawGround, drawLabel, drawMarker, drawPlayer, drawRoute, drawSearch, fitCanvas, toScreen, toWorld, type Cam } from "./mapdraw";
import { MISSION_ICONS, markerStyle } from "./markers";
import { lockMarkers } from "./locks";
import { fleshMarkers, restyleMarkers } from "./fleshMarkers";
import { MarkerBadge, OwIcon } from "./icons";
import { TodoList } from "./flesh/ClarityHud";
import { OpenKey } from "./keys";
import { KIND_LABEL, lawName } from "./missions";
import { ROUTE_COLOR, WAYPOINT_COLOR } from "./Minimap";
import { MenuTabs } from "./Tabs";

const navAttr = { [NAV_ATTR]: "" };
const uiAttr = { [UI_ATTR]: "" };

interface Entry {
  key: string;
  icon: string;
  title: string;
  sub: string;
  at: Pt;
  /** Choosing it clears the player's waypoint instead of setting one (the objective already has a route). */
  follow?: boolean;
}

/** Focus that came from the keyboard or a pad, not a mouse passing over the list. */
const keyFocus = (el: Element) => {
  try {
    return el.matches(":focus-visible");
  } catch {
    return true;
  }
};

const PLACE_ORDER = ["safehouse", "home", "garage", "armory", "shop", "clinic", "workshop", "tower", "lair"];

export function MapScreen({ active }: { active: boolean }): ReactElement {
  const { state, spec, world, send, sound, kind } = useHud();
  const panelRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const o = state.open!;
  const mv = mapView(world, state);
  const area = mv?.area ?? null;
  const pal = paletteFor(spec.look.uiTheme);
  const cam = useRef<{ cx: number; cy: number; scale: number } | null>(null);
  const [tick, setTick] = useState(0);
  const redraw = () => setTick((t) => t + 1);
  const close = () => {
    sound("ui_back");
    send({ type: "menu", menu: "" });
  };

  const regionName = (p: Pt) => (area ? spec.regions.find((r) => r.id === districtAt(area, p.x, p.y))?.name ?? "" : "");

  const entries = useMemo<Entry[]>(() => {
    if (!area) return [];
    const out: Entry[] = [];
    const goal = routeGoal({ ...state, open: { ...o, waypoint: null } }, area);
    if (goal) out.push({ key: "goal", icon: "target", title: goal.label, sub: "Your next step", at: goal.at, follow: true });
    const ms = o.markers.filter((m) => MISSION_ICONS.has(m.icon));
    for (const m of ms) {
      const p = markerPoint(area, m, state.entities);
      if (!p) continue;
      const k = m.icon as keyof typeof KIND_LABEL;
      out.push({ key: m.id, icon: m.icon, title: m.label, sub: [KIND_LABEL[k], regionName(p)].filter(Boolean).join(" · "), at: p });
    }
    const places = o.markers.filter((m) => !MISSION_ICONS.has(m.icon) && markerStyle(m.icon).group === "place" && m.label);
    places.sort((a, b) => {
      const ia = PLACE_ORDER.indexOf(a.icon), ib = PLACE_ORDER.indexOf(b.icon);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.label.localeCompare(b.label);
    });
    for (const m of places.slice(0, 14)) {
      const p = markerPoint(area, m, state.entities);
      if (p) out.push({ key: m.id, icon: m.icon, title: m.label, sub: [markerStyle(m.icon).name, regionName(p)].filter(Boolean).join(" · "), at: p });
    }
    return out;
  }, [area, o.markers, state.guide, state.quests]);

  // Start centred on the player, zoomed to show the neighbourhood.
  useEffect(() => {
    if (!cam.current && mv?.player) {
      cam.current = { cx: mv.player.x, cy: mv.player.y, scale: 0 };
      redraw();
    }
  }, [mv?.player]);

  const limits = (w: number, h: number) => {
    const fit = area ? Math.min(w / area.w, h / area.h) * 0.95 : 1;
    return { min: fit, max: 10 };
  };
  const zoom = (k: number, at?: Pt) => {
    const c = cam.current, el = canvasRef.current;
    if (!c || !el) return;
    const { min, max } = limits(el.clientWidth, el.clientHeight);
    const next = Math.max(min, Math.min(max, c.scale * k));
    if (at) {
      // Keep the point under the cursor where it is.
      const v: Cam = { ...c, rot: 0, w: el.clientWidth, h: el.clientHeight };
      const before = toWorld(v, at.x, at.y);
      const after = toWorld({ ...v, scale: next }, at.x, at.y);
      c.cx += before.x - after.x;
      c.cy += before.y - after.y;
    }
    c.scale = next;
    redraw();
  };
  const centre = (p: Pt) => {
    if (!cam.current) return;
    cam.current.cx = p.x;
    cam.current.cy = p.y;
    redraw();
  };
  const setWaypoint = (p: Pt) => {
    sound("ui_select");
    send({ type: "waypoint", x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 });
  };
  const clearWaypoint = () => {
    sound("ui_back");
    send({ type: "waypoint", x: 0, y: 0, clear: true });
  };

  useMenu(panelRef, { active, onBack: close, onMove: () => sound("ui_move") });
  // Left and right zoom; up, down and confirm stay with the list.
  useNavHandler((n) => {
    if (n === "left" || n === "right") {
      zoom(n === "right" ? 1.35 : 1 / 1.35);
      return true;
    }
    return false;
  }, active);

  // Draw whenever the view, the state or the size changes.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !area || !world || !cam.current) return;
    const { w, h, dpr } = fitCanvas(canvas);
    const c = cam.current;
    if (c.scale <= 0) {
      const { min, max } = limits(w, h);
      c.scale = Math.max(min, Math.min(max, Math.min(w, h) / 160));
    }
    // Keep the world filling the view where it can: no empty sea of nothing past its edge.
    const clampAxis = (v: number, size: number, view: number) => {
      const half = view / 2 / c.scale;
      return size <= half * 2 ? size / 2 : Math.max(half, Math.min(size - half, v));
    };
    c.cx = clampAxis(c.cx, area.w, w);
    c.cy = clampAxis(c.cy, area.h, h);
    const view: Cam = { cx: c.cx, cy: c.cy, scale: c.scale, rot: 0, w, h };
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = pal.dark ? "#070a14" : "#cbbd9e";
    ctx.fillRect(0, 0, w, h);
    const cc = chunkCanvases(area, world, spec, pal);
    if (area.id === state.areaId) cc.sync(o.edits);
    const full = spec.open?.map === "full" || !o.explored;
    const bits = full ? null : decodeExplored(o.explored);
    drawGround(ctx, view, cc, bits, pal.dark ? "rgba(14,18,30,.96)" : "rgba(126,110,86,.92)");

    if (o.wanted?.search && o.wanted.level > 0) drawSearch(ctx, view, o.wanted.search, o.wanted.searching);
    const goal = mv?.player ? routeGoal(state, area) : null;
    if (goal && mv?.player) {
      const water = o.vehicle?.kind === "boat" || o.vehicle?.kind === "hover";
      drawRoute(ctx, view, routeTo(area.open!.roads, mv.player, goal.at, water), goal.own ? WAYPOINT_COLOR : ROUTE_COLOR, 4);
    }
    const list = [...restyleMarkers(o.markers, state), ...lockMarkers(world, spec, state, area), ...fleshMarkers(state, area, bits)]
      .map((m) => ({ m, st: markerStyle(m.icon), p: markerPoint(area, m, state.entities) }))
      .filter((x) => x.p)
      .sort((a, b) => a.st.z - b.st.z);
    const wp = o.waypoint && !o.markers.some((m) => m.icon === "waypoint")
      ? [{ m: { id: "wp", icon: "waypoint", area: area.id, x: o.waypoint.x, y: o.waypoint.y, label: "Your waypoint", pin: true } as MapMarker, st: markerStyle("waypoint"), p: o.waypoint }]
      : [];
    // Discs first (least important underneath), then labels from the most important down,
    // skipping any that would overlap one already placed.
    const shown = [...list, ...wp]
      .map((x) => ({ ...x, s: toScreen(view, x.p!.x, x.p!.y), important: MISSION_ICONS.has(x.m.icon) || x.m.icon === "target" || x.m.icon === "waypoint" }))
      .filter((x) => x.s.x > -20 && x.s.y > -20 && x.s.x < w + 20 && x.s.y < h + 20);
    for (const x of shown) drawMarker(ctx, x.st, x.s.x, x.s.y, x.important ? 10 : 8, x.m.pin);
    const you = mv?.player ? toScreen(view, mv.player.x, mv.player.y) : null;
    if (you && mv) drawPlayer(ctx, you.x, you.y, mv.dir, 9);

    const taken: { l: number; t: number; r: number; b: number }[] = [];
    /** Draw a label at the first of `spots` (centre points) where it overlaps nothing placed yet. */
    const place = (text: string, spots: Pt[], font: string, color: string, force = false) => {
      ctx.font = font;
      const tw = ctx.measureText(text).width + 8, th = 16;
      for (const { x, y } of spots) {
        const box = { l: x - tw / 2, t: y - th / 2, r: x + tw / 2, b: y + th / 2 };
        if (!force && taken.some((o2) => box.l < o2.r && box.r > o2.l && box.t < o2.b && box.b > o2.t)) continue;
        taken.push(box);
        drawLabel(ctx, text, x, y, font, color);
        return;
      }
    };
    /** Below a marker, else above it, else to either side. */
    const around = (x: number, y: number, d: number, text: string, font: string): Pt[] => {
      ctx.font = font;
      const half = ctx.measureText(text).width / 2 + 6;
      return [{ x, y: y + d }, { x, y: y - d }, { x: x + half + d * 0.6, y }, { x: x - half - d * 0.6, y }];
    };
    // Discs count as taken so labels do not cover them.
    for (const x of shown) taken.push({ l: x.s.x - 9, t: x.s.y - 9, r: x.s.x + 9, b: x.s.y + 9 });
    if (you && mv) place(mv.inside ? `You (inside ${mv.inside})` : "You", [{ x: you.x, y: you.y - 18 }], "800 12px system-ui, sans-serif", "#fff", true);
    const byRank = [...shown].sort((a, b) => b.st.z - a.st.z);
    const markerLabels = (important: boolean) => {
      const font = `700 ${important ? 12 : 11}px system-ui, sans-serif`;
      for (const x of byRank) {
        if (x.important !== important || !x.m.label || (!important && c.scale < 3.2)) continue;
        place(x.m.label, around(x.s.x, x.s.y, important ? 20 : 17, x.m.label, font), font, important ? "#fff" : "rgba(255,255,255,.85)");
      }
    };
    markerLabels(true);
    // District names where the player has been, then the names of places where they fit.
    const { size, cols } = chunkGrid(area);
    for (const d of area.open!.districts) {
      const ci = Math.floor(d.center.y / size) * cols + Math.floor(d.center.x / size);
      if (bits && !isExplored(bits, ci)) continue;
      const s = toScreen(view, d.center.x, d.center.y);
      place(d.name.toUpperCase(), [s, { x: s.x, y: s.y + 22 }, { x: s.x, y: s.y - 22 }], `800 ${c.scale < 2.2 ? 13 : 15}px system-ui, sans-serif`, "rgba(255,255,255,.8)");
    }
    markerLabels(false);
  }, [tick, state, area, world, spec, pal, mv?.player?.x, mv?.player?.y]);

  // Redraw on resize.
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => redraw());
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Pointer: drag pans, pinch zooms, a tap without movement sets the waypoint.
  const pointers = useRef(new Map<number, Pt>());
  const drag = useRef<{ moved: number; pinch: number } | null>(null);
  const local = (e: RPointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onDown = (e: RPointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, local(e));
    drag.current = { moved: drag.current?.moved ?? 0, pinch: 0 };
    if (pointers.current.size === 1) drag.current.moved = 0;
  };
  const onMove = (e: RPointerEvent<HTMLCanvasElement>) => {
    const prev = pointers.current.get(e.pointerId);
    const c = cam.current;
    if (!prev || !c || !drag.current) return;
    const p = local(e);
    if (pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const before = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      pointers.current.set(e.pointerId, p);
      const [a2, b2] = [...pointers.current.values()];
      const after = Math.hypot(a2!.x - b2!.x, a2!.y - b2!.y);
      if (before > 0) zoom(after / before, { x: (a2!.x + b2!.x) / 2, y: (a2!.y + b2!.y) / 2 });
      drag.current.moved += 99;
      return;
    }
    pointers.current.set(e.pointerId, p);
    c.cx -= (p.x - prev.x) / c.scale;
    c.cy -= (p.y - prev.y) / c.scale;
    drag.current.moved += Math.abs(p.x - prev.x) + Math.abs(p.y - prev.y);
    redraw();
  };
  const onUp = (e: RPointerEvent<HTMLCanvasElement>) => {
    const p = local(e);
    const was = pointers.current.size;
    pointers.current.delete(e.pointerId);
    const c = cam.current, el = canvasRef.current;
    if (was === 1 && drag.current && drag.current.moved < 8 && c && el) {
      setWaypoint(toWorld({ ...c, rot: 0, w: el.clientWidth, h: el.clientHeight }, p.x, p.y));
    }
    if (!pointers.current.size) drag.current = null;
  };

  const law = lawName(spec);
  const legend = useMemo(() => {
    const seen = new Set<string>(restyleMarkers(o.markers, state).map((m) => m.icon));
    if (world && area && lockMarkers(world, spec, state, area).length) seen.add("locked");
    if (area) for (const m of fleshMarkers(state, area)) seen.add(m.icon);
    if (o.waypoint) seen.add("waypoint");
    return [...seen].filter((i) => i !== "custom").sort((a, b) => markerStyle(b).z - markerStyle(a).z);
  }, [o.markers, o.waypoint]);
  const legendName = (icon: string) => {
    const n = markerStyle(icon).name;
    if (law && icon === "enforcer") return `${law} chasing you`;
    if (law && icon === "station") return `${law} station`;
    return n;
  };

  const district = spec.regions.find((r) => r.id === o.region)?.name ?? "";
  const howTo = kind === "touch"
    ? "Drag to move the map, pinch to zoom, tap a spot to set a waypoint."
    : kind === "gamepad"
      ? "Up and down choose a place, A sets a waypoint there, left and right zoom."
      : "Drag to move, scroll or left and right to zoom, click a spot to set a waypoint.";
  const goalDist = mv?.player && area ? (() => {
    const g = routeGoal(state, area);
    return g ? `${g.label}, ${formatDistance(Math.hypot(g.at.x - mv.player!.x, g.at.y - mv.player!.y))}` : "";
  })() : "";

  return (
    <div className="gx-screen gx-scrim gx-ow-mapwrap" {...uiAttr}>
      <div className="gx-panel gx-modal gx-ow-map" ref={panelRef} role="dialog" aria-label="Map">
        <div className="gx-ow-mapbar">
          <MenuTabs current="map" />
          <div className="gx-ow-where">
            {district ? <span><OwIcon name="pin" />{mv?.inside ? `Inside ${mv.inside}, ${district}` : `You are in ${district}`}</span> : null}
            {goalDist ? <span className="gx-ow-where-goal">Route: {goalDist}</span> : null}
          </div>
          <button type="button" className="gx-btn gx-ow-close" {...navAttr} onClick={close} aria-label="Close the map">
            Close <OpenKey action="map" /><Glyph action="back" />
          </button>
        </div>
        <div className="gx-ow-mapbody">
          <div className="gx-ow-mapview">
            {area ? (
              <canvas ref={canvasRef} className="gx-ow-mapcanvas" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
                onWheel={(e) => { const r = e.currentTarget.getBoundingClientRect(); zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, { x: e.clientX - r.left, y: e.clientY - r.top }); }}
                role="img" aria-label="Map of the world" />
            ) : <p className="gx-ow-nomap">There is no map of this place.</p>}
            <div className="gx-ow-zoom">
              <button type="button" className="gx-btn gx-ow-zbtn" aria-label="Zoom in" onClick={() => zoom(1.35)}><OwIcon name="plus" /></button>
              <button type="button" className="gx-btn gx-ow-zbtn" aria-label="Zoom out" onClick={() => zoom(1 / 1.35)}><OwIcon name="minus" /></button>
              {mv?.player ? <button type="button" className="gx-btn gx-ow-zbtn" aria-label="Centre on you" onClick={() => centre(mv.player!)}><OwIcon name="center" /></button> : null}
            </div>
            <p className="gx-ow-howto">{howTo}</p>
          </div>
          <div className="gx-ow-side">
            <div className="gx-ow-list" {...{ [SCROLL_ATTR]: "" }}>
              {o.waypoint ? (
                <button type="button" className="gx-btn gx-ow-entry is-wp" {...navAttr} onClick={clearWaypoint} onFocus={(ev) => keyFocus(ev.currentTarget) && centre(o.waypoint!)}>
                  <MarkerBadge icon="waypoint" />
                  <span><b>Clear your waypoint</b><small>The route goes back to your next step</small></span>
                </button>
              ) : null}
              {entries.map((e, i) => (
                <button key={e.key} type="button" className={`gx-btn gx-ow-entry${e.follow ? " is-goal" : ""}`} {...navAttr}
                  {...(i === 0 && !o.waypoint ? { "data-gx-autofocus": "" } : {})}
                  onFocus={(ev) => keyFocus(ev.currentTarget) && centre(e.at)}
                  onClick={() => (e.follow ? (o.waypoint ? clearWaypoint() : centre(e.at)) : setWaypoint(e.at))}>
                  <MarkerBadge icon={e.icon} />
                  <span><b>{e.title}</b><small>{e.sub}</small></span>
                </button>
              ))}
              {!entries.length ? <p className="gx-ow-empty">Nothing marked yet. Explore to find places and people with jobs.</p> : null}
              <TodoList max={4} />
            </div>
            <div className="gx-ow-legend" aria-label="Legend">
              <span className="gx-ow-leg"><i className="gx-ow-line" style={{ background: ROUTE_COLOR }} />Route to your next step</span>
              {o.waypoint ? <span className="gx-ow-leg"><i className="gx-ow-line" style={{ background: WAYPOINT_COLOR }} />Route to your waypoint</span> : null}
              {legend.map((icon) => <span key={icon} className="gx-ow-leg"><MarkerBadge icon={icon} />{legendName(icon)}</span>)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
