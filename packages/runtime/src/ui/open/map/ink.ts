import type { Area, BuiltWorld, GameSpec, MapMarker, SimState } from "@gen/spec";
import { chunkGrid, decodeExplored, isExplored, markerPoint, routeGoal, routeTo, type MapPalette, type MapView, type Pt } from "../geo";
import { chunkCanvases, drawGround, drawLabel, drawMarker, drawPlayer, drawRoute, drawSearch, toScreen, type Cam } from "../mapdraw";
import { MISSION_ICONS, markerStyle } from "../markers";
import { lockMarkers } from "../locks";
import { fleshMarkers, restyleMarkers } from "../fleshMarkers";
import { ROUTE_COLOR, WAYPOINT_COLOR } from "../Minimap";
import type { MapInk } from "./inks";

export interface MapScene {
  ctx: CanvasRenderingContext2D;
  view: Cam;
  dpr: number;
  area: Area;
  world: BuiltWorld;
  spec: GameSpec;
  state: SimState;
  pal: MapPalette;
  mv: MapView | null;
  ink: MapInk;
  family: string;
  accent: string;
  focus: Pt | null;
}

const scratch = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();

function coarseGround(s: MapScene, bits: Uint8Array | null, fog: string, k: number): void {
  const { ctx, view } = s;
  const owner = ctx.canvas;
  let off = scratch.get(owner);
  if (!off) scratch.set(owner, (off = document.createElement("canvas")));
  const w = Math.max(1, Math.ceil(view.w / k)), h = Math.max(1, Math.ceil(view.h / k));
  if (off.width !== w || off.height !== h) {
    off.width = w;
    off.height = h;
  }
  const o = off.getContext("2d");
  if (!o) return;
  o.setTransform(1, 0, 0, 1, 0, 0);
  o.clearRect(0, 0, w, h);
  const cc = chunkCanvases(s.area, s.world, s.spec, s.pal);
  drawGround(o, { ...view, scale: view.scale / k, w, h }, cc, bits, fog);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(off, 0, 0, w, h, 0, 0, w * k, h * k);
  ctx.restore();
}

function rings(s: MapScene, at: Pt | null): void {
  const { ctx, view } = s;
  const cx = view.w / 2, cy = view.h / 2, r = Math.min(view.w, view.h) / 2;
  ctx.save();
  ctx.strokeStyle = s.accent;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.34;
  for (const k of [0.25, 0.5, 0.75]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * k, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cx - r, cy);
  ctx.lineTo(cx + r, cy);
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx, cy + r);
  ctx.stroke();
  ctx.globalAlpha = 0.8;
  for (let d = 0; d < 360; d += 10) {
    const a = (d * Math.PI) / 180, len = d % 30 === 0 ? 9 : 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(a) * (r - 1), cy - Math.cos(a) * (r - 1));
    ctx.lineTo(cx + Math.sin(a) * (r - 1 - len), cy - Math.cos(a) * (r - 1 - len));
    ctx.stroke();
  }
  if (at && s.mv?.player) {
    const a = toScreen(view, s.mv.player.x, s.mv.player.y), b = toScreen(view, at.x, at.y);
    ctx.globalAlpha = 0.9;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
}

function gridLines(s: MapScene, cell: number): void {
  const { ctx, view } = s;
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,.07)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = cell; x < view.w; x += cell) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, view.h);
  }
  for (let y = cell; y < view.h; y += cell) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(view.w, y + 0.5);
  }
  ctx.stroke();
  ctx.restore();
}

export function drawMap(s: MapScene): void {
  const { ctx, view, area, world, spec, state, pal, mv, ink } = s;
  const o = state.open!;
  const { w, h } = view;
  const tone = pal.dark ? 0 : 1;
  ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
  ctx.fillStyle = ink.back[tone];
  ctx.fillRect(0, 0, w, h);
  const cc = chunkCanvases(area, world, spec, pal);
  if (area.id === state.areaId) cc.sync(o.edits);
  const full = spec.open?.map === "full" || !o.explored;
  const bits = full ? null : decodeExplored(o.explored);
  if (ink.coarse) coarseGround(s, bits, ink.fog[tone], ink.coarse);
  else drawGround(ctx, view, cc, bits, ink.fog[tone]);
  for (const wash of ink.wash ?? []) {
    ctx.save();
    ctx.globalCompositeOperation = wash.mode;
    ctx.globalAlpha = wash.alpha ?? 1;
    ctx.fillStyle = wash.color === "accent" ? s.accent : wash.color;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  if (ink.grid) gridLines(s, ink.grid);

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
  const shown = [...list, ...wp]
    .map((x) => ({ ...x, s: toScreen(view, x.p!.x, x.p!.y), important: MISSION_ICONS.has(x.m.icon) || x.m.icon === "target" || x.m.icon === "waypoint" }))
    .filter((x) => x.s.x > -20 && x.s.y > -20 && x.s.x < w + 20 && x.s.y < h + 20);
  for (const x of shown) drawMarker(ctx, x.st, x.s.x, x.s.y, x.important ? 10 : 8, x.m.pin, ink.marker);
  const you = mv?.player ? toScreen(view, mv.player.x, mv.player.y) : null;
  if (you && mv) drawPlayer(ctx, you.x, you.y, mv.dir, 9);

  const family = ink.ownFont && s.family ? s.family : "system-ui, sans-serif";
  const text = (t: string) => (ink.caps ? t.toUpperCase() : t);
  const inkColor = ink.labelInk ?? "#fff";
  const soft = ink.labelInk ?? "rgba(255,255,255,.85)";
  const taken: { l: number; t: number; r: number; b: number }[] = [];
  const place = (label: string, spots: Pt[], font: string, color: string, force = false) => {
    ctx.font = font;
    const tw = ctx.measureText(label).width + 8, th = 16;
    for (const { x, y } of spots) {
      const box = { l: x - tw / 2, t: y - th / 2, r: x + tw / 2, b: y + th / 2 };
      if (!force && taken.some((o2) => box.l < o2.r && box.r > o2.l && box.t < o2.b && box.b > o2.t)) continue;
      taken.push(box);
      drawLabel(ctx, label, x, y, font, color, ink.labelEdge);
      return;
    }
  };
  const around = (x: number, y: number, d: number, label: string, font: string): Pt[] => {
    ctx.font = font;
    const half = ctx.measureText(label).width / 2 + 6;
    return [{ x, y: y + d }, { x, y: y - d }, { x: x + half + d * 0.6, y }, { x: x - half - d * 0.6, y }];
  };
  for (const x of shown) taken.push({ l: x.s.x - 9, t: x.s.y - 9, r: x.s.x + 9, b: x.s.y + 9 });
  if (you && mv) place(text(mv.inside ? `You (inside ${mv.inside})` : "You"), [{ x: you.x, y: you.y - 18 }], `800 12px ${family}`, inkColor, true);
  const byRank = [...shown].sort((a, b) => b.st.z - a.st.z);
  const markerLabels = (important: boolean) => {
    const font = `700 ${important ? 12 : 11}px ${family}`;
    for (const x of byRank) {
      if (x.important !== important || !x.m.label || (!important && view.scale < 3.2)) continue;
      const label = text(x.m.label);
      place(label, around(x.s.x, x.s.y, important ? 20 : 17, label, font), font, important ? inkColor : soft);
    }
  };
  markerLabels(true);
  const { size, cols } = chunkGrid(area);
  for (const d of area.open!.districts) {
    const ci = Math.floor(d.center.y / size) * cols + Math.floor(d.center.x / size);
    if (bits && !isExplored(bits, ci)) continue;
    const at = toScreen(view, d.center.x, d.center.y);
    place(d.name.toUpperCase(), [at, { x: at.x, y: at.y + 22 }, { x: at.x, y: at.y - 22 }], `800 ${view.scale < 2.2 ? 13 : 15}px ${family}`, ink.labelInk ?? "rgba(255,255,255,.8)");
  }
  if (ink.labels === "all") markerLabels(false);
  if (ink.rings) rings(s, s.focus);
}
