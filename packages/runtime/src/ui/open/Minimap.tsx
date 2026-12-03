/**
 * The circular minimap. Turns with the camera (north-up when the renderer reports no
 * yaw), zooms out with speed, and shows the streets, the route to the next step or
 * the player's waypoint, markers (pinned ones clamp to the rim) and the wanted search
 * circle. It follows the game every animation frame from the store, like the
 * waypoint, and draws onto one canvas without re-rendering React.
 */
import { useEffect, useRef, type ReactElement } from "react";
import { Tile, type Area, type SimState } from "@gen/spec";
import { useHud } from "../context";
import { decodeExplored, mapView, markerPoint, routeGoal, routeTo, paletteFor, type Pt } from "./geo";
import { chunkCanvases, drawGround, drawLabel, drawMarker, drawPlayer, drawRoute, drawSearch, fitCanvas, toScreen, type Cam } from "./mapdraw";
import { markerStyle } from "./markers";
import { lockMarkers } from "./locks";
import { fleshMarkers, restyleMarkers } from "./fleshMarkers";
import { formatDistance } from "../waypoint";

/** Tiles from the centre to the rim on foot and at full speed. */
const REACH_FOOT = 30;
const REACH_DRIVE = 62;
export const ROUTE_COLOR = "#ffd23f";
export const WAYPOINT_COLOR = "#e879f9";

export interface RouteInfo {
  label: string;
  dist: number;
  own: boolean;
}

/** Memoised route: recomputed when the goal moves or the player has travelled a few tiles. */
export function useRouteMemo() {
  return useRef<{ from: Pt; to: Pt; pts: Pt[]; at: number } | null>(null);
}

export function Minimap({ onRoute }: { onRoute?(r: RouteInfo | null): void }): ReactElement {
  const { store, spec, world, camera } = useHud();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const memo = useRouteMemo();
  const routeCb = useRef(onRoute);
  routeCb.current = onRoute;
  const pal = paletteFor(spec.look.uiTheme);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !world) return;
    let raf = 0;
    let reach = REACH_FOOT;
    let explored = { b64: "", bits: new Uint8Array(0) };
    let lastRoute = "";
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const s = store.getState();
      const o = s.open;
      const mv = o ? mapView(world, s) : null;
      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (!o || !mv || !mv.player || w <= 0) return;
      const room = mv.inside ? world.areas[s.areaId] : undefined;
      if (room) {
        // Inside a building the city outside says nothing about where to go: show the room and its way out.
        const r = drawRoom(ctx, room, s, w, h, camera?.().yaw ?? 0, pal.dark);
        const key = r ? `${r.label}|${formatDistance(r.dist)}|false` : "";
        if (key !== lastRoute) {
          lastRoute = key;
          routeCb.current?.(r ? { label: r.label, dist: r.dist, own: false } : null);
        }
        return;
      }
      const cc = chunkCanvases(mv.area, world, spec, pal);
      if (mv.area.id === s.areaId) cc.sync(o.edits);
      if (explored.b64 !== o.explored) explored = { b64: o.explored, bits: decodeExplored(o.explored) };
      const fog = spec.open?.map === "full" || !o.explored ? null : explored.bits;
      // Zoom out smoothly with speed so a car sees far enough ahead to turn in time.
      const speedK = o.vehicle && o.vehicle.maxSpeed > 0 ? Math.min(1, Math.abs(o.vehicle.speed) / o.vehicle.maxSpeed) : 0;
      const want = o.vehicle ? REACH_FOOT + (REACH_DRIVE - REACH_FOOT) * (0.45 + 0.55 * speedK) : REACH_FOOT;
      reach += (want - reach) * 0.06;
      const yaw = camera?.().yaw ?? 0;
      const cam: Cam = { cx: mv.player.x, cy: mv.player.y, scale: w / 2 / reach, rot: -yaw, w, h };

      ctx.save();
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = pal.dark ? "#0b1020" : "#d9ccb0";
      ctx.fillRect(0, 0, w, h);
      drawGround(ctx, cam, cc, fog, pal.dark ? "rgba(8,10,18,.92)" : "rgba(120,104,80,.85)");

      const ws = o.wanted?.search;
      if (ws && o.wanted && o.wanted.level > 0) drawSearch(ctx, cam, ws, o.wanted.searching && Math.floor(performance.now() / 450) % 2 === 0);

      // Route: recompute when the goal or the nearest stretch of road changes.
      const goal = routeGoal(s, mv.area);
      let info: RouteInfo | null = null;
      if (goal) {
        const m = memo.current;
        const now = performance.now();
        const water = o.vehicle?.kind === "boat" || o.vehicle?.kind === "hover";
        if (!m || Math.hypot(m.to.x - goal.at.x, m.to.y - goal.at.y) > 1 || Math.hypot(m.from.x - mv.player.x, m.from.y - mv.player.y) > 5 || now - m.at > 1500) {
          memo.current = { from: { ...mv.player }, to: { ...goal.at }, pts: routeTo(mv.area.open!.roads, mv.player, goal.at, water), at: now };
        }
        const pts = [mv.player, ...memo.current!.pts.slice(1)];
        drawRoute(ctx, cam, pts, goal.own ? WAYPOINT_COLOR : ROUTE_COLOR, 3.5);
        // Straight-line, like the on-screen marker, so the two never disagree.
        info = { label: goal.label, dist: Math.hypot(goal.at.x - mv.player.x, goal.at.y - mv.player.y), own: goal.own };
      }
      const key = info ? `${info.label}|${formatDistance(info.dist)}|${info.own}` : "";
      if (key !== lastRoute) {
        lastRoute = key;
        routeCb.current?.(info);
      }

      // Markers, least important first; pinned ones (target, waypoint) clamp to the rim.
      const rim = w / 2 - 10;
      const list = [...restyleMarkers(o.markers, s), ...lockMarkers(world, spec, s, mv.area), ...fleshMarkers(s, mv.area, fog)]
        .map((m) => ({ m, st: markerStyle(m.icon), p: markerPoint(mv.area, m, s.entities) }))
        .filter((x) => x.p)
        .sort((a, b) => a.st.z - b.st.z);
      if (o.waypoint && !o.markers.some((m) => m.icon === "waypoint")) list.push({ m: { id: "wp", icon: "waypoint", area: mv.area.id, x: o.waypoint.x, y: o.waypoint.y, label: "", pin: true }, st: markerStyle("waypoint"), p: o.waypoint });
      for (const { m, st, p } of list) {
        let sp = toScreen(cam, p!.x, p!.y);
        const dx = sp.x - w / 2, dy = sp.y - h / 2, d = Math.hypot(dx, dy);
        if (d > rim) {
          if (!m.pin) continue;
          sp = { x: w / 2 + (dx / d) * rim, y: h / 2 + (dy / d) * rim };
        }
        drawMarker(ctx, st, sp.x, sp.y, m.pin ? 7.5 : 6.5, m.pin);
      }
      drawPlayer(ctx, w / 2, h / 2, mv.dir + cam.rot, 7);

      // North on the rim.
      const n = toScreen(cam, cam.cx, cam.cy - 1000);
      const nd = Math.hypot(n.x - w / 2, n.y - h / 2) || 1;
      const nx = w / 2 + ((n.x - w / 2) / nd) * (w / 2 - 8), ny = h / 2 + ((n.y - h / 2) / nd) * (h / 2 - 8);
      ctx.restore();
      ctx.save();
      ctx.font = "800 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.beginPath();
      ctx.arc(nx, ny, 8, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(10,12,20,.85)";
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.fillText("N", nx, ny + 0.5);
      ctx.restore();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [store, spec, world, camera, pal, memo]);

  return <canvas ref={canvasRef} className="gx-ow-minimap-canvas" aria-hidden />;
}

/**
 * The minimap inside an interior: the room's floor and walls fitted to the circle, the door out
 * in gold with an arrow and "Way out", markers in the room, and the player. Returns the route
 * readout: the door when the next target is outside, else the target in the room.
 */
function drawRoom(ctx: CanvasRenderingContext2D, room: Area, s: SimState, w: number, h: number, yaw: number, dark: boolean): { label: string; dist: number } | null {
  const me = s.entities.find((e) => e.id === s.player.entity);
  // Bounds of the walkable part, so a big solid margin does not shrink the room.
  let x0 = room.w, y0 = room.h, x1 = 0, y1 = 0;
  for (let y = 0; y < room.h; y++)
    for (let x = 0; x < room.w; x++)
      if (room.tiles[y * room.w + x] !== Tile.Solid) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x + 1);
        y1 = Math.max(y1, y + 1);
      }
  if (x1 <= x0) return null;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const span = Math.hypot(x1 - x0, y1 - y0) + 2;
  const cam: Cam = { cx, cy, scale: (w * 0.92) / span, rot: -yaw, w, h };
  ctx.save();
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = dark ? "#0b1020" : "#3a3328";
  ctx.fillRect(0, 0, w, h);
  ctx.translate(w / 2, h / 2);
  ctx.rotate(cam.rot);
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-cx, -cy);
  for (let y = Math.max(0, y0 - 1); y < Math.min(room.h, y1 + 1); y++)
    for (let x = Math.max(0, x0 - 1); x < Math.min(room.w, x1 + 1); x++) {
      const t = room.tiles[y * room.w + x];
      ctx.fillStyle = t === Tile.Solid ? (dark ? "#39405a" : "#6b5d4a") : dark ? "#cfd6e6" : "#e8dcc2";
      ctx.fillRect(x - 0.02, y - 0.02, 1.04, 1.04);
    }
  ctx.restore();
  // The way out: every exit to another area, in gold, with an arrow pointing out of the room.
  const exits = room.exits.filter((e) => e.toArea !== room.id);
  const target = s.guide?.target;
  const out = !target || target.area !== room.id;
  let best: { label: string; dist: number } | null = null;
  for (const e of exits) {
    const ex = e.rect.x + e.rect.w / 2, ey = e.rect.y + e.rect.h / 2;
    const a = toScreen(cam, e.rect.x, e.rect.y), b = toScreen(cam, e.rect.x + e.rect.w, e.rect.y + e.rect.h);
    ctx.save();
    ctx.fillStyle = "#ffd23f";
    ctx.strokeStyle = "rgba(0,0,0,.6)";
    ctx.lineWidth = 1.5;
    const rx = Math.min(a.x, b.x), ry = Math.min(a.y, b.y);
    const rw = Math.max(6, Math.abs(b.x - a.x)), rh = Math.max(6, Math.abs(b.y - a.y));
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.restore();
    // Arrow from the room's middle through the door.
    const p = toScreen(cam, ex, ey), c = toScreen(cam, cx, cy);
    const ang = Math.atan2(p.y - c.y, p.x - c.x);
    ctx.save();
    ctx.translate(p.x - Math.cos(ang) * 14, p.y - Math.sin(ang) * 14);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-5, -6);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fillStyle = "#ffd23f";
    ctx.strokeStyle = "rgba(0,0,0,.7)";
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    if (out && me) {
      const d = Math.hypot(ex - me.x, ey - me.y);
      if (!best || d < best.dist) best = { label: "Way out", dist: d };
    }
  }
  if (out && best && exits.length) {
    const e = exits[0]!;
    const p = toScreen(cam, e.rect.x + e.rect.w / 2, e.rect.y + e.rect.h / 2);
    drawLabel(ctx, "Way out", Math.max(34, Math.min(w - 34, p.x)), Math.max(12, Math.min(h - 12, p.y + (p.y > h / 2 ? -16 : 16))), "800 11px system-ui, sans-serif", "#ffd23f");
  }
  // Markers and the target in the room.
  for (const m of s.open?.markers ?? []) {
    if (m.area !== room.id) continue;
    const p = toScreen(cam, m.x, m.y);
    drawMarker(ctx, markerStyle(m.icon), p.x, p.y, 6.5, m.pin);
  }
  if (!out && target && me) {
    const p = toScreen(cam, target.x, target.y);
    drawMarker(ctx, markerStyle("target"), p.x, p.y, 7.5, true);
    best = { label: target.label || "Target", dist: Math.hypot(target.x - me.x, target.y - me.y) };
  }
  if (me) {
    const p = toScreen(cam, me.x, me.y);
    drawPlayer(ctx, p.x, p.y, (me.dir ?? -Math.PI / 2) + cam.rot, 7);
  }
  return best;
}
