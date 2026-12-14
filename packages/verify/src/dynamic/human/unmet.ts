/**
 * Bosses the game requires that the main playthrough never met (study issue #54).
 *
 * The human stage fights the bosses the mid-skill bot's main run met (`bossStarts`). A boss the spec requires but
 * the run never fought (a talk that advanced the main quest past its stage, a win reached another way, a run that
 * stopped before it) used to get no measurement and no word. Now each gets `human.boss_unmet`, and, when the boss
 * has a place in the built world, a fight from an injected situation that is judged and balanced like the others.
 */
import type { Action, BuiltWorld, GameSpec, Injection } from "@gen/spec";
import { WorldKnowledge } from "../knowledge";

export type BossNeed = "win" | "quest" | "gate";

/**
 * The boss the win condition names: the win's own boss, or the last `defeat` stage naming a boss in the win's quest
 * (or the main quest). The same rule as the pipeline's `finalBoss` (pipeline/src/stages/fixes.ts).
 */
export function winBoss(spec: GameSpec): string {
  if (spec.win.kind === "boss") return spec.win.ref;
  const q = spec.quests.find((x) => x.id === spec.win.ref) ?? spec.quests.find((x) => x.main);
  return [...(q?.stages ?? [])].reverse().find((st) => st.objective.type === "defeat" && spec.bosses.some((b) => b.id === st.objective.ref))?.objective.ref ?? "";
}

/** Every boss the game requires, with the strongest reason: the win names it, a main quest's stage, or a boss gate. */
export function requiredBosses(spec: GameSpec): { ref: string; need: BossNeed }[] {
  const out = new Map<string, BossNeed>();
  const isBoss = (r: string) => spec.bosses.some((b) => b.id === r);
  const win = winBoss(spec);
  if (win && isBoss(win)) out.set(win, "win");
  for (const q of spec.quests.filter((x) => x.main || x.id === spec.win.ref))
    for (const st of q.stages) if (st.objective.type === "defeat" && isBoss(st.objective.ref) && !out.has(st.objective.ref)) out.set(st.objective.ref, "quest");
  const gates = [...spec.objects.map((o) => o.gate), ...spec.regions.flatMap((r) => r.connections.map((c) => c.gate))];
  for (const g of gates) if (g?.kind === "boss" && isBoss(g.ref) && !out.has(g.ref)) out.set(g.ref, "gate");
  return [...out].map(([ref, need]) => ({ ref, need }));
}

/**
 * A situation to fight an unmet boss from: the latest stage start the main run recorded in the boss's region, or
 * failing that its latest stage start anywhere (the player as far on as the run got: items, abilities, flags), moved
 * into the boss's area (at its entrance unless the situation was already there), with every quest whose stage asks
 * for this boss set to that stage, so the fight counts as the quest says. On top, what beating the bosses before it
 * gives (`earlierBossGrants`): a run lost at an earlier boss never collected it, and a person reaching this fight would
 * have (code review 5, M2). Null when the boss has no place in the built world (nothing to fight).
 */
export function injectedStart(spec: GameSpec, world: BuiltWorld, stageStarts: readonly { at: Injection; seconds: number }[], ref: string): { at: Injection; seconds: number } | null {
  const pl = new WorldKnowledge(spec, world).placements(ref, "boss")[0];
  if (!pl) return null;
  const region = world.areas[pl.area]?.regionId;
  const sorted = [...stageStarts].sort((a, b) => b.seconds - a.seconds);
  const pick = sorted.find((s) => s.at.area && world.areas[s.at.area]?.regionId === region) ?? sorted[0];
  const base: Injection = pick ? structuredClone(pick.at) : {};
  if (base.area !== pl.area) {
    delete base.pos;
    delete base.anchor;
  }
  const granted = earlierBossGrants(spec, ref, base);
  const quests = { ...(base.quests ?? {}) };
  for (const q of spec.quests) {
    const i = q.stages.findIndex((st) => st.objective.type === "defeat" && st.objective.ref === ref);
    if (i >= 0 && (q.main || q.id === spec.win.ref || quests[q.id] !== undefined)) quests[q.id] = i;
  }
  return { at: { ...granted, area: pl.area, quests }, seconds: pick?.seconds ?? 0 };
}

/**
 * `at` with what beating each boss before `ref` gives added: bosses whose defeat stage comes earlier than `ref`'s in a
 * quest that asks for both, which the situation has not passed yet. A defeat gives the boss's certain drops (chance 1),
 * the `then` actions of its quest stage, and the actions of rules on its `boss_defeated` with no conditions: abilities,
 * items, flags and variables. (Upgrades have no place in an injection and are left out.)
 */
export function earlierBossGrants(spec: GameSpec, ref: string, at: Injection): Injection {
  const out: Injection = structuredClone(at);
  const earlier: string[] = [];
  for (const q of spec.quests) {
    const i = q.stages.findIndex((st) => st.objective.type === "defeat" && st.objective.ref === ref);
    if (i < 0) continue;
    const now = at.quests?.[q.id];
    q.stages.slice(0, i).forEach((st, j) => {
      if (st.objective.type !== "defeat" || !spec.bosses.some((b) => b.id === st.objective.ref)) return;
      // The situation is past that stage already (or the quest is done): its rewards are in hand.
      if (now !== undefined && (now === -1 || now > j)) return;
      if (!earlier.includes(st.objective.ref)) earlier.push(st.objective.ref);
      apply(out, st.then);
    });
  }
  for (const b of earlier) {
    for (const d of spec.bosses.find((x) => x.id === b)?.drops ?? []) if (d.chance >= 1) give(out, d.item, 1);
    for (const r of spec.rules) if (r.on === "boss_defeated" && r.ref === b && !r.if.length) apply(out, r.do);
  }
  return out;
}

function give(at: Injection, item: string, n: number): void {
  at.items = { ...(at.items ?? {}), [item]: Math.max(0, (at.items?.[item] ?? 0) + n) };
}

function apply(at: Injection, actions: readonly Action[]): void {
  for (const a of actions) {
    if (a.do === "grant_ability" && a.ref && !(at.abilities ?? []).includes(a.ref)) at.abilities = [...(at.abilities ?? []), a.ref];
    else if (a.do === "give_item" && a.ref) give(at, a.ref, a.n || 1);
    else if (a.do === "take_item" && a.ref) give(at, a.ref, -(a.n || 1));
    else if (a.do === "set_flag" && a.ref) at.flags = { ...(at.flags ?? {}), [a.ref]: true };
    else if (a.do === "clear_flag" && a.ref) at.flags = { ...(at.flags ?? {}), [a.ref]: false };
    else if (a.do === "set_var" && a.ref) at.vars = { ...(at.vars ?? {}), [a.ref]: a.n };
    else if (a.do === "add_var" && a.ref) at.vars = { ...(at.vars ?? {}), [a.ref]: (at.vars?.[a.ref] ?? 0) + a.n };
  }
}
