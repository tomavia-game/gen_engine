/**
 * Difficulty and balance revisions in code (docs/feedback/streams/e-revise.md, "The
 * revision pipeline", step 4). Triage reads "make the boss easier" as typed operations
 * with a direction and one or two steps; nothing here asks a model for a number.
 *
 * Two layers, because auto-balance (verify's balance stage) pulls every boss fight back
 * into its target window whatever the boss's tiers:
 *
 * 1. `applyBalanceOps(spec, ops)` moves tiers in the spec before verification: the
 *    game's difficulty setting (relaxed, standard, tough), an enemy's toughness, power
 *    and aggression, a region's difficulty, a boss's toughness. Enemy and region changes
 *    survive auto-balance (it only touches a region that is far outside its band).
 * 2. `biasBalance(balance, bias)` scales a boss's auto-balanced multipliers by
 *    REVISION_BALANCE per step after verification, so the fight really is easier or
 *    harder than the window auto-balance aims at. The bias is kept in the bundle's
 *    balance under `bias.<boss>.hp` and `bias.<boss>.damage` (the sim reads only
 *    `<id>.<stat>` and `<group>.<stat>` keys, so these are inert there), which lets a
 *    later revision of the same game apply it again after its own auto-balance
 *    (`carriedBias`) instead of silently undoing it.
 *
 * Stream G (difficulty) calls `applyBalanceOps` and `biasFor` directly.
 */
import { REVISION_BALANCE, type GameSpec } from "@gen/spec";
import { WORLD_DIALS, hasDial, turnDial, type WorldDial } from "./dials";

/**
 * "faction": the enemies that belong to a faction (`ref` its id): "the gang's gunmen hit harder". "world": one
 * world dial of an open world (`ref` a WORLD_DIALS name, dials.ts); for a dial "harder" means turned up (longer
 * days, deeper cold, stricter police) and "easier" turned down.
 */
export type BalanceTarget = "game" | "boss" | "enemy" | "region" | "faction" | "world";
export type BalanceDirection = "easier" | "harder";

/** One balance operation as triage reads it from the request. */
export interface BalanceOp {
  target: BalanceTarget;
  /** The boss, enemy, region or faction id, or the world dial's name; "" for the game. */
  ref: string;
  direction: BalanceDirection;
  steps: 1 | 2;
  /**
   * "speed": the request is about how fast enemies move ("slower", "faster"), not how hard they hit. Easier is
   * slower. Only enemies have a speed tier, so a speed request for a boss falls back to the ordinary change.
   * "power": how hard enemies hit ("hit harder"): their power tier alone. A boss falls back to the ordinary change.
   */
  aspect?: "speed" | "power";
}

/** Per boss: the bias factors to multiply its auto-balanced hp and damage multipliers by. */
export type BossBias = Record<string, { hp: number; damage: number }>;

const SETTINGS = ["relaxed", "standard", "tough"] as const;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const r3 = (v: number) => Math.round(v * 1000) / 1000;

/** The signed step count of an operation: negative is easier. */
const signed = (op: BalanceOp) => (op.direction === "easier" ? -1 : 1) * op.steps;

/**
 * Ops that name something the game does not have are dropped; a boss, enemy or region
 * op with an empty or unknown ref falls back to a sensible target (the last boss, the
 * whole game).
 */
export function resolveOps(spec: GameSpec, ops: readonly BalanceOp[]): BalanceOp[] {
  const out: BalanceOp[] = [];
  for (const op of ops) {
    const steps = (op.steps === 2 ? 2 : 1) as 1 | 2;
    const direction: BalanceDirection = op.direction === "harder" ? "harder" : "easier";
    const speed = op.aspect === "speed" || op.aspect === "power" ? { aspect: op.aspect } : {};
    if (op.target === "boss") {
      const ref = spec.bosses.some((b) => b.id === op.ref) ? op.ref : (spec.bosses.find((b) => b.id === byName(spec, op.ref)) ?? finalBoss(spec))?.id;
      if (ref) out.push({ target: "boss", ref, direction, steps });
      else out.push({ target: "game", ref: "", direction, steps });
    } else if (op.target === "enemy") {
      const ref = spec.enemies.some((e) => e.id === op.ref) ? op.ref : byName(spec, op.ref);
      if (ref && spec.enemies.some((e) => e.id === ref)) out.push({ target: "enemy", ref, direction, steps, ...speed });
    } else if (op.target === "region") {
      const ref = spec.regions.some((r) => r.id === op.ref) ? op.ref : byName(spec, op.ref);
      if (ref && spec.regions.some((r) => r.id === ref)) out.push({ target: "region", ref, direction, steps, ...speed });
    } else if (op.target === "faction") {
      const f = (spec.factions ?? []).find((x) => x.id === op.ref || x.name.trim().toLowerCase() === op.ref.trim().toLowerCase());
      if (f && f.members.some((m) => spec.enemies.some((e) => e.id === m))) out.push({ target: "faction", ref: f.id, direction, steps, ...speed });
    } else if (op.target === "world") {
      // A dial this game does not have changes nothing (triage names it back as missing).
      if ((WORLD_DIALS as readonly string[]).includes(op.ref) && hasDial(spec, op.ref as WorldDial)) out.push({ target: "world", ref: op.ref, direction, steps });
    } else out.push({ target: "game", ref: "", direction, steps, ...(op.aspect === "speed" ? { aspect: "speed" as const } : {}) });
  }
  return out;
}

/** An id from a name a model may have written instead of the id. */
function byName(spec: GameSpec, ref: string): string | undefined {
  const k = ref.trim().toLowerCase();
  if (!k) return undefined;
  for (const x of [...spec.bosses, ...spec.enemies, ...spec.regions]) if (x.name.toLowerCase() === k || x.id === k.replace(/\s+/g, "_")) return x.id;
  return undefined;
}

/** The boss the game is won by, else the last boss. */
function finalBoss(spec: GameSpec) {
  return spec.bosses.find((b) => b.id === spec.win.ref) ?? spec.bosses.find((b) => spec.regions.some((r) => r.boss === b.id && r.id === spec.regions[spec.regions.length - 1]?.id)) ?? spec.bosses[spec.bosses.length - 1];
}

/**
 * Apply balance operations to a spec's tiers. Returns a new spec and plain notes of what
 * moved; tiers are clamped to 1..5, region difficulty to 1..10, the setting to its three
 * values. Pure and deterministic.
 */
export function applyBalanceOps(spec: GameSpec, ops: readonly BalanceOp[]): { spec: GameSpec; notes: string[] } {
  const s: GameSpec = structuredClone(spec);
  const notes: string[] = [];
  const tier = (v: number, d: number) => clamp(Math.round(v + d), 1, 5);
  for (const op of resolveOps(s, ops)) {
    const d = signed(op);
    if (op.target === "world") {
      const n = turnDial(s, op.ref as WorldDial, d);
      if (n) notes.push(n);
      continue;
    }
    // The enemies an op is about: the enemy named, a faction's members, the enemies of the region named, or every enemy.
    const members = op.target === "faction" ? new Set((s.factions ?? []).find((x) => x.id === op.ref)?.members ?? []) : null;
    const inRegion = op.target === "region" ? new Set((s.regions.find((x) => x.id === op.ref)?.enemies ?? []).map((m) => m.enemy)) : null;
    const about = (e: GameSpec["enemies"][number]) => (op.target === "enemy" ? e.id === op.ref : members ? members.has(e.id) : inRegion ? inRegion.has(e.id) : true);
    // How fast enemies move, or how hard they hit: that one tier of the enemies the op is about. Nothing else moves.
    if ((op.aspect === "speed" || op.aspect === "power") && op.target !== "boss") {
      const k = op.aspect;
      for (const e of s.enemies) {
        if (!about(e)) continue;
        const next = tier(e[k], d);
        if (next !== e[k]) notes.push(`enemy ${e.id}: ${k} ${e[k]} -> ${next}`);
        e[k] = next;
      }
      continue;
    }
    if (op.target === "game") {
      const i = SETTINGS.indexOf(s.meta.difficulty);
      const next = SETTINGS[clamp((i < 0 ? 1 : i) + Math.sign(d) * Math.min(Math.abs(d), 2), 0, 2)]!;
      if (next !== s.meta.difficulty) notes.push(`difficulty: ${s.meta.difficulty} -> ${next}`);
      s.meta.difficulty = next;
    } else if (op.target === "enemy" || op.target === "faction") {
      for (const e of s.enemies.filter(about)) {
        const before = [e.toughness, e.power, e.aggression];
        e.toughness = tier(e.toughness, d);
        e.power = tier(e.power, d);
        e.aggression = tier(e.aggression, d);
        if (before.join() !== [e.toughness, e.power, e.aggression].join()) notes.push(`enemy ${e.id}: toughness ${before[0]} -> ${e.toughness}, power ${before[1]} -> ${e.power}, aggression ${before[2]} -> ${e.aggression}`);
      }
    } else if (op.target === "region") {
      const r = s.regions.find((x) => x.id === op.ref)!;
      const next = clamp(r.difficulty + d * REVISION_BALANCE.regionStep, 1, 10);
      if (next !== r.difficulty) notes.push(`region ${r.id}: difficulty ${r.difficulty} -> ${next}`);
      r.difficulty = next;
    } else {
      const b = s.bosses.find((x) => x.id === op.ref)!;
      const before = b.toughness;
      b.toughness = tier(b.toughness, d);
      // Attack power moves with toughness, so the fight's feel follows even before the bias.
      for (const ph of b.phases) for (const a of ph.attacks) a.power = tier(a.power, d);
      if (before !== b.toughness) notes.push(`boss ${b.id}: toughness ${before} -> ${b.toughness}`);
    }
  }
  return { spec: s, notes };
}

/**
 * The bias each boss gets from these operations: a boss op biases that boss, a region op
 * the region's boss, a game op every boss (the difficulty setting alone would be undone
 * by auto-balance for boss fights).
 */
export function biasFor(spec: GameSpec, ops: readonly BalanceOp[]): BossBias {
  const steps = new Map<string, number>();
  const add = (id: string, d: number) => steps.set(id, (steps.get(id) ?? 0) + d);
  for (const op of resolveOps(spec, ops)) {
    const d = signed(op);
    if (op.target === "boss") add(op.ref, d);
    else if (op.target === "region") {
      const boss = spec.regions.find((r) => r.id === op.ref)?.boss;
      if (boss) add(boss, d);
    } else if (op.target === "game") for (const b of spec.bosses) add(b.id, d);
  }
  const out: BossBias = {};
  for (const [id, n] of steps) {
    if (!n) continue;
    const k = clamp(n, -2, 2);
    const f = k < 0 ? REVISION_BALANCE.easier : REVISION_BALANCE.harder;
    out[id] = { hp: r3(f.hp ** Math.abs(k)), damage: r3(f.damage ** Math.abs(k)) };
  }
  return out;
}

const BIAS = "bias.";

/** The bias a stored bundle's balance carries from earlier revisions, for bosses the spec still has. */
export function carriedBias(balance: Record<string, number> | undefined, spec: GameSpec): BossBias {
  const out: BossBias = {};
  for (const [k, v] of Object.entries(balance ?? {})) {
    const m = /^bias\.(.+)\.(hp|damage)$/.exec(k);
    if (!m || !spec.bosses.some((b) => b.id === m[1])) continue;
    const row = (out[m[1]!] ??= { hp: 1, damage: 1 });
    row[m[2] as "hp" | "damage"] = v;
  }
  return out;
}

/** Combine two biases (multiplying), keeping the result within two steps either way. */
export function combineBias(a: BossBias, b: BossBias): BossBias {
  const out: BossBias = structuredClone(a);
  const lo = { hp: REVISION_BALANCE.easier.hp ** 2, damage: REVISION_BALANCE.easier.damage ** 2 };
  const hi = { hp: REVISION_BALANCE.harder.hp ** 2, damage: REVISION_BALANCE.harder.damage ** 2 };
  for (const [id, f] of Object.entries(b)) {
    const row = (out[id] ??= { hp: 1, damage: 1 });
    row.hp = r3(clamp(row.hp * f.hp, lo.hp, hi.hp));
    row.damage = r3(clamp(row.damage * f.damage, lo.damage, hi.damage));
  }
  for (const [id, f] of Object.entries(out)) if (f.hp === 1 && f.damage === 1) delete out[id];
  return out;
}

/**
 * Apply a bias to auto-balance's multipliers: `<boss>.hp` and `<boss>.damage` are scaled
 * (within REVISION_BALANCE's bounds) and the bias itself is recorded under `bias.` keys.
 * Earlier `bias.` keys are replaced.
 */
export function biasBalance(balance: Record<string, number>, bias: BossBias): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(balance)) if (!k.startsWith(BIAS)) out[k] = v;
  for (const [id, f] of Object.entries(bias)) {
    if (f.hp !== 1) out[`${id}.hp`] = r3(clamp((out[`${id}.hp`] ?? 1) * f.hp, REVISION_BALANCE.hp[0], REVISION_BALANCE.hp[1]));
    if (f.damage !== 1) out[`${id}.damage`] = r3(clamp((out[`${id}.damage`] ?? 1) * f.damage, REVISION_BALANCE.damage[0], REVISION_BALANCE.damage[1]));
    out[`${BIAS}${id}.hp`] = f.hp;
    out[`${BIAS}${id}.damage`] = f.damage;
  }
  return out;
}

/** True when a bias makes some boss harder (those need a confirming playtest). */
export const harderBias = (bias: BossBias) => Object.values(bias).some((f) => f.hp > 1 || f.damage > 1);

/** One step of a bias backed off toward 1 (a harder bias the bot could not beat). */
export function softenBias(bias: BossBias): BossBias {
  const out: BossBias = {};
  for (const [id, f] of Object.entries(bias)) {
    const hp = f.hp > 1 ? r3(f.hp / REVISION_BALANCE.harder.hp) : f.hp;
    const damage = f.damage > 1 ? r3(f.damage / REVISION_BALANCE.harder.damage) : f.damage;
    if (Math.abs(hp - 1) > 0.01 || Math.abs(damage - 1) > 0.01) out[id] = { hp: Math.abs(hp - 1) <= 0.01 ? 1 : hp, damage: Math.abs(damage - 1) <= 0.01 ? 1 : damage };
  }
  return out;
}

/**
 * One step of the named bosses' bias backed off toward the bias they had before (`from`): a step
 * the game's players could not take (confirm.ts fits). A boss back at `from` keeps that bias.
 */
export function backOffBias(bias: BossBias, from: BossBias, ids: readonly string[]): BossBias {
  const out: BossBias = structuredClone(bias);
  for (const id of ids) {
    const f = out[id];
    if (!f) continue;
    const base = from[id] ?? { hp: 1, damage: 1 };
    const step = (v: number, b: number, k: "hp" | "damage") => {
      if (Math.abs(v - b) <= 0.01) return b;
      const back = v > b ? v / REVISION_BALANCE.harder[k] : v / REVISION_BALANCE.easier[k];
      return (v > b ? back < b : back > b) || Math.abs(back - b) <= 0.01 ? b : r3(back);
    };
    const next = { hp: step(f.hp, base.hp, "hp"), damage: step(f.damage, base.damage, "damage") };
    if (Math.abs(next.hp - 1) <= 0.01 && Math.abs(next.damage - 1) <= 0.01) delete out[id];
    else out[id] = next;
  }
  return out;
}
