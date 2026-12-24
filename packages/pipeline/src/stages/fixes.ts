/**
 * Code-first fixes for what full verification (playtest bots, state
 * injection, auto-balance) reports. Each fix is a pure spec -> spec function
 * so the ladder can re-apply it after a model repair rebuilds the spec.
 */
import { parseSpec, type GameSpec, type Issue, type VerifyReport } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { isFactRule, promisesPeace, smoothDifficulty } from "@gen/verify";
import { pruneDangling } from "../compile/prune";
import { isFinaleGate } from "../compile/finale";
import { deadLocks } from "./locks";
import { keepCoreBeat, keepPuzzleBeat, NO_CORE, puzzleFlags, puzzleRegions, SIGN_ONLY_LAYOUTS, singleAllowed, type Core, type FailedAt } from "./core";

export type IssueClass = "nav" | "count" | "boss" | "room" | "engine" | "other";

/** Geometry and navigation: usually a fault of one generated world. */
const NAV = new Set(["playtest.unreachable", "playtest.softlock", "playtest.timeout", "inject.gate_open", "inject.gate_leaks", "world.build_failed", "playtest.push_stuck"]);
const ENGINE = new Set(["playtest.bot_error", "playtest.open_bot_error", "verify.stage_failed"]);
/** Something the route needs is missing or too scarce. */
const COUNT = /^(playtest\.objective_stuck|inject\.quest_stage|progress\.|item\.|quest\.|win\.|.*count)/;
/** A fight the mid-skill bot cannot win in time. */
// human.boss_hard: the chosen difficulty's human profile cannot win the fight even after balancing for it (verify's human stage).
// human.boss_floor_hard: still short of the difficulty's range with the multipliers at their floor; answered summons first (bossRound).
const BOSS = new Set(["inject.boss_phase", "balance.failed", "playtest.lost", "boss.too_tough", "human.boss_hard", "human.boss_floor_hard"]);

/**
 * A run lost in a place, not at a boss (#222, #235): the one-life run the test player lost outside a fight
 * (human.run_lost), or the mid bot's lost run whose note names no boss it gave up on. Answered by easing that place
 * (easeFix), never by softening a boss nobody struggled with.
 */
const ROOM = new Set(["human.run_lost"]);
const LOST_RUN = new Set(["balance.failed", "playtest.lost"]);

export function classify(i: Issue): IssueClass {
  if (ENGINE.has(i.code)) return "engine";
  if (ROOM.has(i.code)) return "room";
  // The bot's run note says "gave up on boss <id>" when a fight ended it; a run lost anywhere else is a place's doing.
  if (LOST_RUN.has(i.code) && /^regions\[\d+\]/.test(i.path) && !/gave up on boss|boss beat/.test(i.message)) return "room";
  if (BOSS.has(i.code)) return "boss";
  if (NAV.has(i.code)) return "nav";
  if (COUNT.test(i.code)) return "count";
  return "other";
}

/** Errors that block shipping. Checklist misses are design goals, reported but never blocking. */
export function blocking(report: VerifyReport): Issue[] {
  return report.issues.filter((i) => i.severity === "error" && !i.fixed && i.code !== "checklist.fail");
}

/**
 * Whether a report allows shipping: no blocking errors, and the mid-skill bot
 * won (or playtests did not run). One exception: a quest stage replayed from
 * an injected snapshot of the bot's own run (inject.quest_stage) that times
 * out does not block a game whose full playthrough the bot won, because that
 * playthrough already completed the same stage from the same state; the
 * replay only re-rolls the bot's route. Every other injection check (gates,
 * boss phases) still blocks. Only a whole playthrough counts as the win: a run
 * replayed from the first boss (PlaytestResult.from) does not.
 */
export function verdict(report: VerifyReport): { pass: boolean; played: boolean } {
  const played = report.playtests.length > 0;
  // Only a whole playthrough proves the game: a run replayed from the first boss (`from: "boss"`, the
  // balance re-check) shows the fights can be won with the final numbers, not that the game can be played through.
  const won = report.playtests.some((p) => p.outcome === "won" && !p.from);
  const errs = blocking(report).filter((i) => !(won && i.code === "inject.quest_stage"));
  return { pass: !errs.length && (!played || won), played };
}

/** Region id an issue points at (its path, or "region <id>" in its message). */
export function regionOf(spec: GameSpec, i: Issue): string | undefined {
  const m = /^regions\[(\d+)\]/.exec(i.path);
  if (m) return spec.regions[Number(m[1])]?.id;
  const r = /region (\w+)/.exec(i.message);
  return r && spec.regions.some((x) => x.id === r[1]) ? r[1] : undefined;
}

export function whereItFailed(spec: GameSpec, issues: readonly Issue[]): FailedAt | null {
  const played = (i: Issue) => (i.code.startsWith("playtest.") ? 0 : 1);
  for (const i of [...issues].sort((a, b) => played(a) - played(b))) {
    const place = spec.regions.find((r) => r.id === regionOf(spec, i))?.name;
    const what = FAILED[i.code];
    if (!place || !what) continue;
    const byPath = /^quests\[(\d+)\]\.stages\[(\d+)\]/.exec(i.path);
    const byName = /"(\w+) stage (\d+)\b/.exec(i.message) ?? /while working on: (\w+) stage (\d+)\b/.exec(i.message);
    const stage = byPath ? spec.quests[Number(byPath[1])]?.stages[Number(byPath[2])] : byName ? spec.quests.find((q) => q.id === byName[1])?.stages[Number(byName[2]) - 1] : undefined;
    const step = stage?.text.replace(/[.!]+$/, "");
    return { place, what: step && ON_A_STEP.has(i.code) ? `${what} on the step "${step}"` : what };
  }
  return null;
}

const FAILED: Record<string, string> = {
  "playtest.unreachable": "the test player got stuck there",
  "playtest.softlock": "the test player got stuck there",
  "playtest.objective_stuck": "the test player got stuck there",
  "playtest.timeout": "the test player ran out of time there",
  "playtest.lost": "the test player kept losing there",
  "balance.failed": "the test player kept losing there",
  "human.run_lost": "the test player kept losing there",
  "playtest.push_stuck": "a block there can get stuck where no push frees it",
  "inject.quest_stage": "the test player got stuck there",
  "inject.gate_open": "the test player could not get through a locked way there, even with what opens it",
  "inject.gate_leaks": "the test player could get round a locked door there",
};
const ON_A_STEP = new Set(["playtest.unreachable", "playtest.softlock", "playtest.objective_stuck", "playtest.timeout", "inject.quest_stage"]);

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
        // What it summons is part of the fight (study issue #53): one tier softer too, when nothing outside this boss's region meets it.
        for (const id of ownMinions(s, b.id)) {
          const e = s.enemies.find((x) => x.id === id)!;
          if (e.toughness <= 1 && e.power <= 1) continue;
          e.toughness = Math.max(1, e.toughness - 1);
          e.power = Math.max(1, e.power - 1);
          changes.push(`minion ${id}: toughness ${e.toughness}, power ${e.power}`);
        }
      }
      return { spec: finish(s), changes };
    },
  };
}

/**
 * Enemies boss `ref` summons that nothing else in the game uses (softening them changes nothing else). "Else" is
 * every way an enemy gets into play outside this fight: another region's mix, another boss's summons, the minion
 * of a spawner or splitter that is itself in play elsewhere, a behaviour's spawn_minion step, an open world's faction members and law ranks.
 */
export function ownMinions(spec: GameSpec, ref: string): string[] {
  const summoned = (b?: GameSpec["bosses"][number]) => (b?.phases ?? []).flatMap((p) => p.attacks.map((a) => a.minion)).filter((m) => !!m);
  const mine = new Set(summoned(spec.bosses.find((b) => b.id === ref)));
  const other = new Set<string>([
    ...spec.regions.filter((r) => r.boss !== ref).flatMap((r) => r.enemies.map((e) => e.enemy)),
    ...spec.bosses.filter((b) => b.id !== ref).flatMap(summoned),
    ...(spec.behaviors ?? []).flatMap((b) => b.states.flatMap((st) => [...st.enter, ...st.tick])).filter((x) => x.do === "spawn_minion" && !!x.ref).map((x) => x.ref),
    ...(spec.factions ?? []).flatMap((f) => [...f.members, ...f.ranks.map((r) => r.enemy)]),
  ]);
  // What a spawner or splitter that is itself in play elsewhere brings along is in play elsewhere too (to any depth).
  for (let grew = true; grew; ) {
    grew = false;
    for (const e of spec.enemies) if (e.minion && other.has(e.id) && !other.has(e.minion)) (other.add(e.minion), (grew = true));
  }
  return [...mine].filter((id) => !other.has(id) && spec.enemies.some((e) => e.id === id));
}

/**
 * The summon step (study issues #53 and #52): a phase with a `summon` attack and at least two other attacks loses the
 * summon, and then a shield its minions hold, so the fight's extra bodies go before the boss is shrunk further. A phase
 * that would be left with fewer than two attacks keeps them.
 */
export function summonFix(ids?: string[]): Fix {
  return {
    name: `summons${ids?.length ? `:${ids.join(",")}` : ""}`,
    apply(spec) {
      const s = clone(spec);
      const changes: string[] = [];
      for (const b of s.bosses) {
        if (ids?.length && !ids.includes(b.id)) continue;
        b.phases.forEach((p, i) => {
          // The summon first, then a shield its minions hold (it lasts until the player hunts them down), each only
          // while the phase keeps two other attacks.
          for (const kind of ["summon", "shield_phase"]) {
            const k = p.attacks.findIndex((a) => a.pattern === kind && (kind === "summon" || !!a.minion));
            if (k < 0 || p.attacks.length < 3) continue;
            p.attacks.splice(k, 1);
            changes.push(`boss ${b.id}: phase ${i + 1} ${kind === "summon" ? "no longer summons" : "no longer hides behind a shield of minions"}`);
          }
        });
      }
      return { spec: changes.length ? finish(s) : spec, changes };
    },
  };
}

/**
 * Boss ids the boss-class issues point at: by path (bosses[i]), or, for an issue with another path or none
 * (playtest.lost, balance.failed), a boss id its message names. Empty only when no issue names any boss.
 */
export function bossIds(spec: GameSpec, issues: readonly Issue[]): string[] {
  const boss = issues.filter((i) => classify(i) === "boss");
  const byPath = boss.map((i) => /bosses\[(\d+)\]/.exec(i.path)?.[1]).filter(Boolean).map((n) => spec.bosses[Number(n)]?.id).filter((x): x is string => !!x);
  const byName = boss.filter((i) => !/bosses\[\d+\]/.test(i.path)).flatMap((i) => spec.bosses.filter((b) => new RegExp(`\\b${b.id}\\b`).test(i.message)).map((b) => b.id));
  return [...new Set([...byPath, ...byName])];
}

/**
 * The code fixes for a boss-class failure in the ladder's first rung: the boss and its summons one tier softer (at
 * most twice), from the second round on the summon attack out of crowded phases, and a weapon that hurts when the
 * player holds none. Nothing here cuts a place.
 */
export function bossRound(spec: GameSpec, issues: readonly Issue[], applied: readonly Fix[]): Fix[] {
  const fixes: Fix[] = [];
  const ids = bossIds(spec, issues);
  const rounds = applied.filter((f) => f.name.startsWith("bosses")).length;
  // A fight multipliers could not ease (human.boss_floor_hard) is decided by what the boss brings along: the summon
  // step comes first, alone, and the boss's own tiers only if the game still fails after it.
  const floor = issues.some((i) => i.code === "human.boss_floor_hard");
  if ((floor || rounds >= 1) && !applied.some((f) => f.name.startsWith("summons"))) {
    // Summons are only taken from bosses a finding names. With none named (a loss whose message names no boss)
    // the last boss of the game is the one tried, never every boss: a boss that did not fail keeps its fight.
    const last = finalBoss(spec);
    const f = summonFix(ids.length ? ids : last ? [last] : undefined);
    if (f.apply(spec).changes.length) {
      if (floor) return [f];
      fixes.push(f);
    }
  }
  if (rounds < 2) fixes.unshift(bossFix(ids.length ? ids : undefined));
  return fixes;
}

/**
 * The simplification ladder's order for a failure that is only a lost or too-hard boss (study issue #53): the steps
 * that soften the fight come first, before anything that trims, opens or cuts places. Any other failure keeps the order.
 */
export function bossFirst<T extends { fix: Fix }>(steps: T[], issues: readonly Issue[]): T[] {
  if (!issues.length || !issues.every((i) => classify(i) === "boss")) return steps;
  const fight = (t: T) => t.fix.name === "softer" || t.fix.name.startsWith("summons");
  // After a floor finding the summons go before the boss's tiers.
  const floor = issues.some((i) => i.code === "human.boss_floor_hard");
  const first = steps.filter(fight).sort((a, b) => (floor ? Number(!a.fix.name.startsWith("summons")) - Number(!b.fix.name.startsWith("summons")) : 0));
  return [...first, ...steps.filter((t) => !fight(t))];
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
        // Hubs and climbs are the side layouts that fail most often; a stage is the reliable form.
        if (r.layout === "side_hub" || r.layout === "side_vertical") r.layout = "side_linear";
        const before = r.beats.length;
        r.beats = r.beats.filter((b) => !OPTIONAL_BEATS.has(b.beat) || !!b.ref);
        // Key, boss and ability gates stay: a flat stage still builds an ability's obstacle (worldgen side/linear.ts
        // exitGateFor, side/obstacles.ts abilityObstacle), and an ability gate is what an abilities game is (#243).
        const soft = (g: { kind: string } | undefined) => !!g && g.kind !== "key" && g.kind !== "boss" && g.kind !== "ability";
        for (const c of r.connections) if (soft(c.gate)) delete c.gate;
        for (const other of s.regions) for (const c of other.connections) if (c.to === r.id && soft(c.gate)) delete c.gate;
        changes.push(`region ${r.id}: ${r.layout}, ${before - r.beats.length} optional beats dropped, soft gates opened`);
      }
      return { spec: finish(s), changes };
    },
  };
}

/** Last resort: the main path only, every gate open, linear layouts, softer bosses, counts that exist. With a core (stages/core.ts) each region keeps one core beat. */
export function lastResortFixKeeping(core: Core = NO_CORE): Fix {
 return {
  name: "last_resort",
  apply(spec) {
    let s = clone(spec);
    const changes: string[] = [];
    const side = s.quests.filter((q) => !q.main && s.win.ref !== q.id);
    if (side.length) (s.quests = s.quests.filter((q) => !side.includes(q)), changes.push(`side quests removed: ${side.map((q) => q.id).join(", ")}`));
    let gates = 0;
    for (const r of s.regions) {
      if (r.layout === "side_hub") (r.layout = "side_linear"), changes.push(`region ${r.id}: side_linear`);
      r.beats = keepCoreBeat(core, r.id, r.beats, r.beats.filter((b) => !OPTIONAL_BEATS.has(b.beat) || !!b.ref));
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
}
export const lastResortFix: Fix = lastResortFixKeeping();

/* ------------------------------------------------ the simplification ladder */

/**
 * The player must defeat something but holds nothing that hurts: give the
 * primary weapon a plain swing (or an automatic shot when aiming is automatic).
 * Never in a game whose brief promises no fighting: there the fights go instead
 * (`peaceFix` in stages/promises.ts), and arming the player would break the promise.
 */
export const weaponFix: Fix = {
  name: "weapon",
  apply(spec) {
    if (promisesPeace(spec)) return { spec, changes: [] };
    const s = clone(spec);
    const w = s.weapons.find((x) => x.id === s.player.primary);
    const kind = s.player.aim === "auto" ? "auto_shot" : "melee_swing";
    if (w && (w.kind === "none" || w.kind === "heal_pulse")) {
      w.kind = kind;
      w.damage = Math.max(2, w.damage);
      return { spec: finish(s), changes: [`weapon ${w.id}: ${kind}`] };
    }
    if (!w) {
      s.weapons.push({
        id: "plain_strike", name: kind === "auto_shot" ? "Spark" : "Strike", kind, look: { tags: "small bright strike" }, damage: 2, speed: 3, range: 2,
        knockback: 2, element: "none", count: 1, spread: 0, pierce: 0, bounce: 0, homing: false, arc: false,
      } as GameSpec["weapons"][number]);
      s.player.primary = "plain_strike";
      return { spec: finish(s), changes: [`a plain ${kind} as the primary weapon`] };
    }
    return { spec, changes: [] };
  },
};

/**
 * Step 1 of the ladder: side quests, optional beats, custom behaviours and hidden objects go; the main path stays.
 *
 * With `keep` (gameplay elements on, docs/ELEMENTS.md) a behaviour it accepts stays: a library
 * element was proven fair and beatable, so it is rarely what makes a game unplayable, and cutting
 * it here would strip the elements from every game that needs any simplifying. `plainFix` cuts
 * what is kept if the game still fails.
 */
export function trimFixKeeping(keep?: (b: GameSpec["behaviors"][number]) => boolean, core: Core = NO_CORE): Fix {
 return {
  name: "trim",
  apply(spec) {
    const s = clone(spec);
    const changes: string[] = [];
    const side = s.quests.filter((q) => !q.main && s.win.ref !== q.id);
    if (side.length) (s.quests = s.quests.filter((q) => !side.includes(q)), changes.push(`side quests cut: ${side.map((q) => q.id).join(", ")}`));
    let beats = 0;
    for (const r of s.regions) {
      const n = r.beats.length;
      r.beats = keepCoreBeat(core, r.id, r.beats, r.beats.filter((b) => !OPTIONAL_BEATS.has(b.beat) || !!b.ref));
      beats += n - r.beats.length;
    }
    if (beats) changes.push(`${beats} optional beats cut`);
    const kept = keep ? s.behaviors.filter(keep) : [];
    if (s.behaviors.length > kept.length) {
      const ids = new Set(kept.map((b) => b.id));
      s.behaviors = kept;
      s.enemies.forEach((e) => (e.behavior = e.behavior && ids.has(e.behavior) ? e.behavior : ""));
      changes.push("custom behaviours cut");
    }
    const hidden = s.objects.filter((o) => o.hidden);
    if (hidden.length) (hidden.forEach((o) => (o.hidden = false)), changes.push(`${hidden.length} hidden objects shown`));
    return { spec: changes.length ? finish(s) : spec, changes };
  },
 };
}
export const trimFix: Fix = trimFixKeeping();

/** After trim kept library behaviours and the game still fails: every enemy goes back to its plain archetype. */
export const plainFix: Fix = {
  name: "plain",
  apply(spec) {
    if (!spec.behaviors.length) return { spec, changes: [] };
    const s = clone(spec);
    s.behaviors = [];
    s.enemies.forEach((e) => (e.behavior = ""));
    return { spec: finish(s), changes: ["library behaviours cut"] };
  },
};

/** Step 2: every gate but a boss gate opens; key-door and puzzle beats go with them, and the keys and plates they leave behind (stages/locks.ts). */
export const openFix: Fix = {
  name: "open",
  apply(spec) {
    const s = clone(spec);
    let gates = 0;
    for (const r of s.regions) for (const c of r.connections) if (c.gate && c.gate.kind !== "boss") (delete c.gate, gates++);
    for (const o of s.objects) if (o.gate && o.gate.kind !== "boss" && !isFinaleGate(o)) (delete o.gate, gates++);
    let beats = 0;
    for (const r of s.regions) {
      const n = r.beats.length;
      r.beats = r.beats.filter((b) => b.beat !== "key_door" && b.beat !== "puzzle");
      if (!r.beats.length) r.beats = [{ beat: "intro", ref: "" }];
      beats += n - r.beats.length;
    }
    const changes = [...(gates ? [`${gates} gates opened`] : []), ...(beats ? [`${beats} lock and puzzle beats cut`] : [])];
    if (!changes.length) return { spec, changes };
    // Keys to nothing and plates for doors that open by hand go with their locks (#67).
    const dead = deadLocks(finish(s), spec);
    return { spec: dead.spec, changes: [...changes, ...dead.changes] };
  },
};

const OTHER_PUZZLES: Partial<Record<GameSpec["regions"][number]["layout"], GameSpec["regions"][number]["layout"]>> = {
  top_dungeon: "top_chambers", top_chambers: "top_dungeon", side_hub: "side_linear", side_vertical: "side_linear",
};

export function puzzleKindFix(ids: () => string[]): Fix {
  return {
    name: "puzzle_kind",
    apply(spec) {
      const s = clone(spec);
      const here = ids();
      const changes: string[] = [];
      const flags = puzzleFlags(s);
      const opened = new Set<string>();
      for (const r of s.regions) {
        if (!here.includes(r.id)) continue;
        const other = OTHER_PUZZLES[r.layout];
        if (r.beats.some((b) => b.beat === "puzzle")) {
          if (!other) continue;
          changes.push(`region ${r.id}: ${r.layout} -> ${other}, its puzzles built another way`);
          r.layout = other;
          continue;
        }
        const own = [...flags].filter(([, place]) => place === r.id).map(([flag]) => flag);
        if (!own.length || SIGN_ONLY_LAYOUTS.has(r.layout)) continue;
        own.forEach((f) => opened.add(f));
        const end = r.beats.findIndex((b) => b.beat === "exit" || b.beat === "boss");
        r.beats.splice(end < 0 ? r.beats.length : end, 0, { beat: "puzzle", ref: "" });
        changes.push(`region ${r.id}: its own puzzle (${own.join(", ")}) replaced by one the level builds`);
      }
      if (!changes.length) return { spec, changes };
      const doors = new Set(s.rules.filter((r) => r.on === "flag_set" && opened.has(r.ref)).flatMap((r) => r.do.filter((a) => a.do === "open").map((a) => a.ref)));
      for (const c of s.regions.flatMap((r) => r.connections)) if (c.gate?.kind === "flag" && opened.has(c.gate.ref)) delete c.gate;
      for (const o of s.objects) if (o.gate?.kind === "flag" && (opened.has(o.gate.ref) || doors.has(o.id))) delete o.gate;
      const dead = deadLocks(finish(s), spec);
      return { spec: dead.spec, changes: [...changes, ...dead.changes] };
    },
  };
}

export function openAbilitiesFix(stuck: string[], core: Core): Fix {
  return {
    name: "open_abilities",
    apply(spec) {
      const s = clone(spec);
      const at = new Map<string, string[]>();
      const note = (ref: string, ...places: string[]) => at.set(ref, [...(at.get(ref) ?? []), ...places]);
      for (const r of s.regions) for (const c of r.connections) if (c.gate?.kind === "key") note(c.gate.ref, r.id, c.to);
      for (const o of s.objects) if (o.gate?.kind === "key") note(o.gate.ref, o.region);
      const clear = [...at].filter(([, places]) => !places.some((p) => stuck.includes(p))).map(([ref]) => ref);
      const kept = new Set(!core.locks ? [] : clear.length ? clear : [...at.keys()].slice(-1));
      const solve = core.puzzles ? puzzleRegions(s) : [];
      const calm = solve.filter((id) => !stuck.includes(id));
      const puzzles = new Set(calm.length ? calm : solve.slice(-1));
      const flags = puzzleFlags(s);
      const stays = (g: { kind: string; ref: string }) => g.kind === "boss" || (g.kind === "key" && kept.has(g.ref)) || (g.kind === "flag" && puzzles.has(flags.get(g.ref) ?? ""));
      let gates = 0;
      for (const x of [...s.regions.flatMap((r) => r.connections), ...s.objects]) if (x.gate && !stays(x.gate)) (delete x.gate, gates++);
      const doors = new Set(s.objects.filter((o) => o.gate?.kind === "key").map((o) => o.id));
      let beats = 0;
      for (const r of s.regions) {
        const n = r.beats.length;
        r.beats = r.beats.filter((b) => (b.beat !== "puzzle" || puzzles.has(r.id)) && (b.beat !== "key_door" || doors.has(b.ref) || kept.has(b.ref)));
        if (!r.beats.length) r.beats = [{ beat: "intro", ref: "" }];
        beats += n - r.beats.length;
      }
      if (!gates && !beats) return { spec, changes: [] };
      const dead = deadLocks(finish(s), spec);
      return { spec: dead.spec, changes: [`${gates} gates opened${kept.size ? `, the ways that need ${[...kept].join(", ")} kept locked` : ""}${puzzles.size ? `, the puzzles of ${[...puzzles].join(", ")} kept` : ""}`, ...(beats ? [`${beats} lock and puzzle beats cut`] : []), ...dead.changes] };
    },
  };
}

/** Step 3: the simplest layout per region (side hubs and climbs become linear stages, sprawling top layouts dungeons). */
export const layoutFix: Fix = {
  name: "layouts",
  apply(spec) {
    const s = clone(spec);
    const changes: string[] = [];
    for (const r of s.regions) {
      if (r.layout === "side_hub" || r.layout === "side_vertical") (changes.push(`region ${r.id}: ${r.layout} -> side_linear`), (r.layout = "side_linear"));
      else if (r.layout === "top_chambers" || r.layout === "top_overworld") (changes.push(`region ${r.id}: ${r.layout} -> top_dungeon`), (r.layout = "top_dungeon"));
      if (r.size === "L") (r.size = "M"), changes.push(`region ${r.id}: size M`);
    }
    return { spec: changes.length ? finish(s) : spec, changes };
  },
};

/** Beats a region keeps when its optional content is dropped: what the main path, its people and its boss need. */
const ESSENTIAL = new Set(["intro", "npc", "shop", "landmark", "treasure", "boss", "exit", "rest", "waves"]);

/**
 * Ease before cutting (stream A's clock tower): the regions where the bot got stuck are built one difficulty
 * tier lower. The side and top generators read the region's difficulty for gap widths, climb heights, hazard
 * density and enemy counts, so the same beats come out in a gentler form; nothing is cut. Tier 1 is the floor.
 * Applied twice in the ladder (two tiers) before `bare` cuts a beat. Deterministic: the world is built from the
 * spec, so the eased game is the one that ships.
 */
export function easeFix(ids: string[]): Fix {
  return {
    name: `ease:${ids.join(",")}`,
    apply(spec) {
      const s = clone(spec);
      const changes: string[] = [];
      for (const r of s.regions) {
        if (!ids.includes(r.id) || r.difficulty <= 1) continue;
        changes.push(`region ${r.id}: difficulty ${r.difficulty} -> ${r.difficulty - 1}`);
        r.difficulty -= 1;
      }
      return { spec: changes.length ? finish(s) : spec, changes };
    },
  };
}

/**
 * Step 5: the regions where the bot got stuck keep only their essential beats. With a core
 * (stages/core.ts, #38) a region written with core beats keeps the simplest one of them and
 * loses the rest: those beats are what the bot fails on, but without any the genre is gone.
 */
export function bareRegionsFix(ids: string[], core: Core = NO_CORE): Fix {
  return {
    name: `bare:${ids.join(",")}`,
    apply(spec) {
      const s = clone(spec);
      const changes: string[] = [];
      for (const r of s.regions) {
        if (!ids.includes(r.id)) continue;
        const n = r.beats.length;
        const before = r.beats;
        const kept = keepPuzzleBeat(core, r.id, before, keepCoreBeat(core, r.id, before, before.filter((b) => ESSENTIAL.has(b.beat) || (b.beat === "teach" && !!b.ref))));
        r.beats = kept.length ? kept : [{ beat: "intro", ref: "" }];
        const gone = [...new Set(before.filter((b) => !r.beats.includes(b)).map((b) => b.beat))];
        if (n !== r.beats.length) changes.push(`region ${r.id}: ${n - r.beats.length} beats cut${core === NO_CORE ? "" : ` (${gone.join(", ")})`}`);
      }
      return { spec: changes.length ? finish(s) : spec, changes };
    },
  };
}

/** The boss the win condition finally asks for, or "". */
export function finalBoss(spec: GameSpec): string {
  if (spec.win.kind === "boss") return spec.win.ref;
  const q = spec.quests.find((x) => x.id === spec.win.ref) ?? spec.quests.find((x) => x.main);
  return [...(q?.stages ?? [])].reverse().find((st) => st.objective.type === "defeat" && spec.bosses.some((b) => b.id === st.objective.ref))?.objective.ref ?? "";
}

/**
 * The guaranteed structure: the spine the brief promised and nothing else. The
 * start region and the final region (with its boss, if any); one main quest
 * (talk to the first person met, then beat the final boss or reach the final
 * region); no gates, rules, side content or middle regions. With `single`,
 * only the final region remains. These are the last steps of the ladder.
 *
 * With a core (stages/core.ts, #38) each kept region written with core beats keeps the
 * simplest one, and `single` is refused (no change) for a game whose core needs more than
 * one region or whose final region holds none of its core beats.
 */
export function spineFix(single: boolean, core: Core = NO_CORE): Fix {
  return {
    name: single ? "single" : "spine",
    apply(spec) {
      const s = clone(spec);
      const winBoss = finalBoss(s);
      const final = s.regions.find((r) => winBoss && r.boss === winBoss) ?? s.regions[s.regions.length - 1]!;
      if (single && !singleAllowed(core, final.id)) return { spec, changes: [] };
      const start = single ? final : s.regions.find((r) => r.id === s.start) ?? s.regions[0]!;
      const keep = new Set([start.id, final.id]);
      const cut = s.regions.filter((r) => !keep.has(r.id)).map((r) => r.id);
      s.regions = s.regions.filter((r) => keep.has(r.id));
      s.start = start.id;
      for (const r of s.regions) {
        r.connections = start === final ? [] : r.id === start.id ? [{ to: final.id }] : [{ to: start.id }];
        r.beats = keepPuzzleBeat(core, r.id, r.beats, keepCoreBeat(core, r.id, r.beats, r.beats.filter((b) => ESSENTIAL.has(b.beat))));
        if (r.id === final.id && r.boss && !r.beats.some((b) => b.beat === "boss")) r.beats.push({ beat: "boss", ref: r.boss });
        if (!r.beats.length) r.beats = [{ beat: "intro", ref: "" }];
      }
      const boss = final.boss && s.bosses.some((b) => b.id === final.boss) ? final.boss : "";
      s.bosses = s.bosses.filter((b) => s.regions.some((r) => r.boss === b.id));
      s.npcs = s.npcs.filter((n) => keep.has(n.region));
      const talks = new Set(s.npcs.map((n) => n.dialogue));
      s.dialogues = s.dialogues.filter((d) => talks.has(d.id) && d.nodes.every((n) => n.who === "player" || n.who === "narrator" || s.npcs.some((x) => x.id === n.who)));
      for (const n of s.npcs) if (!s.dialogues.some((d) => d.id === n.dialogue)) n.dialogue = "";
      s.objects = s.objects.filter((o) => keep.has(o.region) && !["door", "pressure_plate", "push_block", "switch"].includes(o.type));
      for (const o of s.objects) (delete o.gate, (o.hidden = false));
      s.rules = s.rules.filter((r) => isFactRule(s, r));
      s.behaviors = [];
      s.enemies.forEach((e) => (e.behavior = ""));
      const giver = s.npcs.find((n) => n.region === start.id && s.dialogues.some((d) => d.id === n.dialogue));
      const main = s.quests.find((q) => q.id === s.win.ref) ?? s.quests.find((q) => q.main);
      const stages: GameSpec["quests"][number]["stages"] = [];
      if (giver) stages.push({ text: `Talk to ${giver.name}`, objective: { type: "talk", ref: giver.id, to: "", n: 1 }, then: [] });
      if (boss) stages.push({ text: `Defeat ${s.bosses.find((b) => b.id === boss)!.name}`, objective: { type: "defeat", ref: boss, to: "", n: 1 }, then: [] });
      else if (start !== final) stages.push({ text: `Reach ${final.name}`, objective: { type: "reach", ref: final.id, to: "", n: 1 }, then: [] });
      if (s.win.kind === "survive") s.quests = [];
      else if (!stages.length) {
        s.win = { ...s.win, kind: "survive", ref: "", n: Math.max(60, s.win.n || 90) };
        s.quests = [];
      } else {
        const id = main?.id ?? "main_path";
        s.quests = [{ id, title: stages[stages.length - 1]!.text, desc: "", main: true, auto: true, stages, rewards: (main?.rewards ?? []).filter((a) => a.do === "win"), next: "" }];
        s.win = { ...s.win, kind: "quest", ref: id };
      }
      // Conversations may start, advance or wait on what was cut: they become plain talk.
      const plot = new Set(["start_quest", "set_flag", "advance_quest", "give_item", "take_item", "open", "reveal"]);
      for (const d of s.dialogues) {
        d.starts = d.starts.slice(-1).map((st) => ({ ...st, if: [] }));
        for (const n of d.nodes) {
          n.do = n.do.filter((a) => !plot.has(a.do));
          for (const c of n.choices) (c.if = []), (c.do = c.do.filter((a) => !plot.has(a.do)));
        }
      }
      // The regions between were the ramp: the final region must not now stand a cliff above the start (#19).
      const retiered = smoothDifficulty(s).map((c) => `${c.id} difficulty ${c.from} -> ${c.to}`);
      const changes = [`${single ? "single region" : "spine only"}: ${s.regions.map((r) => r.id).join(" -> ")}${cut.length ? `; regions cut: ${cut.join(", ")}` : ""}; main quest ${stages.map((x) => x.objective.type).join(" -> ") || "survive"}${retiered.length ? `; re-tiered: ${retiered.join(", ")}` : ""}`];
      let out = finish(s);
      for (const f of [bossFix(), countFix]) out = f.apply(out).spec;
      return { spec: out, changes };
    },
  };
}
