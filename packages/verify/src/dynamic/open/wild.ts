import { CREATURES, Flag, Tile, districtAt, t5, type Creature, type Objective } from "@gen/spec";
import type { OpenBot } from "./bot";
import type { Goal } from "./types";

const TAMABLE = new Set(["pet", "steed", "herd"]);
const STREET_STYLES = new Set(["downtown", "residential", "industrial", "harbor", "oldtown"]);

const creatures = (bot: OpenBot): Creature[] => bot.spec.creatures ?? [];

function nearestAnimal(bot: OpenBot, refs: Set<string>): { id: number; x: number; y: number } | null {
  const me = bot.me();
  let best: { id: number; x: number; y: number } | null = null;
  let bd = Infinity;
  for (const e of bot.state.entities) {
    if (e.kind !== "creature" || !refs.has(e.ref) || e.hp <= 0 || e.flags & Flag.Tame) continue;
    const d = Math.hypot(e.x - me.x, e.y - me.y);
    if (d < bd) (bd = d), (best = { id: e.id, x: e.x, y: e.y });
  }
  return best;
}

function homeOf(bot: OpenBot, list: Creature[]): { x: number; y: number; region: string } | null {
  const area = bot.area();
  const ds = area.open?.districts ?? [];
  const me = bot.me();
  let best: { x: number; y: number; region: string } | null = null;
  let bd = Infinity;
  for (const d of ds) {
    const lives = list.some((c) => (c.regions.length ? c.regions.includes(d.regionId) : !STREET_STYLES.has(d.style) && !d.safe));
    if (!lives) continue;
    const dist = Math.hypot(d.center.x - me.x, d.center.y - me.y);
    if (dist < bd) (bd = dist), (best = { x: d.center.x, y: d.center.y, region: d.regionId });
  }
  return best;
}

export function wildSource(bot: OpenBot, item: string, why: string): Goal | null {
  const list = creatures(bot).filter((c) => c.kind !== "fish" && c.drops.some((d) => d.item === item));
  if (!list.length || !bot.area().open) return null;
  const st = bot.state;
  const e = nearestAnimal(bot, new Set(list.map((c) => c.id)));
  if (e) return { kind: "smash", area: st.areaId, entity: e.id, x: e.x, y: e.y, why: `${why}: hunt ${list.find((c) => c.id === st.entities.find((x) => x.id === e.id)?.ref)?.name ?? "an animal"} for ${item}` };
  return roam(bot, list, `${why}: find an animal that drops ${item}`);
}

export function fishable(bot: OpenBot, item: string): boolean {
  return creatures(bot).some((c) => c.kind === "fish" && c.drops.some((d) => d.item === item)) && bot.spec.items.some((i) => i.kind === "tool" && i.ref === "rod");
}

const SHORE_REACH = 140;

function shore(bot: OpenBot, list: Creature[], bad: Set<number>, reach = SHORE_REACH): { x: number; y: number; wx: number; wy: number } | null {
  const area = bot.area();
  const all = creatures(bot).filter((c) => c.kind === "fish");
  const want = new Set(list.map((c) => c.id));
  const lives = new Map<string, boolean>();
  const here = (wx: number, wy: number): boolean => {
    const region = districtAt(area, wx + 0.5, wy + 0.5);
    let ok = lives.get(region);
    if (ok === undefined) {
      const named = all.filter((c) => c.regions.length && c.regions.includes(region));
      ok = (named.length ? named : all.filter((c) => !c.regions.length)).some((c) => want.has(c.id));
      lives.set(region, ok);
    }
    return ok;
  };
  const me = bot.me();
  const mx = Math.floor(me.x);
  const my = Math.floor(me.y);
  const tile = (x: number, y: number) => (x < 0 || y < 0 || x >= area.w || y >= area.h ? Tile.Solid : area.tiles[y * area.w + x]!);
  let best: { x: number; y: number; wx: number; wy: number } | null = null;
  let bd = Infinity;
  for (let r = 1; r <= reach && r - 2 <= bd; r++) {
    for (let i = -r; i <= r; i++) {
      for (const [wx, wy] of [[mx + i, my - r], [mx + i, my + r], [mx - r, my + i], [mx + r, my + i]] as const) {
        if (tile(wx, wy) !== Tile.Water || !here(wx, wy)) continue;
        for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const sx = wx + ox;
          const sy = wy + oy;
          if (tile(sx, sy) !== Tile.Empty || bad.has(sy * area.w + sx) || bot.sim.solidAt(sx + 0.5, sy + 0.5)) continue;
          const d = Math.hypot(sx + 0.5 - me.x, sy + 0.5 - me.y);
          if (d < bd) (bd = d), (best = { x: sx + 0.5, y: sy + 0.5, wx: wx + 0.5, wy: wy + 0.5 });
        }
      }
    }
  }
  return best;
}

export function fishSource(bot: OpenBot, item: string, why: string): Goal | null {
  const list = creatures(bot).filter((c) => c.kind === "fish" && c.drops.some((d) => d.item === item));
  if (!list.length || !bot.area().open) return null;
  const rods = bot.spec.items.filter((i) => i.kind === "tool" && i.ref === "rod").sort((a, b) => (a.n || 1) - (b.n || 1));
  if (!rods.length) return null;
  const inv = bot.state.player.inventory;
  if (!rods.some((r) => (inv[r.id] ?? 0) > 0)) {
    const rod = rods[0]!;
    const g = bot.survival?.need(rod.id, 1, `${why}: ${rod.name} to fish with`);
    return g ?? { kind: "stuck", why, note: `no way to get ${rod.name} to fish for ${item}` };
  }
  const k = bot.fishing;
  if (k && k.item === item && k.area === bot.state.areaId && !bot.fishBad.has(Math.floor(k.y) * bot.area().w + Math.floor(k.x))) {
    return { kind: "fish", area: k.area, x: k.x, y: k.y, wx: k.wx, wy: k.wy, why: `${why}: fish for ${item}` };
  }
  const spot = shore(bot, list, bot.fishBad) ?? shore(bot, list, bot.fishBad, Math.max(bot.area().w, bot.area().h));
  if (!spot) return { kind: "stuck", why, note: `no water's edge in reach where ${list.map((c) => c.name).join(" or ")} can be caught` };
  bot.fishing = { item, area: bot.state.areaId, ...spot };
  return { kind: "fish", area: bot.state.areaId, ...spot, why: `${why}: fish for ${item}` };
}

function roam(bot: OpenBot, list: Creature[], why: string): Goal | null {
  const h = homeOf(bot, list);
  if (!h) return { kind: "stuck", why, note: `no district holds ${list.map((c) => c.id).join(", ")}` };
  const me = bot.me();
  const a = ((bot.state.tick / 600) | 0) * 2.1;
  const near = Math.hypot(h.x - me.x, h.y - me.y) < 6;
  const x = near ? h.x + Math.cos(a) * 12 : h.x;
  const y = near ? h.y + Math.sin(a) * 12 : h.y;
  return { kind: "go", area: bot.state.areaId, x, y, r: 3, why: `${why} (in ${h.region})` };
}

export function tameGoal(bot: OpenBot, o: Objective): Goal | null {
  const list = creatures(bot).filter((c) => TAMABLE.has(c.kind) && !!c.food && (!o.ref || c.id === o.ref));
  if (!list.length || !bot.area().open) return null;
  const s = bot.survival;
  const have = (item: string) => bot.state.player.inventory[item] ?? 0;
  const st = bot.state;
  const mem = taming.get(bot);
  const kept = mem ? st.entities.find((x) => x.id === mem.id && x.kind === "creature" && x.hp > 0 && !(x.flags & Flag.Tame)) : undefined;
  if (mem && !kept) taming.delete(bot);
  const want = (c: Creature) => (kept ? 1 : t5(CREATURES.feeds, c.hp));
  const ready = (kept ? list.filter((c) => c.id === kept.ref) : list).filter((c) => have(c.food) >= want(c));
  if (!ready.length) {
    const c = (kept ? list.find((x) => x.id === kept.ref) : undefined) ?? list[0]!;
    const why = `tame ${c.name}: get ${c.food} to feed it`;
    const g = s?.need(c.food, want(c), why) ?? wildSource(bot, c.food, why) ?? fishSource(bot, c.food, why);
    return g ?? { kind: "stuck", why, note: `the bot cannot get ${c.food} (grown food is not played)` };
  }
  const e = kept ? { id: kept.id, x: kept.x, y: kept.y } : nearestAnimal(bot, new Set(ready.map((c) => c.id)));
  if (!e) return roam(bot, ready, `tame ${ready[0]!.name}: find one`);
  taming.set(bot, { id: e.id });
  return { kind: "feed", area: st.areaId, entity: e.id, x: e.x, y: e.y, why: `tame ${ready.find((c) => c.id === st.entities.find((x) => x.id === e.id)?.ref)?.name}: feed it` };
}

const taming = new WeakMap<OpenBot, { id: number }>();
