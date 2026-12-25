import { Stuff } from "@gen/spec";
import type { Entity } from "../../entity";
import { Team } from "../../entity";
import type { Game } from "../../game";
import type { StuffField } from "./field";
import { flyGlob, touchDisc } from "./pour";
import { TOUCH_OF, touch } from "./react";

export function contacts(g: Game, f: StuffField | null): void {
  const list = g.d.state.entities as Entity[];
  const n = list.length;
  for (let k = 0; k < n; k++) {
    const e = list[k]!;
    if (e.kind === "projectile" && e.proj) {
      if (e.ai.pour) flyGlob(g, f, e);
      else if (f) shot(g, f, e);
    } else if (f && e.kind === "zone" && e.zone && !e.gone) zone(g, f, e);
  }
  if (f) swing(g, f);
}

function shot(g: Game, f: StuffField, e: Entity): void {
  const p = e.proj!;
  const y = g.side ? e.y - p.r : e.y;
  const x = Math.floor(e.x);
  const cy = Math.floor(y);
  if (x < 0 || cy < 0 || x >= f.w || cy >= f.h) return;
  const i = cy * f.w + x;
  if (p.element === "none" && p.team === Team.Player && (f.burning(i) || throughTorch(g, e, y))) {
    p.element = e.element = "fire";
    e.light = 1.5;
  }
  const what = TOUCH_OF[p.element];
  if (!what) return;
  if (p.team === Team.Player) f.mine = true;
  if (e.gone) touchDisc(g, f, e.x, y, 0.6, what);
  else if (e.z < 0.6 && f.kind[i] !== Stuff.None) touch(g, f, i, what);
}

function throughTorch(g: Game, e: Entity, y: number): boolean {
  for (const t of g.spatial.query(e.x - 1, y - 1, e.x + 1, y + 1, g.q3)) {
    if (t.variant !== "torch" || !t.obj?.lit || t.gone) continue;
    if (Math.abs(t.x - e.x) < 0.6 && Math.abs((g.side ? t.y - t.h / 2 : t.y) - y) < 0.8) return true;
  }
  return false;
}

function zone(g: Game, f: StuffField, e: Entity): void {
  const z = e.zone!;
  if (e.ai.stuffed && (z.period <= 0 || (g.d.state.tick + e.id) % 20 !== 0)) return;
  e.ai.stuffed = true;
  const what = TOUCH_OF[z.element] ?? (e.variant === "explosion" ? "fire" : undefined);
  if (!what) return;
  if (z.team === Team.Player) f.mine = true;
  touchDisc(g, f, e.x, g.side ? e.y - z.r : e.y, z.r, what);
}

function swing(g: Game, f: StuffField): void {
  const s = g.d.pl.swing;
  const what = s ? TOUCH_OF[s.element] : undefined;
  if (!s || !what) return;
  const p = g.player;
  const y = g.side ? p.y - p.h * 0.55 : p.y;
  f.mine = true;
  touchDisc(g, f, p.x + Math.cos(s.dir) * s.reach * 0.7, y + Math.sin(s.dir) * s.reach * 0.7, Math.max(0.5, s.reach * 0.45), what);
}
