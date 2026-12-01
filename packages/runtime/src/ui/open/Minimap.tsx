/**
 * The circular minimap. Turns with the camera (north-up when the renderer reports no
 * yaw), zooms out with speed, and shows the streets, the route to the next step or
 * the player's waypoint, markers (pinned ones clamp to the rim) and the wanted search
 * circle. It follows the game every animation frame from the store, like the
 * waypoint, and draws onto one canvas without re-rendering React.
 */
import { useEffect, useRef, type ReactElement } from "react";
import { useHud } from "../context";
import { decodeExplored, mapView, markerPoint, routeGoal, routeTo, paletteFor, type Pt } from "./geo";
import { chunkCanvases, drawGround, drawMarker, drawPlayer, drawRoute, drawSearch, fitCanvas, toScreen, type Cam } from "./mapdraw";
import { markerStyle } from "./markers";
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
      const list = o.markers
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
