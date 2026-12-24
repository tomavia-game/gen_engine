import { Button, Flag, STORY, type StealthView, type WatcherView } from "@gen/spec";
import { setFlag, Team, type Entity } from "../../entity";
import type { Game } from "../../game";
import { MASK } from "../../world/grid";
import { isDriving } from "../core";
import { factionOf, lawFaction } from "../crime/factions";
import { questDef } from "../missions/data";
import { story } from "./data";

const HALF_CONE = (STORY.sightCone / 2) * (Math.PI / 180);

export function sneakInput(g: Game): void {
  const d = story(g);
  const on = g.has("sneak") && g.held(Button.Sneak) && !g.held(Button.Dash) && !isDriving(g) && g.player.alive;
  d.sneaking = on;
  setFlag(g.player, Flag.Sneaking, on);
  if (on) g.input = { ...g.input, moveX: g.input.moveX * STORY.sneakSpeed, moveY: g.input.moveY * STORY.sneakSpeed };
}

export function isSneaking(g: Game): boolean {
  return (g.player.flags & Flag.Sneaking) !== 0;
}

export function noticeDistance(g: Game, base: number): number {
  return isSneaking(g) ? base * STORY.sneakSight : base;
}

export function lookDir(g: Game, e: Entity): number {
  if (e.kind === "vehicle") return e.dir;
  const sp2 = e.vx * e.vx + e.vy * e.vy;
  if (sp2 > 0.09) {
    e.ai.owLook = Math.atan2(e.vy, e.vx);
    return e.ai.owLook as number;
  }
  if (e.ai.owLook === undefined) e.ai.owLook = (e.id * 2.39996) % (Math.PI * 2);
  return (e.ai.owLook as number) + STORY.sweep * Math.sin(g.d.playTime * 0.8 + e.id);
}

export const sightRange = (g: Game): number => noticeDistance(g, STORY.sight);

const angleGap = (a: number, b: number): number => {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
};

export function watcherSees(g: Game, e: Entity, x: number, y: number, sneaking = isSneaking(g)): number {
  const range = sneaking ? STORY.sight * STORY.sneakSight : STORY.sight;
  const dx = x - e.x;
  const dy = y - e.y;
  const d2 = dx * dx + dy * dy;
  if (d2 > range * range) return -1;
  const d = Math.sqrt(d2);
  const heard = !sneaking && d <= STORY.hear;
  if (!heard && angleGap(Math.atan2(dy, dx), lookDir(g, e)) > HALF_CONE) return -1;
  return g.grid.los(e.x, e.y, x, y, MASK.projectile) ? d : -1;
}

export function playerHidden(g: Game): boolean {
  const p = g.player;
  for (const w of watchers(g, null)) if (watcherSees(g, w, p.x, p.y) >= 0) return false;
  return true;
}

const crewedPursuer = (e: Entity) => e.kind === "vehicle" && e.alive && !e.gone && !!e.ai.owPur && !!(e.ai.crew as string[] | undefined)?.length;

export function watchers(g: Game, factions: ReadonlySet<string> | null, out: Entity[] = []): Entity[] {
  out.length = 0;
  if (!g.area.open || !g.player.alive) return out;
  const law = lawFaction(g)?.id ?? "";
  const hunted = (g.d.state.open?.wanted?.level ?? 0) > 0;
  for (const e of g.d.state.entities as Entity[]) {
    if (e.gone || !e.alive) continue;
    if (e.kind === "vehicle") {
      if (crewedPursuer(e) && (factions ? factions.has(law) : hunted)) out.push(e);
      continue;
    }
    if (e.kind !== "enemy") continue;
    const fac = factionOf(g, e);
    if (factions) {
      if (!factions.has(fac)) continue;
      if (fac !== law && e.ai.owNeu) continue;
    } else if (fac === law ? !hunted : e.team !== Team.Hostile || e.ai.owNeu) continue;
    out.push(e);
  }
  return out;
}

export function spottedFactions(g: Game): Set<string> {
  const out = new Set<string>();
  for (const q of g.d.quests) {
    if (q.state !== "active") continue;
    for (const f of questDef(g, q.id)?.stages[q.stage]?.fail ?? []) if (f.kind === "spotted") out.add(f.ref);
  }
  return out;
}

export function tailActive(g: Game): boolean {
  return g.d.quests.some((q) => q.state === "active" && questDef(g, q.id)?.stages[q.stage]?.objective.type === "tail");
}

let probe: ((g: Game, faction: string) => boolean) | null = null;
export function setStealthProbe(fn: ((g: Game, faction: string) => boolean) | null): () => void {
  const prev = probe;
  probe = fn;
  return () => {
    probe = prev;
  };
}

const scratch: Entity[] = [];

export function resetNotice(g: Game): void {
  const d = story(g);
  d.notice = {};
  d.fac = {};
}

export function tickNotice(g: Game): void {
  const d = story(g);
  const facs = spottedFactions(g);
  if (!facs.size && !d.sneaking && !tailActive(g)) {
    if (Object.keys(d.notice).length) resetNotice(g);
    announce(g, 0);
    return;
  }
  const p = g.player;
  const fill = g.dt / STORY.noticeFill;
  const drain = g.dt / STORY.noticeDrain;
  const range = sightRange(g);
  const seen = new Set<string>();
  const bump = (key: string, fac: string, sees: boolean, closeness: number) => {
    seen.add(key);
    const was = d.notice[key] ?? 0;
    const now = sees ? Math.min(1, was + fill * (1 + (STORY.noticeClose - 1) * closeness)) : Math.max(0, was - drain);
    if (now > 0) {
      d.notice[key] = now;
      d.fac[key] = fac;
    } else {
      delete d.notice[key];
      delete d.fac[key];
    }
  };
  if (probe) for (const f of facs) bump(`probe:${f}`, f, probe(g, f), 0);
  else {
    const law = lawFaction(g)?.id ?? "";
    for (const e of watchers(g, facs.size ? facs : null, scratch)) {
      const dist = watcherSees(g, e, p.x, p.y, d.sneaking);
      bump(String(e.id), e.kind === "vehicle" ? law : factionOf(g, e), dist >= 0, dist >= 0 ? Math.max(0, 1 - dist / range) : 0);
    }
  }
  for (const k of Object.keys(d.notice)) {
    if (seen.has(k)) continue;
    const n = d.notice[k]! - drain;
    if (n > 0) d.notice[k] = n;
    else {
      delete d.notice[k];
      delete d.fac[k];
    }
  }
  announce(g, maxNotice(g));
}

function announce(g: Game, n: number): void {
  const d = story(g);
  const state = n >= 1 ? "spotted" : n > 0.05 ? "noticed" : n <= 0 ? "hidden" : d.seen;
  if (state === d.seen) return;
  d.seen = state;
  g.emit({ t: "stealth", state });
}

export function maxNotice(g: Game, faction?: string): number {
  const d = story(g);
  let best = 0;
  for (const k in d.notice) if (faction === undefined || d.fac[k] === faction) best = Math.max(best, d.notice[k]!);
  return best;
}

export function factionSpotted(g: Game, faction: string): boolean {
  return maxNotice(g, faction) >= 1;
}

const MAX_CONES = 12;

export function stealthView(g: Game, tail: Partial<StealthView> | null): StealthView | null {
  const d = story(g);
  const facs = spottedFactions(g);
  if (!facs.size && !d.sneaking && !tail) return null;
  const v: StealthView = { sneaking: d.sneaking, notice: Math.round(maxNotice(g) * 100) / 100, ...tail };
  if (tail?.notice !== undefined) v.notice = Math.max(v.notice, tail.notice);
  const p = g.player;
  const range = sightRange(g);
  const list = watchers(g, facs.size ? facs : null, scratch)
    .filter((e) => (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < (STORY.sight * 2.5) ** 2)
    .sort((a, b) => (a.x - p.x) ** 2 + (a.y - p.y) ** 2 - ((b.x - p.x) ** 2 + (b.y - p.y) ** 2))
    .slice(0, MAX_CONES);
  const cones: WatcherView[] = list.map((e) => ({
    entity: e.id, x: e.x, y: e.y, dir: Math.round(lookDir(g, e) * 1000) / 1000, range, cone: STORY.sightCone,
    notice: Math.round((d.notice[String(e.id)] ?? 0) * 100) / 100,
  }));
  if (cones.length) v.watchers = cones;
  return v;
}
