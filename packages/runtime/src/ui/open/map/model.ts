import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent, type RefObject, type WheelEvent as RWheelEvent } from "react";
import { districtAt, type Area, type GameSpec, type OpenView, type SimState } from "@gen/spec";
import { useHud } from "../../context";
import type { InputKind } from "../../../contracts";
import { formatDistance } from "../../waypoint";
import { mapView, markerPoint, paletteFor, routeGoal, type MapView, type Pt } from "../geo";
import { fitCanvas, toScreen, toWorld, type Cam } from "../mapdraw";
import { MISSION_ICONS, markerName, markerStyle } from "../markers";
import { lockMarkers } from "../locks";
import { fleshMarkers, restyleMarkers } from "../fleshMarkers";
import { KIND_LABEL, lawName } from "../missions";
import { drawMap } from "./ink";
import type { MapInk } from "./inks";

export interface MapItem {
  key: string;
  icon: string;
  title: string;
  sub: string;
  at: Pt;
  follow?: boolean;
  dist: number | null;
  bearing: number | null;
}

export interface MapModel {
  active: boolean;
  kind: InputKind;
  spec: GameSpec;
  state: SimState;
  open: OpenView;
  area: Area | null;
  mv: MapView | null;
  items: MapItem[];
  legend: { icon: string; name: string }[];
  district: string;
  where: string;
  route: string;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  canvasProps: {
    onPointerDown(e: RPointerEvent<HTMLCanvasElement>): void;
    onPointerMove(e: RPointerEvent<HTMLCanvasElement>): void;
    onPointerUp(e: RPointerEvent<HTMLCanvasElement>): void;
    onPointerCancel(e: RPointerEvent<HTMLCanvasElement>): void;
    onWheel(e: RWheelEvent<HTMLCanvasElement>): void;
  };
  tick: number;
  zoom(k: number, at?: Pt): void;
  pan(dx: number, dy: number): void;
  centre(p: Pt): void;
  frame(a: Pt, b: Pt): void;
  project(p: Pt): Pt | null;
  unproject(p: Pt): Pt | null;
  reach(): number;
  placeAt(p: Pt): string;
  scale(): number;
  setWaypoint(p: Pt): void;
  clearWaypoint(): void;
  choose(item: MapItem): void;
  close(): void;
  setFocus(p: Pt | null): void;
  sound(name: string): void;
}

export interface MapViewProps {
  active: boolean;
  ink: MapInk;
}

export interface MapOptions {
  active: boolean;
  ink: MapInk;
  tap?(world: Pt, screen: Pt): void;
  cover?: boolean;
}

const PLACE_ORDER = ["safehouse", "home", "garage", "armory", "shop", "clinic", "workshop", "tower", "lair"];
const DEG = 180 / Math.PI;

export const keyFocus = (el: Element): boolean => {
  try {
    return el.matches(":focus-visible");
  } catch {
    return true;
  }
};

export function bearingText(deg: number | null): string {
  return deg === null ? "" : String(Math.round(((deg % 360) + 360) % 360) % 360).padStart(3, "0");
}

export function useMapModel(opts: MapOptions): MapModel {
  const { state, spec, world, send, sound, kind } = useHud();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const o = state.open!;
  const mv = mapView(world, state);
  const area = mv?.area ?? null;
  const pal = paletteFor(spec.look.uiTheme);
  const cam = useRef<{ cx: number; cy: number; scale: number } | null>(null);
  const focus = useRef<Pt | null>(null);
  const [tick, setTick] = useState(0);
  const redraw = () => setTick((t) => t + 1);
  const close = () => {
    sound("ui_back");
    send({ type: "menu", menu: "" });
  };

  const regionName = (p: Pt) => (area ? spec.regions.find((r) => r.id === districtAt(area, p.x, p.y))?.name ?? "" : "");
  const me = mv?.player ?? null;
  const measured = (p: Pt) => ({
    dist: me ? Math.hypot(p.x - me.x, p.y - me.y) : null,
    bearing: me ? Math.atan2(p.x - me.x, -(p.y - me.y)) * DEG : null,
  });

  const items = useMemo<MapItem[]>(() => {
    if (!area) return [];
    const out: MapItem[] = [];
    const goal = routeGoal({ ...state, open: { ...o, waypoint: null } }, area);
    if (goal) out.push({ key: "goal", icon: "target", title: goal.label, sub: "Your next step", at: goal.at, follow: true, ...measured(goal.at) });
    const ms = o.markers.filter((m) => MISSION_ICONS.has(m.icon));
    for (const m of ms) {
      const p = markerPoint(area, m, state.entities);
      if (!p) continue;
      const k = m.icon as keyof typeof KIND_LABEL;
      out.push({ key: m.id, icon: m.icon, title: m.label, sub: [KIND_LABEL[k], regionName(p)].filter(Boolean).join(" · "), at: p, ...measured(p) });
    }
    const places = o.markers.filter((m) => !MISSION_ICONS.has(m.icon) && markerStyle(m.icon).group === "place" && m.label);
    places.sort((a, b) => {
      const ia = PLACE_ORDER.indexOf(a.icon), ib = PLACE_ORDER.indexOf(b.icon);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.label.localeCompare(b.label);
    });
    for (const m of places.slice(0, 14)) {
      const p = markerPoint(area, m, state.entities);
      if (p) out.push({ key: m.id, icon: m.icon, title: m.label, sub: [markerName(m.icon, lawName(spec)), regionName(p)].filter(Boolean).join(" · "), at: p, ...measured(p) });
    }
    return out;
  }, [area, o.markers, state.guide, state.quests, me?.x, me?.y]);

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
  const pan = (dx: number, dy: number) => {
    const c = cam.current, el = canvasRef.current;
    if (!c || !el || c.scale <= 0) return;
    c.cx += (dx * el.clientWidth) / c.scale;
    c.cy += (dy * el.clientHeight) / c.scale;
    redraw();
  };
  const frame = (a: Pt, b: Pt) => {
    const c = cam.current, el = canvasRef.current;
    if (!c || !el) return;
    const { min, max } = limits(el.clientWidth, el.clientHeight);
    const span = Math.max(8, Math.hypot(a.x - b.x, a.y - b.y));
    const fit = (Math.min(el.clientWidth, el.clientHeight) * 0.78) / span;
    c.scale = Math.max(min, Math.min(max, Math.min(c.scale > 0 ? c.scale : fit, fit)));
    c.cx = (a.x + b.x) / 2;
    c.cy = (a.y + b.y) / 2;
    redraw();
  };
  const viewOf = (): Cam | null => {
    const c = cam.current, el = canvasRef.current;
    return c && el && c.scale > 0 ? { ...c, rot: 0, w: el.clientWidth, h: el.clientHeight } : null;
  };
  const project = (p: Pt) => {
    const v = viewOf();
    return v ? toScreen(v, p.x, p.y) : null;
  };
  const unproject = (p: Pt) => {
    const v = viewOf();
    return v ? toWorld(v, p.x, p.y) : null;
  };
  const reach = () => {
    const v = viewOf();
    return v ? Math.min(v.w, v.h) / 2 / v.scale : 0;
  };
  const setWaypoint = (p: Pt) => {
    sound("ui_select");
    send({ type: "waypoint", x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 });
  };
  const clearWaypoint = () => {
    sound("ui_back");
    send({ type: "waypoint", x: 0, y: 0, clear: true });
  };
  const choose = (item: MapItem) => {
    if (!item.follow) setWaypoint(item.at);
    else if (o.waypoint) clearWaypoint();
    else centre(item.at);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !area || !world || !cam.current) return;
    const { w, h, dpr } = fitCanvas(canvas);
    if (w <= 0 || h <= 0) return;
    const c = cam.current;
    if (c.scale <= 0) {
      const { min, max } = limits(w, h);
      const fill = opts.cover ? Math.max(w / area.w, h / area.h) : 0;
      c.scale = Math.max(min, Math.min(max, Math.max(fill, Math.min(w, h) / 160)));
      redraw();
    }
    const clampAxis = (v: number, size: number, view: number) => {
      const half = view / 2 / c.scale;
      return size <= half * 2 ? size / 2 : Math.max(half, Math.min(size - half, v));
    };
    c.cx = clampAxis(c.cx, area.w, w);
    c.cy = clampAxis(c.cy, area.h, h);
    const style = typeof getComputedStyle === "function" ? getComputedStyle(canvas) : null;
    drawMap({
      ctx, dpr, area, world, spec, state, pal, mv, ink: opts.ink, view: { cx: c.cx, cy: c.cy, scale: c.scale, rot: 0, w, h },
      family: style?.fontFamily ?? "", accent: style?.getPropertyValue("--gk-accent").trim() || "#ffd23f", focus: focus.current,
    });
  }, [tick, state, area, world, spec, pal, mv?.player?.x, mv?.player?.y, opts.ink]);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => redraw());
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pointers = useRef(new Map<number, Pt>());
  const drag = useRef<{ moved: number; pinch: number } | null>(null);
  const local = (e: RPointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onPointerDown = (e: RPointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, local(e));
    drag.current = { moved: drag.current?.moved ?? 0, pinch: 0 };
    if (pointers.current.size === 1) drag.current.moved = 0;
  };
  const onPointerMove = (e: RPointerEvent<HTMLCanvasElement>) => {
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
  const onPointerUp = (e: RPointerEvent<HTMLCanvasElement>) => {
    const p = local(e);
    const was = pointers.current.size;
    pointers.current.delete(e.pointerId);
    const c = cam.current, el = canvasRef.current;
    if (was === 1 && drag.current && drag.current.moved < 8 && c && el) {
      const at = toWorld({ ...c, rot: 0, w: el.clientWidth, h: el.clientHeight }, p.x, p.y);
      if (opts.tap) opts.tap(at, p);
      else setWaypoint(at);
    }
    if (!pointers.current.size) drag.current = null;
  };
  const onWheel = (e: RWheelEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, { x: e.clientX - r.left, y: e.clientY - r.top });
  };

  const law = lawName(spec);
  const legend = useMemo(() => {
    const seen = new Set<string>(restyleMarkers(o.markers, state).map((m) => m.icon));
    if (world && area && lockMarkers(world, spec, state, area).length) seen.add("locked");
    if (area) for (const m of fleshMarkers(state, area)) seen.add(m.icon);
    if (o.waypoint) seen.add("waypoint");
    return [...seen].filter((i) => i !== "custom").sort((a, b) => markerStyle(b).z - markerStyle(a).z).map((icon) => ({ icon, name: markerName(icon, law) }));
  }, [o.markers, o.waypoint]);

  const district = spec.regions.find((r) => r.id === o.region)?.name ?? "";
  const where = district ? (mv?.inside ? `Inside ${mv.inside}, ${district}` : `You are in ${district}`) : "";
  const route = mv?.player && area ? (() => {
    const g = routeGoal(state, area);
    return g ? `${g.label}, ${formatDistance(Math.hypot(g.at.x - mv.player!.x, g.at.y - mv.player!.y))}` : "";
  })() : "";

  return {
    active: opts.active, kind, spec, state, open: o, area, mv, items, legend, district, where, route, canvasRef, tick,
    canvasProps: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onWheel },
    zoom, pan, centre, frame, project, unproject, reach, placeAt: regionName, scale: () => cam.current?.scale ?? 0, setWaypoint, clearWaypoint, choose, close,
    setFocus: (p) => {
      focus.current = p;
      redraw();
    },
    sound,
  };
}
