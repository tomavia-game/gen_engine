/**
 * Code-first fixes for what full verification (playtest bots, state
 * injection, auto-balance) reports. Each fix is a pure spec -> spec function
 * so the ladder can re-apply it after a model repair rebuilds the spec.
 */
import { parseSpec, type GameSpec, type Issue, type VerifyReport } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { pruneDangling } from "../compile/prune";

export type IssueClass = "nav" | "count" | "boss" | "other";

/** Geometry and navigation: usually a fault of one generated world. */
const NAV = new Set(["playtest.unreachable", "playtest.softlock", "playtest.timeout", "playtest.bot_error", "inject.gate_open", "inject.gate_leaks", "world.build_failed", "verify.stage_failed"]);
/** Something the route needs is missing or too scarce. */
const COUNT = /^(playtest\.objective_stuck|inject\.quest_stage|progress\.|item\.|quest\.|win\.|.*count)/;
/** A fight the mid-skill bot cannot win in time. */
const BOSS = new Set(["inject.boss_phase", "balance.failed", "playtest.lost", "boss.too_tough"]);

export function classify(i: Issue): IssueClass {
  if (BOSS.has(i.code)) return "boss";
  if (NAV.has(i.code)) return "nav";
  if (COUNT.test(i.code)) return "count";
  return "other";
}

/** Errors that block shipping. Checklist misses are design goals, reported but never blocking. */
export function blocking(report: VerifyReport): Issue[] {
  return report.issues.filter((i) => i.severity === "error" && !i.fixed && i.code !== "checklist.fail");
}

/** Whether a report allows shipping: no blocking errors, and the mid-skill bot won (or playtests did not run). */
export function verdict(report: VerifyReport): { pass: boolean; played: boolean } {
  const played = report.playtests.length > 0;
  const won = report.playtests.some((p) => p.outcome === "won");
  return { pass: !blocking(report).length && (!played || won), played };
}

/** Region id an issue points at (its path, or "region <id>" in its message). */
export function regionOf(spec: GameSpec, i: Issue): string | undefined {
  const m = /^regions\[(\d+)\]/.exec(i.path);
  if (m) return spec.regions[Number(m[1])]?.id;
  const r = /region (\w+)/.exec(i.message);
  return r && spec.regions.some((x) => x.id === r[1]) ? r[1] : undefined;
}

export interface Fix {
  name: string;
  apply(spec: GameSpec): { spec: GameSpec; changes: string[] };
}

const clone = (s: GameSpec): GameSpec => JSON.parse(JSON.stringify(s));
const finish = (s: GameSpec): GameSpec => {
  pruneDangling(s, () => {});
  return parseSpec(s);
};

/** The k-th alternative world seed: the runtime builds the world from meta.seed, so this is what ships. */
export function seedFix(k: number): Fix {
  return {
    name: `seed+${k}`,
    apply(spec) {
      const s = clone(spec);
      s.meta.seed = (spec.meta.seed + k * 7919) % 2_147_483_647;
      return { spec: s, changes: [`world seed ${spec.meta.seed} -> ${s.meta.seed}`] };
    },
  };
}

/** Items the built world actually holds, from pickups and containers, plus gifts and start items. */
export function worldSupply(spec: GameSpec): Map<string, number> {
  const supply = new Map<string, number>();
  const add = (item: string, n = 1) => item && supply.set(item, (supply.get(item) ?? 0) + n);
  try {
    const world = buildWorld(spec, spec.meta.seed);
    for (const a of Object.values(world.areas)) {
      for (const sp of a.spawns) {
        if (sp.kind === "pickup") add(sp.ref);
        else if (sp.props?.item) add(sp.props.item);
      }
    }
  } catch {
    /* an unbuildable world supplies nothing; other fixes handle it */
  }
  for (const it of spec.player.items) add(it.item, it.n);
  const acts = [...spec.rules.flatMap((r) => r.do), ...spec.quests.flatMap((q) => [...q.rewards, ...q.stages.flatMap((s) => s.then)]), ...spec.dialogues.flatMap((d) => d.nodes.flatMap((n) => [...n.do, ...n.choices.flatMap((c) => c.do)]))];
  for (const a of acts) if (a.do === "give_item" || a.do === "spawn_item") add(a.ref, Math.max(1, a.n));
  return supply;
}

/** Lower required counts to what the built world holds; where nothing exists, place one as treasure. */
export const countFix: Fix = {
  name: "counts",
  apply(spec) {
    const s = clone(spec);
    const changes: string[] = [];
    const supply = worldSupply(s);
    const repeatable = (item: string) => s.npcs.some((n) => n.shop.some((x) => x.item === item)) || s.enemies.some((e) => e.drops.some((d) => d.item === item)) || s.bosses.some((b) => b.drops.some((d) => d.item === item));
    const fit = (item: string, n: number, where: string): number => {
      if (repeatable(item)) return n;
      const have = supply.get(item) ?? 0;
      if (have >= n) return n;
      if (have === 0) {
        const r = s.regions[0]!;
        const at = r.beats.findIndex((b) => b.beat === "exit" || b.beat === "boss");
        r.beats.splice(at >= 0 ? at : r.beats.length, 0, { beat: "treasure", ref: item });
        supply.set(item, 1);
        changes.push(`${where}: no ${item} in the world; placed one in ${r.id}`);
        return 1;
      }
      changes.push(`${where}: needed ${n} ${item}, the world holds ${have}; lowered`);
      return have;
    };
    for (const q of s.quests) for (const st of q.stages) {
      if (st.objective.type === "collect" || st.objective.type === "deliver") st.objective.n = fit(st.objective.ref, st.objective.n, `quest ${q.id}`);
    }
    for (const g of [...s.regions.flatMap((r) => r.connections), ...s.objects].map((x) => x.gate)) {
      if (g?.kind === "items") g.n = fit(g.ref, g.n, `items gate on ${g.ref}`);
    }
    return { spec: finish(s), changes };
  },
};

/** Softer bosses: one toughness tier, one power and speed tier per attack, at most three phases. */
export function bossFix(ids?: string[]): Fix {
  return {
    name: `bosses${ids?.length ? `:${ids.join(",")}` : ""}`,
    apply(spec) {
      const s = clone(spec);
      const changes: string[] = [];
      for (const b of s.bosses) {
        if (ids?.length && !ids.includes(b.id)) continue;
        if (b.toughness > 1) b.toughness--;
        for (const p of b.phases) for (const a of p.attacks) (a.power = Math.max(1, a.power - 1)), (a.speed = Math.max(1, a.speed - 1));
        if (b.phases.length > 3) b.phases = [b.phases[0]!, ...b.phases.slice(-2)];
        b.phases.forEach((p, i) => (p.untilHpPct = i === b.phases.length - 1 ? 0 : Math.round(100 - (100 / b.phases.length) * (i + 1))));
        changes.push(`boss ${b.id}: toughness ${b.toughness}, attacks one tier softer, ${b.phases.length} phases`);
      }
      return { spec: finish(s), changes };
    },
  };
}

const OPTIONAL_BEATS = new Set(["secret", "maze", "moving_platforms", "choice", "ambush"]);

/** A region that keeps failing across worlds: linear layout, no optional beats, no soft gates around it. */
export function regionFix(ids: string[]): Fix {
  return {
    name: `simplify:${ids.join(",")}`,
    apply(spec) {
      const s = clone(spec);
      const changes: string[] = [];
      for (const r of s.regions) {
        if (!ids.includes(r.id)) continue;
        if (r.layout === "side_hub") r.layout = "side_linear";
        const before = r.beats.length;
        r.beats = r.beats.filter((b) => !OPTIONAL_BEATS.has(b.beat) || !!b.ref);
        for (const c of r.connections) if (c.gate && c.gate.kind !== "key" && c.gate.kind !== "boss") delete c.gate;
        for (const other of s.regions) for (const c of other.connections) if (c.to === r.id && c.gate && c.gate.kind !== "key" && c.gate.kind !== "boss") delete c.gate;
        changes.push(`region ${r.id}: ${r.layout}, ${before - r.beats.length} optional beats dropped, soft gates opened`);
      }
      return { spec: finish(s), changes };
    },
  };
}

/** Last resort: the main path only, every gate open, linear layouts, softer bosses, counts that exist. */
export const lastResortFix: Fix = {
  name: "last_resort",
  apply(spec) {
    let s = clone(spec);
    const changes: string[] = [];
    const side = s.quests.filter((q) => !q.main && s.win.ref !== q.id);
    if (side.length) (s.quests = s.quests.filter((q) => !side.includes(q)), changes.push(`side quests removed: ${side.map((q) => q.id).join(", ")}`));
    let gates = 0;
    for (const r of s.regions) {
      if (r.layout === "side_hub") (r.layout = "side_linear"), changes.push(`region ${r.id}: side_linear`);
      r.beats = r.beats.filter((b) => !OPTIONAL_BEATS.has(b.beat) || !!b.ref);
      for (const c of r.connections) if (c.gate && c.gate.kind !== "boss") (delete c.gate, gates++);
    }
    for (const o of s.objects) {
      if (o.gate && o.gate.kind !== "boss") (delete o.gate, gates++);
      o.hidden = false;
    }
    if (gates) changes.push(`${gates} gates opened`);
    if (s.behaviors.length) (s.behaviors = [], s.enemies.forEach((e) => (e.behavior = "")), changes.push("custom behaviours removed"));
    s = finish(s);
    for (const f of [bossFix(), countFix]) {
      const r = f.apply(s);
      s = r.spec;
      changes.push(...r.changes);
    }
    return { spec: s, changes };
  },
};
