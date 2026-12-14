/**
 * The bot's V1 survival skills (docs/FLESHOUT.md): taming, and getting items only an
 * animal gives.
 *
 * - tame: get the food the animal is tamed with (held, crafted, mined, or hunted from an
 *   animal that drops it), walk to the nearest wild animal of the kind and feed it until
 *   it is tame. No animal in sight: walk to the middle of a district it lives in, where
 *   the spawner puts them around the player.
 * - `wildSource`: an item no block drops (raw meat, hide): hunt the nearest wild animal
 *   that drops it, else go to where such animals live.
 *
 * - `fishSource`: an item only a fish gives (raw fish): get a rod (held, or made like any
 *   tool), walk to the nearest water's edge where such a fish lives, cast, and press again
 *   when the float dips.
 *
 * Not played: growing a crop from seed (planting and waiting); a food only that gives
 * leaves the bot stuck with a note saying so.
 */
import { CREATURES, Flag, Tile, districtAt, t5, type Creature, type Objective } from "@gen/spec";
import type { OpenBot } from "./bot";
import type { Goal } from "./types";

const TAMABLE = new Set(["pet", "steed", "herd"]);
const STREET_STYLES = new Set(["downtown", "residential", "industrial", "harbor", "oldtown"]);

const creatures = (bot: OpenBot): Creature[] => bot.spec.creatures ?? [];

/** A wild (not tame) live creature entity of one of these kinds, nearest the bot. */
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

/** The middle of the nearest district one of these animals lives in. */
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

/** Hunt an animal that drops `item`: the nearest in sight, else go where they live. Null when none drops it. */
export function wildSource(bot: OpenBot, item: string, why: string): Goal | null {
  const list = creatures(bot).filter((c) => c.kind !== "fish" && c.drops.some((d) => d.item === item));
  if (!list.length || !bot.area().open) return null;
  const st = bot.state;
  const e = nearestAnimal(bot, new Set(list.map((c) => c.id)));
  if (e) return { kind: "smash", area: st.areaId, entity: e.id, x: e.x, y: e.y, why: `${why}: hunt ${list.find((c) => c.id === st.entities.find((x) => x.id === e.id)?.ref)?.name ?? "an animal"} for ${item}` };
  return roam(bot, list, `${why}: find an animal that drops ${item}`);
}

/** Can the bot fish for `item`: a fish gives it and the game has a rod to hold or make. */
export function fishable(bot: OpenBot, item: string): boolean {
  return creatures(bot).some((c) => c.kind === "fish" && c.drops.some((d) => d.item === item)) && bot.spec.items.some((i) => i.kind === "tool" && i.ref === "rod");
}

/** How far from the bot a water's edge is looked for, tiles. */
const SHORE_REACH = 140;

/**
 * The nearest place to fish for one of these fish: a free tile beside a water tile whose district the fish
 * lives in (the sim draws the catch from the fish named for the bobber's district, else from those named for
 * none). Spots in `bad` (given up as out of reach) are passed over.
 */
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

/** Fish for `item`: a rod first, then the nearest water's edge where a fish that gives it lives. Null when no fish gives it. */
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
  // The spot already being fished stays the spot: the nearest one changes as the bot walks.
  const k = bot.fishing;
  if (k && k.item === item && k.area === bot.state.areaId && !bot.fishBad.has(Math.floor(k.y) * bot.area().w + Math.floor(k.x))) {
    return { kind: "fish", area: k.area, x: k.x, y: k.y, wx: k.wx, wy: k.wy, why: `${why}: fish for ${item}` };
  }
  // The fish's water may lie past the near search (ice-shelf, study round A: the lake of the char's district was at
  // the far edge of the map, 200 tiles from home): then the whole map is searched once.
  const spot = shore(bot, list, bot.fishBad) ?? shore(bot, list, bot.fishBad, Math.max(bot.area().w, bot.area().h));
  if (!spot) return { kind: "stuck", why, note: `no water's edge in reach where ${list.map((c) => c.name).join(" or ")} can be caught` };
  bot.fishing = { item, area: bot.state.areaId, ...spot };
  return { kind: "fish", area: bot.state.areaId, ...spot, why: `${why}: fish for ${item}` };
}

/** Walk about the middle of a district the animals live in (they appear around the player there). */
function roam(bot: OpenBot, list: Creature[], why: string): Goal | null {
  const h = homeOf(bot, list);
  if (!h) return { kind: "stuck", why, note: `no district holds ${list.map((c) => c.id).join(", ")}` };
  const me = bot.me();
  // At the middle already: circle it so the spawner's ring moves and new animals come into sight.
  const a = ((bot.state.tick / 600) | 0) * 2.1;
  const near = Math.hypot(h.x - me.x, h.y - me.y) < 6;
  const x = near ? h.x + Math.cos(a) * 12 : h.x;
  const y = near ? h.y + Math.sin(a) * 12 : h.y;
  return { kind: "go", area: bot.state.areaId, x, y, r: 3, why: `${why} (in ${h.region})` };
}

/** The goal for a tame objective, or null to fall back on the guide. */
export function tameGoal(bot: OpenBot, o: Objective): Goal | null {
  const list = creatures(bot).filter((c) => TAMABLE.has(c.kind) && !!c.food && (!o.ref || c.id === o.ref));
  if (!list.length || !bot.area().open) return null;
  const s = bot.survival;
  const have = (item: string) => bot.state.player.inventory[item] ?? 0;
  // The animal being tamed is kept until it is tame or gone: feeds count per animal, so feeding whichever is
  // nearest each time tames none (a stored game: one fish at a time, a different husky each trip, 300 s).
  const st = bot.state;
  const mem = taming.get(bot);
  const kept = mem ? st.entities.find((x) => x.id === mem.id && x.kind === "creature" && x.hp > 0 && !(x.flags & Flag.Tame)) : undefined;
  if (mem && !kept) taming.delete(bot);
  // Prefer an animal whose food is held; before the first feed, hold every feed the taming takes, so they
  // follow one another as a person's would.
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

/** The animal each bot is taming (see tameGoal). */
const taming = new WeakMap<OpenBot, { id: number }>();
