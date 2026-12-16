/**
 * Objectives where the guide has no single place to point, or where following it is
 * not enough to finish: the bot's own skills take over. Everything else follows the
 * guide (director.ts).
 *
 * - escape: lose the wanted level (drive.ts).
 * - chase: drive after the target, ram it and shoot it (chase.ts).
 * - gather: mine the nearest block that drops the item (a better tool first if needed).
 * - craft: plan the recipe tree and craft the remaining count.
 * - build: get the block items, then place them on the sparse grid around home (or the
 *   stage's `to` landmark).
 * - collect of something mined or crafted: make it; a recipe that loops back on itself sends the planner to the
 *   item's other recipes, blocks, enemy drops and shops (survival.ts `need`, issue #217).
 * - tame: get the food, find the animal, feed it (wild.ts).
 * - tail: keep the target within the band the tail gauge shows (tail.ts).
 * - job: start the side job where the sim offers it (then the guide leads, step by step).
 * - buy: buy the property at its door when the money is there, else start a side job.
 */
import { Flag, NO_INPUT, type Objective } from "@gen/spec";
import type { OpenBot } from "./bot";
import type { Goal } from "./types";
import { fishable, tameGoal } from "./wild";
import { exploreGoal } from "./explore";
import { tailGoal } from "./tail";

export function skillGoal(bot: OpenBot, quest: string, o: Objective): Goal | null {
  const st = bot.state;
  const qv = st.quests.find((q) => q.id === quest);
  const left = qv ? Math.max(1, qv.goal - qv.progress) : Math.max(1, o.n);
  const s = bot.survival;
  // X1: discover stages, and any step while up on a roof or on the way up to one (explore.ts).
  const ex = exploreGoal(bot, o);
  if (ex) return ex;
  // Blocks, stations and building exist only in the open world: from inside a building or a special region
  // (the stage began there), go back outside first.
  // Not while on the way to a shop counter in here to buy what the stage needs (survival.ts otherSource).
  const buying = bot.shopping.some((p) => st.areaId.startsWith("int_") && bot.body.know.placements(p.npc, "npc").some((pl) => pl.area === st.areaId));
  if (s && !buying && (o.type === "gather" || o.type === "craft" || o.type === "build" || (o.type === "collect" && s.have(o.ref) < Math.max(1, o.n)))) {
    const out = bot.wayOut();
    if (out) return { kind: "go", area: st.areaId, x: out.x, y: out.y, r: 0, why: `back outside to ${o.type} ${o.ref}`, exit: true };
  }
  switch (o.type) {
    case "escape": {
      if ((st.open?.wanted?.level ?? 0) > 0) return { kind: "escape", why: "lose the wanted level" };
      // Out of a gang's sight, with no stars to lose: someone hostile is near, so leave for the named place that
      // puts the most ground between them and the player (the stage passes once none of them sees the player; it
      // no longer passes in its first tick, so standing still in their sight is a softlock: flesh-f make_gta, ride_out).
      if (!o.ref || !bot.area().open) return null;
      const me = bot.me();
      const foes = st.entities.filter((e) => e.kind === "enemy" && e.hp > 0 && (e.flags & Flag.Hostile) !== 0 && Math.hypot(e.x - me.x, e.y - me.y) < 60);
      if (!foes.length) return null;
      let best: { x: number; y: number } | null = null;
      let bs = -Infinity;
      for (const poi of bot.area().open?.pois ?? []) {
        const d = poi.door ?? poi;
        const mine = Math.hypot(d.x - me.x, d.y - me.y);
        if (mine < 30 || mine > 140) continue;
        const theirs = Math.min(...foes.map((e) => Math.hypot(d.x - e.x, d.y - e.y)));
        // Far from them, and not past them: a place nearer to them than to the player is the wrong way.
        const score = theirs - mine * 0.5 - (theirs < mine ? 100 : 0);
        if (score > bs) (bs = score), (best = { x: d.x, y: d.y });
      }
      if (!best) return null;
      return { kind: "go", area: st.areaId, x: best.x, y: best.y, r: 2, why: `get out of sight of ${o.ref}` };
    }
    case "chase": {
      // The target the quest marks (its live entity), else the nearest one of that kind in sight.
      const t = qv?.target?.entity;
      const me = bot.me();
      let e = t !== undefined ? st.entities.find((x) => x.id === t) : undefined;
      if (!e) {
        let bd = Infinity;
        for (const x of st.entities) {
          if (x.ref !== o.ref || x.hp <= 0) continue;
          const d = Math.hypot(x.x - me.x, x.y - me.y);
          if (d < bd) (bd = d), (e = x);
        }
      }
      return e ? { kind: "chase", area: st.areaId, entity: e.id, x: e.x, y: e.y, why: `chase ${o.ref}` } : null;
    }
    case "tail":
      return tailGoal(bot, o);
    case "gather": {
      if (!s) return null;
      return s.mineFor(o.ref, `gather ${o.ref} (${left} more)`, 0, new Set()) ?? null;
    }
    case "craft": {
      if (!s) return null;
      const rs = s.recipesFor(o.ref);
      if (!rs.length) return { kind: "stuck", why: `craft ${o.ref}`, note: `no known recipe makes ${o.ref}` };
      // The first recipe whose tree does not loop back on itself (issue #217); the first one's verdict otherwise.
      let first: Goal | null = null;
      for (const r of rs) {
        const g = s.make(r, Math.ceil(left / Math.max(1, r.n ?? 1)), `craft ${left} ${o.ref}`);
        if (!g || g.kind !== "stuck") return g;
        first ??= g;
      }
      return first;
    }
    case "build": {
      if (!s) return null;
      // No block named ("build 4 blocks at the camp"): the sim counts any built block, light or station placed
      // there, so a person picks what they hold, else the cheapest to make (a wall of planks).
      const ref = o.ref || anyBuildBlock(s);
      const b = s.blocks.get(ref);
      if (!b?.item) return { kind: "stuck", why: `build ${ref || "a block"}`, note: ref ? `block ${ref} has no item to place` : "no block can be placed" };
      if (s.have(b.item) < 1) return s.need(b.item, left, `build ${left} ${ref}`);
      const to = o.to ? bot.body.know.anchor(o.to)[0] : undefined;
      return s.placeGoal(b.item, `place ${ref} (${left} more)`, to && to.area === st.areaId ? to : undefined);
    }
    case "tame":
      return tameGoal(bot, o);
    case "collect": {
      if (!s || s.have(o.ref) >= Math.max(1, o.n)) return null;
      const made = s.recipeFor(o.ref) || [...s.blocks.values()].some((b) => b.drops?.some((d) => d.item === o.ref)) || (bot.spec.creatures ?? []).some((c) => c.kind !== "fish" && c.drops.some((d) => d.item === o.ref)) || fishable(bot, o.ref);
      return made ? s.need(o.ref, Math.max(1, o.n), `have ${o.n} ${o.ref}`) : null;
    }
    // C1 side jobs: start the job when the sim offers it here; while it runs the guide points at each fare,
    // door or target (the director keeps the bot at the wheel for a driving job).
    case "job": {
      const jv = st.open?.job;
      if (jv?.state === "offer" && (!o.ref || jv.job === o.ref)) {
        bot.step({ ...NO_INPUT, ui: { type: "job", job: jv.job } });
        return { kind: "skill", name: "job", why: `start ${jv.name}` };
      }
      return null;
    }
    // C1 property: buy it at its door once the money is there; short of it, start a side job the sim offers
    // here (the guide sends the bot to one) and earn the rest.
    case "buy": {
      const pv = st.open?.properties?.find((p) => p.id === o.ref);
      const money = st.open?.money ?? 0;
      if (pv && !pv.owned && pv.here && money >= pv.price) {
        bot.step({ ...NO_INPUT, ui: { type: "buy_property", property: pv.id } });
        return { kind: "skill", name: "buy", why: `buy ${pv.name}` };
      }
      const jv = st.open?.job;
      if (pv && !pv.owned && money < pv.price && jv?.state === "offer") {
        bot.step({ ...NO_INPUT, ui: { type: "job", job: jv.job } });
        return { kind: "skill", name: "job", why: `start ${jv.name} to earn for ${pv.name}` };
      }
      return null;
    }
    default:
      return null;
  }
}

/**
 * The block to build for a stage that names none: one whose item is held (most first), else the built block
 * or light whose item has the cheapest recipe (fewest inputs, no station), never a station when a wall will do.
 */
function anyBuildBlock(s: NonNullable<OpenBot["survival"]>): string {
  const cands = [...s.blocks.values()].filter((b) => (b.kind === "built" || b.kind === "light" || b.kind === "station") && b.item);
  const held = cands.filter((b) => s.have(b.item) > 0).sort((a, z) => s.have(z.item) - s.have(a.item) || a.id.localeCompare(z.id));
  if (held[0]) return held[0].id;
  const cost = (b: (typeof cands)[number]) => {
    const r = s.recipeFor(b.item);
    if (!r) return Infinity;
    return r.inputs.reduce((n, i) => n + i.n, 0) / Math.max(1, r.n ?? 1) + (r.station ? 3 : 0) + (b.kind === "station" ? 10 : 0) + (b.object ? 5 : 0);
  };
  return cands.sort((a, z) => cost(a) - cost(z) || a.id.localeCompare(z.id))[0]?.id ?? "";
}
