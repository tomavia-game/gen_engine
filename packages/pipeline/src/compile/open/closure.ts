/**
 * Code-filled defaults that close an open world's systems
 * (docs/OPENWORLD.md, "What compile fills in"):
 *
 * - city: guns' ammo and magazines, faction membership on enemies and npcs, the
 *   law's ranks per star, shops that sell a gun also sell its ammo, shop prices
 *   from tiers;
 * - survival: a station block and recipe for every station a recipe names, a
 *   tool item (with a recipe) for every tool gate tier, a seal block for every
 *   tool gate, abundance where a needed drop would never appear.
 */
import { ECONOMY, type Block, type Faction, type GameSpec, type Item, type Recipe } from "@gen/spec";
import { givenAt, questsBefore, reachAt } from "@gen/verify";
import type { Ctx } from "../logic";
import { clamp, int, num, slug } from "../../util/text";
import { list, type OpenCtx } from "./context";
import { toolKindOf, toolName } from "./tables";

/**
 * Most items an open-world shop stocks: an armory sells three guns, their ammo
 * and a melee weapon (the city reference game's armory), so it is larger than
 * a regional shop's six.
 */
export const SHOP_MAX_OPEN = 8;

/** A shop price written as a tier (open worlds) in the currency; larger numbers snap to the nearest tier's price. */
export function tierPrice(raw: unknown): number {
  const p = Math.round(num(raw, 2));
  const prices = ECONOMY.price;
  if (p >= 1 && p <= 5) return prices[p]!;
  if (p <= 0) return prices[1]!;
  let best = 1;
  for (let i = 1; i < prices.length; i++) if (Math.abs(prices[i]! - p) < Math.abs(prices[best]! - p)) best = i;
  return prices[best]!;
}

/** The tier of a price (for decompile): the nearest ECONOMY.price entry. */
export function priceTier(price: number): number {
  let best = 1;
  for (let i = 1; i < ECONOMY.price.length; i++) if (Math.abs(ECONOMY.price[i]! - price) < Math.abs(ECONOMY.price[best]! - price)) best = i;
  return best;
}

type Spec = Pick<GameSpec, "weapons" | "items" | "enemies" | "npcs" | "regions" | "objects" | "quests" | "player" | "start"> & {
  vehicles: NonNullable<GameSpec["vehicles"]>;
  factions: Faction[];
  blocks: Block[];
  recipes: Recipe[];
};

/* ------------------------------------------------------------------ city */

export function closeSandbox(oc: OpenCtx, ctx: Ctx, s: Spec, fix: (m: string) => void): void {
  const { t } = ctx;
  const itemById = new Map(s.items.map((i) => [i.id, i]));
  // Guns and their ammo.
  for (const g of list(oc.sandbox.guns)) {
    const w = s.weapons.find((x) => x.id === t.weapon.resolve(g.weapon));
    if (!w) continue;
    // An ammo item already written for this gun wins over the sandbox's name for it (one the shops sell first):
    // the gun must load what the player can buy (issue #4).
    const named = t.item.resolve(g.ammo);
    const own = s.items.filter((i) => i.kind === "ammo" && i.ref === w.id);
    const sold = (id: string) => s.npcs.some((n) => n.shop.some((x) => x.item === id));
    const ammo = own.find((i) => i.id === named && sold(i.id))?.id ?? own.find((i) => sold(i.id))?.id ?? own.find((i) => i.id === named)?.id ?? own[0]?.id ?? named;
    if (!ammo || w.kind === "none" || w.kind.startsWith("melee")) continue;
    const it = itemById.get(ammo)!;
    // A loose name match on a gun or its pickup item is not ammo: never turn a weapon into its own rounds.
    if (it.kind === "weapon") continue;
    w.ammo = ammo;
    w.mag = int(g.mag, 2, 1, 5);
    if (it.kind !== "ammo") (it.kind = "ammo"), (it.n = it.n >= 1 && it.n <= 5 ? it.n : 2);
    if (!it.ref) it.ref = w.id;
  }
  // Ammo items that name a weapon load it, when the game keeps an arsenal.
  for (const it of s.items) {
    if (it.kind !== "ammo" || !it.ref) continue;
    const w = s.weapons.find((x) => x.id === it.ref);
    if (w && !w.ammo && !w.kind.startsWith("melee") && w.kind !== "none") (w.ammo = it.id), (w.mag = w.mag ?? 2);
  }
  // Membership: an enemy belongs to the first faction listing it; npcs to the faction that names them as allies.
  for (const f of s.factions) for (const m of f.members) {
    const e = s.enemies.find((x) => x.id === m);
    if (e && !e.faction) e.faction = f.id;
  }
  oc.raw.factions.forEach((f, i) => {
    const fid = t.faction.ids[i]!;
    for (const a of Array.isArray(f.allies) ? f.allies : []) {
      const n = s.npcs.find((x) => x.id === t.npc.resolve(a));
      if (n && !n.faction && s.factions.some((x) => x.id === fid)) n.faction = fid;
    }
  });
  // The law answers every star up to its maximum, weakest first.
  for (const f of s.factions) {
    if (f.kind !== "law") continue;
    if (!f.members.length) {
      const guess = s.enemies.filter((e) => /police|officer|guard|watch|patrol|cop|sheriff|deputy|enforcer|marshal/i.test(`${e.name} ${e.look.tags}`)).map((e) => e.id);
      f.members = guess.slice(0, 6);
      for (const id of f.members) {
        const e = s.enemies.find((x) => x.id === id)!;
        if (!e.faction) e.faction = f.id;
      }
    }
    if (!f.ranks.length && f.members.length) {
      const byTough = [...f.members].sort((a, b) => (s.enemies.find((e) => e.id === a)?.toughness ?? 0) - (s.enemies.find((e) => e.id === b)?.toughness ?? 0));
      const sirens = f.vehicles.length ? f.vehicles : s.vehicles.filter((v) => v.siren).map((v) => v.id);
      f.ranks = [1, 2, 3, 4, 5].map((stars) => ({
        stars,
        enemy: byTough[Math.min(byTough.length - 1, Math.floor(((stars - 1) * byTough.length) / 5))]!,
        vehicle: stars >= 2 && sirens.length ? sirens[Math.min(sirens.length - 1, stars >= 4 ? sirens.length - 1 : 0)]! : "",
      }));
      fix(`faction ${f.id}: law ranks filled from its members by toughness`);
    }
    f.ranks.sort((a, b) => a.stars - b.stars);
  }
  // A shop that sells a gun sells its ammo.
  for (const n of s.npcs) {
    for (const sh of [...n.shop]) {
      const it = itemById.get(sh.item);
      const w = it?.kind === "weapon" ? s.weapons.find((x) => x.id === it.ref) : undefined;
      if (w?.ammo && !n.shop.some((x) => x.item === w.ammo) && n.shop.length < SHOP_MAX_OPEN) {
        n.shop.push({ item: w.ammo, price: ECONOMY.price[1]! });
        fix(`npc ${n.id}: sells ${w.id}, so also sells its ammo ${w.ammo}`);
      }
    }
  }
}

/**
 * Heals sold in an open world's shops are carried (kind consumable, used with the item
 * button), not used up on purchase (kind heal): a player buys them before a fight, at
 * full health, and a heal that vanishes at the counter is a trap.
 */
export function carryShopHeals(s: Pick<GameSpec, "items" | "npcs">, fix: (m: string) => void): void {
  const sold = new Set(s.npcs.flatMap((n) => n.shop.map((x) => x.item)));
  for (const it of s.items) {
    if (it.kind !== "heal" || !sold.has(it.id)) continue;
    it.kind = "consumable";
    fix(`item ${it.id}: a heal sold in a shop is carried and used when hurt (consumable)`);
  }
}

/* -------------------------------------------------------------- survival */

export function closeSurvival(ctx: Ctx, s: Spec, addItem: (base: string, name: string, kind: Item["kind"], ref: string, tags: string) => string, fix: (m: string) => void): void {
  const { t } = ctx;
  const has = (id: string) => s.items.some((i) => i.id === id);
  const firstWood = () => s.blocks.find((b) => b.kind === "tree")?.drops[0]?.item ?? s.blocks.find((b) => b.abundance > 0)?.drops[0]?.item ?? "";
  const newBlock = (b: Omit<Block, "id">, base: string): Block => {
    const id = t.block.add(base, b.name);
    const block = { id, ...b } as Block;
    s.blocks.push(block);
    return block;
  };
  const newRecipe = (item: string, inputs: { item: string; n: number }[], station: string): void => {
    const ins = inputs.filter((x) => x.item && x.item !== item);
    if (!ins.length) return;
    const id = t.recipe.add(`r_${item}`);
    s.recipes.push({ id, item, n: 1, inputs: ins, station, known: true });
  };
  const placer = (b: Block) => {
    if (b.item && has(b.item)) return b.item;
    // A same-named item written as a material is the item that places the block (a recipe "Furnace" making a
    // material "Furnace" beside the station "Furnace"). Adding a second item left the game with two things called
    // Furnace: the one the mission has the player craft could not be put down.
    const same = s.items.find((i) => i.kind === "block" && i.ref === b.id)
      ?? s.items.find((i) => (i.id === b.id || i.id === `${b.id}_item` || i.name.toLowerCase() === b.name.toLowerCase()) && (i.kind === "material" || i.kind === "quest" || i.kind === "collectible"));
    if (same) {
      if (same.kind !== "block") fix(`block ${b.id}: item ${same.id} places it`);
      same.kind = "block";
      same.ref = b.id;
      b.item = same.id;
      if (!b.drops.length) b.drops = [{ item: same.id, n: 1 }];
      return same.id;
    }
    const id = addItem(`${b.id}_item`, b.name, "block", b.id, b.look.tags);
    b.item = id;
    if (!b.drops.length) b.drops = [{ item: id, n: 1 }];
    return id;
  };

  // Stations a recipe names exist, are stations, can be placed and crafted.
  for (const r of s.recipes) {
    if (!r.station) continue;
    const st = s.blocks.find((b) => b.id === r.station);
    if (st && st.kind !== "station") (st.kind = "station"), fix(`block ${st.id}: recipes craft at it, so it is a station`);
  }
  for (const st of s.blocks.filter((b) => b.kind === "station")) {
    const item = placer(st);
    if (!s.recipes.some((r) => r.item === item)) {
      newRecipe(item, [{ item: firstWood(), n: 4 }], "");
      fix(`station ${st.id}: added a recipe for it from ${firstWood() || "nothing"}`);
    }
  }

  // Blocks a player builds (walls, lights, beds, and any block a build stage names) have an item that places
  // them, and that item a source. A same-named item written as a material is that placing item (a recipe
  // "bedroll" making a material "bedroll" next to a built block "bedroll"); otherwise one is made, crafted
  // from the material the block is named after (a plank wall from planks) or the first wood.
  const builds = new Set(s.quests.flatMap((q) => q.stages.filter((st) => st.objective.type === "build").map((st) => st.objective.ref)));
  // Handed over by the story itself, not by a side mission (issue #216; @gen/verify givenAt).
  const given0 = givenAt(s, "story");
  for (const b of s.blocks) {
    if (!(b.kind === "built" || b.kind === "light" || builds.has(b.id))) continue;
    if (b.kind === "station" || b.kind === "seal") continue;
    if (s.items.some((i) => i.kind === "block" && i.ref === b.id)) {
      if (!b.item || !has(b.item)) b.item = s.items.find((i) => i.kind === "block" && i.ref === b.id)!.id;
    } else {
      const same = s.items.find((i) => (i.id === b.id || i.name.toLowerCase() === b.name.toLowerCase()) && (i.kind === "material" || i.kind === "quest" || i.kind === "collectible"));
      if (same) {
        same.kind = "block";
        same.ref = b.id;
        b.item = same.id;
        if (!b.drops.length) b.drops = [{ item: same.id, n: 1 }];
        fix(`block ${b.id}: item ${same.id} places it`);
      } else {
        placer(b);
        fix(`block ${b.id}: added the item that places it`);
      }
    }
    const item = b.item;
    if (given0.has(item) || s.recipes.some((r) => r.item === item)) continue;
    const words = b.id.split("_");
    const named = s.items.find((i) => i.kind === "material" && words.includes(i.id));
    const mat = named?.id ?? firstWood();
    newRecipe(item, [{ item: mat, n: 1 }], "");
    fix(`block ${b.id}: its item is crafted from ${mat || "nothing"}`);
  }

  // Tool gates: a tool item of that kind and tier, a recipe or source for it, and a seal block.
  const gates = [...s.regions.flatMap((r) => r.connections), ...s.objects].map((x) => x.gate).filter((g) => g?.kind === "tool");
  const lastStation = () => s.blocks.filter((b) => b.kind === "station").at(-1)?.id ?? "";
  for (const g of gates) {
    const kind = toolKindOf(g!.ref);
    const n = clamp(g!.n, 1, 5);
    if (!s.items.some((i) => i.kind === "tool" && i.ref === kind && i.n >= n)) {
      const name = toolName(kind, n);
      setTier(s, addItem(slug(name), name, "tool", kind, `${name.toLowerCase()}`), n);
      fix(`tool gate ${kind} ${n}: added the ${name}`);
    }
    if (!s.blocks.some((b) => b.kind === "seal" && b.tool === kind && b.tier === n)) {
      newBlock({ name: `${["", "Wooden", "Stone", "Iron", "Steel", "Crystal"][n]} Seal`.trim(), kind: "seal", look: { tags: "wall of old stone laced with roots and metal bands" }, tool: kind as Block["tool"], tier: n, hardness: clamp(n + 1, 1, 5), drops: [], item: "", regions: [], abundance: 0, solid: true, light: false }, `seal_${kind}_${n}`);
      fix(`tool gate ${kind} ${n}: added a seal block`);
    }
  }

  // A natural block whose drop a recipe or a mission needs gets a tool that breaks it (a log only an axe chops
  // needs an axe); the passes below give that tool a source and break any cycle it makes.
  const wanted = new Set<string>(s.recipes.flatMap((r) => r.inputs.map((x) => x.item)));
  for (const q of s.quests) for (const st of q.stages) if (st.objective.type === "gather" || st.objective.type === "collect") wanted.add(st.objective.ref);
  for (const b of s.blocks) {
    if (!NATURAL.has(b.kind) || !b.tool || b.tool === "hand" || (b.tier ?? 0) < 1 || !b.drops.some((d) => wanted.has(d.item))) continue;
    if (s.items.some((i) => i.kind === "tool" && i.ref === b.tool && i.n >= b.tier)) continue;
    const name = toolName(b.tool, b.tier);
    setTier(s, addItem(slug(name), name, "tool", b.tool, name.toLowerCase()), b.tier);
    fix(`block ${b.id}: needs a ${b.tool} of tier ${b.tier}; added the ${name}`);
  }

  // Every tool has a source; a missing one is crafted from what the tier below mines.
  const given = givenAt(s, "story");
  for (const tool of s.items.filter((i) => i.kind === "tool")) {
    if (given.has(tool.id) || s.recipes.some((r) => r.item === tool.id)) continue;
    const below = s.blocks.filter((b) => (b.kind === "rock" || b.kind === "ore") && b.tier === tool.n - 1 && b.drops.length).map((b) => b.drops[0]!.item);
    const mat = below[0] ?? firstWood();
    newRecipe(tool.id, [{ item: mat, n: 3 }, ...(mat !== firstWood() && firstWood() ? [{ item: firstWood(), n: 2 }] : [])], tool.n <= 1 ? s.blocks.find((b) => b.kind === "station")?.id ?? "" : lastStation());
    fix(`tool ${tool.id}: added a recipe from ${mat || "nothing"}`);
  }

  // No circular tool requirements: the lowest tool of each kind can be made from what bare hands and the tools
  // before it reach (a log only an axe chops, for the first axe, is chopped by hand).
  for (const m of breakToolCycles(s)) fix(m);

  // Natural blocks whose drops the game needs actually grow somewhere.
  const needed = new Set<string>([...s.recipes.flatMap((r) => r.inputs.map((x) => x.item))]);
  for (const q of s.quests) for (const st of q.stages) if (st.objective.type === "gather" || st.objective.type === "collect") needed.add(st.objective.ref);
  for (const b of s.blocks) {
    const natural = b.kind === "tree" || b.kind === "plant" || b.kind === "rock" || b.kind === "ore" || b.kind === "soil";
    if (!natural || !b.drops.some((d) => needed.has(d.item))) continue;
    if (b.abundance < 2) (b.abundance = 2), fix(`block ${b.id}: its drop is needed, so abundance is at least 2`);
    if (!b.regions.length) (b.regions = [s.start]), fix(`block ${b.id}: grows nowhere; it now grows in ${s.start}`);
  }
}

const NATURAL = new Set(["tree", "plant", "rock", "ore", "soil"]);

/** A tool item's tier is its `n`; addItem leaves it at 0, which breaks nothing. */
function setTier(s: Pick<Spec, "items">, id: string, tier: number): void {
  const it = s.items.find((i) => i.id === id);
  if (it && it.kind === "tool") it.n = Math.max(it.n, tier);
}

type CycleSpec = Pick<GameSpec, "items" | "npcs" | "quests" | "player" | "start"> & { blocks?: Block[]; recipes?: Recipe[]; regions?: GameSpec["regions"] };

/** Mining and crafting from what is given (no districts), what an item's chain lacks, and lowering what it lacks. */
function cycleKit(s: CycleSpec, changes: string[]) {
  const blocks = s.blocks ?? [];
  const recipes = s.recipes ?? [];
  const tools = s.items.filter((i) => i.kind === "tool");
  const tierOf = (t: Item) => Math.max(1, Math.round(t.n || 1));
  const reach = (given: ReadonlySet<string>): Set<string> => {
    const have = new Set(given);
    for (let changed = true; changed; ) {
      changed = false;
      const can = (b: Block) => !b.tool || b.tool === "hand" || (b.tier ?? 0) <= 0 || tools.some((t) => have.has(t.id) && t.ref === b.tool && tierOf(t) >= (b.tier ?? 0));
      for (const b of blocks) {
        if (!NATURAL.has(b.kind) || b.abundance <= 0 || !can(b)) continue;
        for (const d of b.drops) if (!have.has(d.item)) (have.add(d.item), (changed = true));
      }
      for (const r of recipes) {
        if (have.has(r.item)) continue;
        const st = r.station ? blocks.find((b) => b.id === r.station) : undefined;
        if (r.station && (!st || !st.item || !have.has(st.item))) continue;
        if (r.inputs.every((x) => have.has(x.item))) (have.add(r.item), (changed = true));
      }
    }
    return have;
  };
  // What making an item still lacks: its first recipe's inputs and station, recursively, not yet held.
  const lacks = (item: string, have: Set<string>, seen = new Set<string>()): Set<string> => {
    const out = new Set<string>();
    if (have.has(item) || seen.has(item)) return out;
    seen.add(item);
    const r = recipes.find((x) => x.item === item);
    // A natural drop lacks in its own right, even when a recipe also makes it (wood from planks from wood).
    if (!r || blocks.some((b) => NATURAL.has(b.kind) && b.drops.some((d) => d.item === item))) out.add(item);
    if (!r) return out;
    const st = r.station ? blocks.find((b) => b.id === r.station) : undefined;
    for (const x of [...r.inputs.map((i) => i.item), ...(st?.item ? [st.item] : [])]) for (const y of lacks(x, have, seen)) out.add(y);
    return out;
  };
  // The blocks yielding what `item` lacks drop to tier 0 (one per missing item, in the start district first);
  // `who` names what needs it in the change line.
  const lower = (item: string, have: Set<string>, who: string): boolean => {
    let lowered = false;
    for (const x of lacks(item, have)) {
      const src = blocks.filter((b) => NATURAL.has(b.kind) && b.abundance > 0 && (b.tier ?? 0) > 0 && b.drops.some((d) => d.item === x))
        .sort((a, b) => Number(!(a.regions ?? []).includes(s.start)) - Number(!(b.regions ?? []).includes(s.start)) || (a.tier ?? 0) - (b.tier ?? 0))[0];
      if (!src) continue;
      changes.push(`block ${src.id}: ${who} needs its ${x}, so it is mined by hand (tier ${src.tier} -> 0)`);
      src.tier = 0;
      lowered = true;
    }
    return lowered;
  };
  return { blocks, tools, tierOf, reach, lower };
}

/**
 * Circular tool requirements (V1's `progress.circular`): a natural block that the lowest tool of its own kind
 * needs, directly or through that tool's recipe chain (inputs, the station and its recipe), must be minable by
 * hand. Plays the progression forward from bare hands and what is given; while the lowest tool of some kind stays
 * out of reach, the natural blocks yielding what its chain still lacks drop to tier 0 (one per missing item, in
 * the start district first). Returns the changes; `s` is changed in place. Used by compile (closeSurvival) and by
 * the sure path on a `progress.circular` or `win.unreachable` that survives compile.
 *
 * "Given" is what the story itself hands over (issue #216; @gen/verify givenAt): start items, shops and the gifts
 * of the story missions, the finale and what they require; never a side mission's reward. In "Last Ferry Out" an
 * act-2 activity's 4 Scrap hid the circle Scrap -> Wrecked Car -> pick -> Workbench -> Scrap.
 */
export function breakToolCycles(s: CycleSpec): string[] {
  const changes: string[] = [];
  const { blocks, tools, tierOf, reach, lower } = cycleKit(s, changes);
  if (!blocks.length || !tools.length) return [];
  const story = givenAt(s, "story");
  for (let round = 0; round < 8; round++) {
    const have = reach(story);
    const kinds = [...new Set(tools.map((t) => t.ref))];
    let lowered = false;
    for (const k of kinds) {
      const lowest = tools.filter((t) => t.ref === k).sort((a, b) => tierOf(a) - tierOf(b))[0]!;
      if (have.has(lowest.id)) continue;
      if (lower(lowest.id, have, `the first ${lowest.name}`)) lowered = true;
    }
    if (!lowered) break;
  }
  return changes;
}

/**
 * The same at each stage of a story mission (issue #216), after the tool ladder is aligned (compile, after
 * `alignToolLadder`; the ladder's strip rung likewise): a stage whose item is still out of reach with only what
 * the missions before it and its own earlier stages handed over (@gen/verify givenAt), and that no chest, pickup,
 * loot or animal gives there either, has the blocks its chain lacks mined by hand. A tool tier the ladder keeps
 * is not touched here: the aligned ladder reaches it. Returns the changes; `s` is changed in place.
 */
export function breakStageCycles(s: CycleSpec): string[] {
  const changes: string[] = [];
  const { blocks, reach, lower } = cycleKit(s, changes);
  if (!blocks.length) return [];
  for (const q of s.quests) {
    if (q.mission?.kind !== "story" && q.mission?.kind !== "finale") continue;
    q.stages.forEach((st, si) => {
      const o = st.objective;
      const item = o.type === "build" ? blocks.find((b) => b.id === o.ref)?.item ?? "" : ["collect", "deliver", "gather", "craft"].includes(o.type) ? o.ref : "";
      if (!item || !s.items.some((i) => i.id === item)) return;
      const given = givenAt(s, { quest: q.id, stage: si });
      // A chest, a pickup, the loot of a building or an animal gives it there: nothing to mend.
      if (reachAt(s, given, questsBefore(s, q.id)).has(item)) return;
      for (let round = 0; round < 4; round++) {
        const have = reach(given);
        if (have.has(item) || !lower(item, have, `the mission ${q.title || q.id}`)) break;
      }
    });
  }
  return changes;
}
