/**
 * The "world" stage: runs after the static stage and before playtests. It
 * builds the world for each seed, runs the generator's own check, and counts
 * the real copies of every item in progression order (see count.ts) to check
 * every count requirement: items gates, collect and deliver stages, and shop
 * prices against finite currency.
 *
 * Code-first fix: when a gate or objective needs a little more than the
 * player can hold at that point (at least half of it exists there), its count
 * is lowered to what exists, in the spec and in the built world, and the
 * count is re-run. Larger shortfalls are errors with a hint. Content is never
 * added.
 *
 * A requirement met only when the player holds a delivery back or picks one
 * particular dialogue choice (short under the strict count, see count.ts) is
 * a warning: the game can be finished, but a player following the quests may
 * not manage it, and the playtest bot does not.
 *
 * The generator's own progression search (`checkWorld`) runs on the world as
 * fixed. Its findings that a count shortfall already explains (places behind
 * a gate the player cannot hold enough copies for) are dropped, so one fault
 * is reported once, as the count error that names its cause.
 *
 * It also reconciles the layers: a static count warning about an item the
 * generator scatters is downgraded to info when the built world holds enough.
 */
import { ECONOMY, PROPERTY, type BuiltWorld, type GameSpec, type Issue, type Spawn } from "@gen/spec";
import { checkWorld, islandsJoined, type CheckIssue } from "@gen/worldgen";
import type { StageContext, VerifyStage } from "../pipeline";
import { countWorld, type CountResult, type ReachCache, type Shortfall } from "./count";
import { dyn, issue, planHints, timed, worldFor } from "./shared";
import { placementIssues } from "../placement";
import { runStatic } from "../static";
import type { IssueCode } from "../codes";
import { sparseAreas } from "../ramp";
import { mechanicMessage, worldEnemyHits } from "../mechanics";
import { directionHits, directionMessage, hasDirections, playedSeeds } from "../directions";
import { forEachActionList } from "../view";
import { stealthIssue } from "../stealth";

/** A shortfall is fixed by lowering the count only when at least this share of the need exists at that point. */
export const LOWER_MIN_SHARE = 0.5;
const MAX_FIX_ROUNDS = 8;

const fmt = (m: Map<string, number>) => [...m].filter(([, v]) => v > 0).map(([k, v]) => `${k} ${v}`).join(", ");
const total = (m: Map<string, number> | undefined) => [...(m ?? new Map<string, number>()).values()].reduce((a, b) => a + b, 0);

function describe(sf: Shortfall, c: CountResult): string {
  const placed = c.placed.get(sf.item);
  const extra = c.specFinite.get(sf.item) ?? 0;
  const exist = `the built world places ${total(placed)}${placed?.size ? ` (${fmt(placed)})` : ""}${extra ? ` and the spec gives ${extra} more in play` : ""}`;
  const held = sf.have === 0 ? "none can be held" : `only ${sf.have} can be held${sf.heldFrom.size ? ` (${fmt(sf.heldFrom)})` : ""}`;
  const what = sf.kind === "gate" ? `The ${sf.where} needs ${sf.need} × ${sf.item}` : `${sf.where[0]!.toUpperCase()}${sf.where.slice(1)} needs ${sf.need} × ${sf.item}${sf.kind === "deliver" ? " delivered" : ""}`;
  return `${what}; ${exist}, but ${held} when the player gets there.`;
}

const hintFor = (sf: Shortfall) =>
  `Add ${sf.need - sf.have} treasure beats with ref "${sf.item}" (one chest each) in regions reached before ${sf.region || "this point"}, or lower the count to ${sf.have}.`;

/**
 * Set a count in the spec and in the built world; returns the spec paths changed.
 *
 * A gate is often written twice (a door object and the connection it stands on)
 * and the generator may copy a connection's gate onto a door, so every items
 * gate in the shortfall's region with the same item and count is lowered, in
 * the spec and in the world alike: the browser rebuilds the world from the
 * spec, so a world-only change would not reach players.
 */
function lower(spec: GameSpec, world: BuiltWorld, sf: Shortfall): string[] {
  const m = /^(objects\[(\d+)\]\.gate|regions\[(\d+)\]\.connections\[(\d+)\]\.gate|quests\[(\d+)\]\.stages\[(\d+)\]\.objective)\.n$/.exec(sf.path);
  if (!m) return [];
  const target = m[2] !== undefined ? spec.objects[Number(m[2])]!.gate
    : m[3] !== undefined ? spec.regions[Number(m[3])]!.connections[Number(m[4])]!.gate
      : spec.quests[Number(m[5])]!.stages[Number(m[6])]!.objective;
  if (!target) return [];
  const old = target.n;
  target.n = sf.have;
  const paths = [sf.path];
  if (sf.kind !== "gate") return paths;
  const twin = (g: { kind: string; ref: string; n: number } | undefined | null) => !!g && g !== target && g.kind === "items" && g.ref === sf.item && g.n === old;
  spec.objects.forEach((o, oi) => { if (o.region === sf.region && twin(o.gate)) { o.gate!.n = sf.have; paths.push(`objects[${oi}].gate.n`); } });
  spec.regions.forEach((r, ri) => {
    if (r.id !== sf.region) return;
    r.connections.forEach((c, ci) => { if (twin(c.gate)) { c.gate!.n = sf.have; paths.push(`regions[${ri}].connections[${ci}].gate.n`); } });
  });
  for (const a of Object.values(world.areas)) {
    if (a.regionId !== sf.region) continue;
    for (const s of a.spawns) { const g = s.props?.gate; if (g && g.kind === "items" && g.ref === sf.item && g.n === old) g.n = sf.have; }
    for (const e of a.exits) if (e.gate && e.gate.kind === "items" && e.gate.ref === sf.item && e.gate.n === old) e.gate.n = sf.have;
  }
  return paths;
}

export interface WorldCheckResult {
  issues: Issue[];
  counts: CountResult;
  ms: { check: number; count: number };
}

const sameGate = (g: { kind: string; ref: string; n: number } | undefined, sf: Shortfall) => !!g && g.kind === "items" && g.ref === sf.item && g.n === sf.need;

/**
 * The generator's check on the world as it stands, less what the count shortfalls
 * explain: a finding that goes away once the short gates are lifted is the same
 * fault seen from the other side.
 */
function generatorCheck(spec: GameSpec, world: BuiltWorld, gates: Shortfall[]): CheckIssue[] {
  const found = checkWorld(spec, world).issues;
  if (!found.length || !gates.length) return found;
  const lifted: BuiltWorld = { ...world, areas: {} };
  for (const [id, a] of Object.entries(world.areas)) {
    lifted.areas[id] = {
      ...a,
      spawns: a.spawns.map((s): Spawn => (s.props?.gate && gates.some((sf) => sameGate(s.props!.gate, sf)) ? { ...s, props: { ...s.props, gate: undefined } } : s)),
      exits: a.exits.map((e) => (gates.some((sf) => sameGate(e.gate, sf)) ? { ...e, gate: undefined } : e)),
    };
  }
  const still = new Set(checkWorld(spec, lifted).issues.map((i) => `${i.area}|${i.kind}|${i.what}`));
  return found.filter((i) => still.has(`${i.area}|${i.kind}|${i.what}`));
}

function shopPrices(spec: GameSpec, counts: CountResult, fix: boolean, tag: string): Issue[] {
  const out: Issue[] = [];
  const cur = spec.progression.currency;
  const open = spec.open && cur ? openCurrency(spec, cur, counts) : null;
  if (!cur || counts.renewable.has(cur) || open?.renewable) return out;
  const peak = Math.max(counts.peak.get(cur) ?? 0, open?.finite ?? 0);
  const first = Math.min(peak, Math.floor(counts.usual.get(cur) ?? 0));
  const ask = Math.max(1, first);
  spec.npcs.forEach((n, ni) => {
    const was = n.shop.map((e) => e.price);
    const over = was.filter((p) => p > peak);
    if (!over.length) return;
    const from = Math.min(...over);
    n.shop.forEach((e, si) => {
      const old = was[si]!;
      if (old <= peak) return;
      const said = `${tag}${n.id} sells ${e.item} for ${old} ${cur}, but the player never holds more than ${peak} ${cur} in this world, and nothing drops more.`;
      const path = `npcs[${ni}].shop[${si}].price`;
      if (!fix || spec.open || peak < 1) {
        out.push(issue("world.shop_unaffordable", path, said, `Lower the price to ${peak} or less, or give an enemy a ${cur} drop.`));
        return;
      }
      e.price = ask;
      const i = issue("world.shop_unaffordable", path, `${said} Lowered the price from ${old} to ${ask}, what a first play is expected to take in.`,
        `If ${old} mattered, put more ${cur} in chests and quest rewards, and restore it.`);
      i.fixed = true;
      out.push(i);
    });
    if (fix && !spec.open && peak >= 1) out.push(...keepOrder(spec, ni, was, from, ask, "world.shop_unaffordable", tag));
  });
  return out;
}

export function keepOrder(spec: GameSpec, ni: number, was: readonly number[], from: number, to: number, code: IssueCode, tag = ""): Issue[] {
  const n = spec.npcs[ni]!;
  const out: Issue[] = [];
  n.shop.forEach((e, si) => {
    if (e.price <= to || was[si]! >= from) return;
    const old = e.price;
    e.price = to;
    const i = issue(code, `npcs[${ni}].shop[${si}].price`, `${tag}${n.id} sold ${e.item} for less than a good that now costs ${to}. Lowered its price from ${old} to ${to}.`,
      `Restore ${old} together with the dearer good's price.`);
    i.fixed = true;
    out.push(i);
  });
  return out;
}

/** Check one built world; with `fix`, lower small shortfalls in `spec` and `world` in place. */
export function checkWorldCounts(spec: GameSpec, world: BuiltWorld, opts: { fix: boolean; label?: string }): WorldCheckResult {
  const issues: Issue[] = [];
  const tag = opts.label ? `${opts.label}: ` : "";
  let t = performance.now();
  const cache: ReachCache = new Map();
  let counts = countWorld(spec, world, cache);
  const lowered = opts.fix ? shopPrices(spec, counts, true, tag).filter((i) => i.fixed) : [];
  if (lowered.length) counts = countWorld(spec, world, cache);
  for (let round = 0; opts.fix && round < MAX_FIX_ROUNDS; round++) {
    // One fix per round, gates first: opening a gate can bring more copies into reach for everything after it.
    const ok = (sf: Shortfall) => sf.have >= 1 && sf.have >= Math.ceil(sf.need * LOWER_MIN_SHARE);
    const next = counts.shortfalls.find((sf) => sf.kind === "gate" && ok(sf)) ?? (counts.shortfalls.some((sf) => sf.kind === "gate") ? undefined : counts.shortfalls.find(ok));
    const fixable = next ? [next] : [];
    if (!fixable.length) break;
    let any = false;
    for (const sf of fixable) {
      const msg = describe(sf, counts);
      const paths = lower(spec, world, sf);
      if (!paths.length) continue;
      any = true;
      for (const path of paths) {
        const i = issue("world.count_lowered", path, `${tag}${msg} Lowered the count from ${sf.need} to ${sf.have}.`,
          `If ${sf.need} mattered, add ${sf.need - sf.have} treasure beats with ref "${sf.item}" before ${sf.region || "this point"} and restore it.`);
        i.fixed = true;
        issues.push(i);
      }
    }
    if (!any) break;
    counts = countWorld(spec, world, cache);
  }
  for (const sf of counts.shortfalls) issues.push(issue("world.count_short", sf.path, `${tag}${describe(sf, counts)}`, hintFor(sf)));

  // Met only out of quest order or through one choice: playable, but fragile.
  const short = new Set(counts.shortfalls.map((sf) => sf.path));
  const strict = countWorld(spec, world, cache, { strict: true });
  for (const sf of strict.shortfalls) {
    if (short.has(sf.path)) continue;
    short.add(sf.path);
    issues.push(issue("world.count_fragile", sf.path,
      `${tag}${describe(sf, strict).replace(/ when the player gets there\.$/, "")} when a player who hands over every delivery as soon as a quest asks, and counts no reward of a dialogue choice, gets there. Enough exist only if the player holds a delivery back or picks one particular choice.`,
      `${hintFor(sf)} Or give the copies a choice hands out on every branch.`));
  }
  const countMs = performance.now() - t;

  t = performance.now();
  for (const ci of generatorCheck(spec, world, counts.shortfalls.filter((sf) => sf.kind === "gate"))) {
    const ri = spec.regions.findIndex((r) => r.id === world.areas[ci.area]?.regionId || r.id === ci.area);
    if (ci.kind === "hidden") {
      issues.push(issue("world.person_hidden", ri >= 0 ? `regions[${ri}]` : "", `${tag}${ci.what} in ${ci.area}.`,
        "A world generator fault, not the spec's: build again on another seed, and report it if it stays."));
      continue;
    }
    issues.push(issue("world.check", ri >= 0 ? `regions[${ri}]` : "", `${tag}The world check flags ${ci.kind} in ${ci.area}: ${ci.what}.`,
      `Usually a generator limit; if a playtest also stalls there, simplify the beats of ${ci.area} near that spot.`));
  }
  issues.push(...placementIssues(spec, world, tag));
  // Islands promised by the brief: every district on its own land, joined only by bridges.
  for (const j of islandsJoined(spec, world)) {
    issues.push(issue("open.islands_joined", "", `${tag}The game asks for islands, but the land of ${j.a} and ${j.b} touches at ${j.x},${j.y} with no bridge between them.`,
      "A world generator fault, not the spec's: build again on another seed, and report it if it stays."));
  }
  const checkMs = performance.now() - t;

  // Shop prices against finite currency.
  issues.push(...lowered, ...shopPrices(spec, counts, false, tag));
  // #50: a line naming an enemy kind the built world never places (there, for a region's own banner).
  for (const h of worldEnemyHits(spec, world)) {
    const m = mechanicMessage(h);
    issues.push(issue("text.promise_unkept", h.path, `${tag}${m.message}`, m.hint));
  }
  const pass = stealthIssue(spec, world);
  if (pass) issues.push(issue("stealth.nothing_to_pass", "regions", `${tag}${pass.message}`, pass.hint));
  // Combat regions that are nearly empty for their size (#19).
  for (const sp of sparseAreas(spec, world)) {
    issues.push(issue("world.sparse_region", `regions[${sp.region}]`,
      `${tag}${sp.id} holds ${sp.enemies} ${sp.enemies === 1 ? "enemy" : "enemies"} in ${sp.size} ${sp.view === "side" ? "tiles of stage" : "walkable tiles"}; a region with an enemy mix should hold at least ${sp.need}.`,
      `Add a combat_room, ambush or gauntlet beat to ${sp.id}, or make it smaller.`));
  }
  return { issues, counts, ms: { check: checkMs, count: countMs } };
}

/**
 * #115: the currency of an open world as the spec pays it, counting only what the player can hold before
 * a shop matters. The world walk follows regional quest order and pickups; an open world pays mostly
 * through missions offered by givers, which it does not play.
 *
 * Finite: every give or spawn of it in any action list (stage, reward, dialogue, rule), mission reward
 * tiers (ECONOMY.reward, paid in the game's currency) and what the world places, less what the finale
 * pays: that comes after the last purchase that could matter.
 * Renewable, each only when the player can reach it without first paying more than the finite sum: a
 * tame herd animal that gives it (its food had for free or for a price within reach), an animal that
 * drops it, a side job (its vehicle and item had for free or within reach), a property with income (its
 * price within reach).
 */
export function openCurrency(spec: GameSpec, cur: string, counts: CountResult): { finite: number; renewable: boolean } {
  const finale = (q: GameSpec["quests"][number]) => q.mission?.kind === "finale" || (spec.win.kind === "quest" && spec.win.ref === q.id);
  let finite = (counts.specFinite.get(cur) ?? 0) + total(counts.placed.get(cur));
  for (const q of spec.quests) {
    if (finale(q)) {
      for (const a of [...q.rewards, ...q.stages.flatMap((st) => [...st.then, ...(st.begin ?? [])])]) if ((a.do === "give_item" || a.do === "spawn_item") && a.ref === cur) finite -= Math.max(1, a.n);
      continue;
    }
    if (q.mission && q.mission.reward > 0) finite += ECONOMY.reward[Math.min(5, q.mission.reward)] ?? 0;
  }
  finite = Math.max(0, finite);
  // Had without paying: given, placed, renewable, mined, crafted or dropped by an animal.
  const free = (item: string) => counts.specFinite.has(item) || counts.placed.has(item) || counts.renewable.has(item)
    || (spec.blocks ?? []).some((b) => b.drops.some((d) => d.item === item)) || (spec.recipes ?? []).some((r) => r.item === item)
    || (spec.creatures ?? []).some((c) => c.drops.some((d) => d.item === item));
  const within = (item: string) => free(item) || spec.npcs.some((n) => n.shop.some((e) => e.item === item && e.price <= finite));
  const propertyPrice = (p: NonNullable<GameSpec["properties"]>[number]) => PROPERTY.price[Math.max(0, Math.min(4, p.price - 1))] ?? Infinity;
  const vehicleWithin = (v: string) => {
    if (!v) return true;
    let given = false;
    forEachActionList(spec, (arr) => { for (const a of arr) if ((a.do === "give_vehicle" || a.do === "spawn_vehicle") && a.ref === v) given = true; });
    return given || spec.open?.startVehicle === v || (spec.vehicles ?? []).some((x) => x.id === v && x.traffic > 0)
      || (spec.properties ?? []).some((p) => p.vehicle === v && propertyPrice(p) <= finite)
      || spec.items.some((it) => it.kind === "vehicle" && it.ref === v && within(it.id));
  };
  const creatures = spec.creatures ?? [];
  const renewable = creatures.some((c) => c.kind === "herd" && c.gives === cur && !!c.food && within(c.food))
    || creatures.some((c) => c.drops.some((d) => d.item === cur))
    || (spec.jobs ?? []).some((j) => vehicleWithin(j.vehicle) && (!j.item || within(j.item)))
    || (spec.properties ?? []).some((p) => p.income > 0 && propertyPrice(p) <= finite);
  return { finite, renewable };
}

/** Static count issues the world contradicts: an item the generator scatters turned out plentiful. */
function reconcile(ctx: StageContext, c: CountResult): void {
  const spec = ctx.spec;
  for (const i of ctx.report.issues) {
    if (i.fixed || i.severity === "info") continue;
    if (i.code !== "quest.item_unobtainable" && i.code !== "item.unobtainable") continue;
    let item = "";
    let need = 1;
    let m = /^quests\[(\d+)\]\.stages\[(\d+)\]\.objective/.exec(i.path);
    if (m) { const o = spec.quests[Number(m[1])]?.stages[Number(m[2])]?.objective; item = o?.ref ?? ""; need = o?.n ?? 1; }
    m = /^items\[(\d+)\]$/.exec(i.path);
    if (m) item = spec.items[Number(m[1])]?.id ?? "";
    if (!item) continue;
    const exist = c.renewable.has(item) ? Infinity : total(c.placed.get(item)) + (c.specFinite.get(item) ?? 0) + (c.fromEnemies.get(item) ?? 0);
    if (exist >= need) {
      i.severity = "info";
      i.message += ` The built world settles it: it holds ${exist === Infinity ? "an unlimited supply" : exist} of ${item}.`;
    }
  }
}

export const worldStage: VerifyStage = {
  name: "world",
  kind: "dynamic",
  run(ctx) {
    timed(ctx, "world", () => {
      const seeds = ctx.options.seeds?.length ? ctx.options.seeds : [ctx.spec.meta.seed];
      const before = JSON.stringify(ctx.spec);
      const spec: GameSpec = structuredClone(ctx.spec);
      const label = (seed: number) => (seeds.length > 1 ? `seed ${seed}` : undefined);
      // The first seed's world is checked and, where safe, fixed in place (spec and world together).
      const first = checkWorldCounts(spec, worldFor(ctx, seeds[0]!), { fix: true, label: label(seeds[0]!) });
      if (JSON.stringify(spec) !== before) {
        ctx.spec = spec;
        const d = dyn(ctx);
        for (const s of [...d.worlds.keys()]) if (s !== seeds[0]) d.worlds.delete(s);
        restatic(ctx);
      }
      ctx.report.issues.push(...first.issues);
      reconcile(ctx, first.counts);
      for (const seed of seeds.slice(1)) {
        ctx.report.issues.push(...checkWorldCounts(ctx.spec, worldFor(ctx, seed), { fix: false, label: label(seed) }).issues);
      }
      if (hasDirections(ctx.spec)) for (const h of directionHits(ctx.spec, playedSeeds(ctx.spec).map((seed) => worldFor(ctx, seed)))) {
        const m = directionMessage(h);
        ctx.report.issues.push(issue("text.wrong_direction", h.path, m.message, m.hint));
      }
    });
  },
};

/**
 * After the world stage lowered a count, re-run the static checks on the fixed
 * spec and replace their unfixed findings, so the two layers report one story
 * (a static "only 1 guaranteed" next to a count the world already lowered to 1
 * would be stale).
 */
function restatic(ctx: StageContext): void {
  const old = ctx.static;
  if (!old) return;
  const stale = new Set(old.issues.filter((i) => !i.fixed));
  const fresh = runStatic(ctx.spec, old.options);
  const keep = ctx.report.issues.filter((i) => !stale.has(i));
  ctx.report.issues.length = 0;
  ctx.report.issues.push(...keep, ...fresh.issues.filter((i) => !i.fixed));
  ctx.static = fresh;
  ctx.spec = fresh.spec;
  dyn(ctx).hints = planHints(ctx);
}
