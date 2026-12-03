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
 * Not played: growing a crop from seed (planting and waiting) and fishing; a food only
 * those give leaves the bot stuck with a note saying so.
 */
import { Flag, type Creature, type Objective } from "@gen/spec";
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
  // Prefer an animal whose food is held.
  const fed = list.filter((c) => have(c.food) > 0);
  if (!fed.length) {
    const c = list[0]!;
    const why = `tame ${c.name}: get ${c.food} to feed it`;
    const g = s?.need(c.food, 1, why) ?? wildSource(bot, c.food, why);
    return g ?? { kind: "stuck", why, note: `the bot cannot get ${c.food} (grown or fished food is not played)` };
  }
  const st = bot.state;
  const e = nearestAnimal(bot, new Set(fed.map((c) => c.id)));
  if (!e) return roam(bot, fed, `tame ${fed[0]!.name}: find one`);
  return { kind: "feed", area: st.areaId, entity: e.id, x: e.x, y: e.y, why: `tame ${fed.find((c) => c.id === st.entities.find((x) => x.id === e.id)?.ref)?.name}: feed it` };
}
