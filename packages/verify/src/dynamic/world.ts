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
 * It also reconciles the layers: a static count warning about an item the
 * generator scatters is downgraded to info when the built world holds enough.
 */
import type { BuiltWorld, GameSpec, Issue } from "@gen/spec";
import { checkWorld } from "@gen/worldgen";
import type { StageContext, VerifyStage } from "../pipeline";
import { countWorld, type CountResult, type ReachCache, type Shortfall } from "./count";
import { dyn, issue, planHints, timed, worldFor } from "./shared";
import { runStatic } from "../static";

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

/** Set a count in the spec (by path) and in the built world's matching gates. */
function lower(spec: GameSpec, world: BuiltWorld, sf: Shortfall): boolean {
  const m = /^(objects\[(\d+)\]\.gate|regions\[(\d+)\]\.connections\[(\d+)\]\.gate|quests\[(\d+)\]\.stages\[(\d+)\]\.objective)\.n$/.exec(sf.path);
  if (!m) return false;
  const target = m[2] !== undefined ? spec.objects[Number(m[2])]!.gate
    : m[3] !== undefined ? spec.regions[Number(m[3])]!.connections[Number(m[4])]!.gate
      : spec.quests[Number(m[5])]!.stages[Number(m[6])]!.objective;
  if (!target) return false;
  const old = target.n;
  target.n = sf.have;
  if (sf.kind === "gate") {
    for (const a of Object.values(world.areas)) {
      for (const s of a.spawns) { const g = s.props?.gate; if (g && g.kind === "items" && g.ref === sf.item && g.n === old) g.n = sf.have; }
      for (const e of a.exits) if (e.gate && e.gate.kind === "items" && e.gate.ref === sf.item && e.gate.n === old) e.gate.n = sf.have;
    }
  }
  return true;
}

export interface WorldCheckResult {
  issues: Issue[];
  counts: CountResult;
  ms: { check: number; count: number };
}

/** Check one built world; with `fix`, lower small shortfalls in `spec` and `world` in place. */
export function checkWorldCounts(spec: GameSpec, world: BuiltWorld, opts: { fix: boolean; label?: string }): WorldCheckResult {
  const issues: Issue[] = [];
  const tag = opts.label ? `${opts.label}: ` : "";
  let t = performance.now();
  const report = checkWorld(spec, world);
  const checkMs = performance.now() - t;
  for (const ci of report.issues) {
    const ri = spec.regions.findIndex((r) => r.id === world.areas[ci.area]?.regionId || r.id === ci.area);
    issues.push(issue("world.check", ri >= 0 ? `regions[${ri}]` : "", `${tag}The world check flags ${ci.kind} in ${ci.area}: ${ci.what}.`,
      `Usually a generator limit; if a playtest also stalls there, simplify the beats of ${ci.area} near that spot.`));
  }

  t = performance.now();
  const cache: ReachCache = new Map();
  let counts = countWorld(spec, world, cache);
  for (let round = 0; opts.fix && round < MAX_FIX_ROUNDS; round++) {
    // One fix per round, gates first: opening a gate can bring more copies into reach for everything after it.
    const ok = (sf: Shortfall) => sf.have >= 1 && sf.have >= Math.ceil(sf.need * LOWER_MIN_SHARE);
    const next = counts.shortfalls.find((sf) => sf.kind === "gate" && ok(sf)) ?? (counts.shortfalls.some((sf) => sf.kind === "gate") ? undefined : counts.shortfalls.find(ok));
    const fixable = next ? [next] : [];
    if (!fixable.length) break;
    let any = false;
    for (const sf of fixable) {
      const msg = describe(sf, counts);
      if (!lower(spec, world, sf)) continue;
      any = true;
      const i = issue("world.count_lowered", sf.path, `${tag}${msg} Lowered the count from ${sf.need} to ${sf.have}.`,
        `If ${sf.need} mattered, add ${sf.need - sf.have} treasure beats with ref "${sf.item}" before ${sf.region || "this point"} and restore it.`);
      i.fixed = true;
      issues.push(i);
    }
    if (!any) break;
    counts = countWorld(spec, world, cache);
  }
  for (const sf of counts.shortfalls) issues.push(issue("world.count_short", sf.path, `${tag}${describe(sf, counts)}`, hintFor(sf)));

  // Shop prices against finite currency.
  const cur = spec.progression.currency;
  if (cur && !counts.renewable.has(cur)) {
    const peak = counts.peak.get(cur) ?? 0;
    spec.npcs.forEach((n, ni) => n.shop.forEach((e, si) => {
      if (e.price > peak) {
        issues.push(issue("world.shop_unaffordable", `npcs[${ni}].shop[${si}].price`,
          `${tag}${n.id} sells ${e.item} for ${e.price} ${cur}, but the player never holds more than ${peak} ${cur} in this world, and nothing drops more.`,
          `Lower the price to ${peak} or less, or give an enemy a ${cur} drop.`));
      }
    }));
  }
  return { issues, counts, ms: { check: checkMs, count: performance.now() - t } };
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
    const exist = c.renewable.has(item) ? Infinity : total(c.placed.get(item)) + (c.specFinite.get(item) ?? 0);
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
