import { REVISION_BALANCE, type GameSpec } from "@gen/spec";
import { WORLD_DIALS, hasDial, turnDial, type WorldDial } from "./dials";

export type BalanceTarget = "game" | "boss" | "enemy" | "region" | "faction" | "world";
export type BalanceDirection = "easier" | "harder";

export interface BalanceOp {
  target: BalanceTarget;
  ref: string;
  direction: BalanceDirection;
  steps: 1 | 2;
  aspect?: "speed" | "power";
}

export type BossBias = Record<string, { hp: number; damage: number }>;

const SETTINGS = ["relaxed", "standard", "tough"] as const;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const r3 = (v: number) => Math.round(v * 1000) / 1000;

const signed = (op: BalanceOp) => (op.direction === "easier" ? -1 : 1) * op.steps;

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
      if ((WORLD_DIALS as readonly string[]).includes(op.ref) && hasDial(spec, op.ref as WorldDial)) out.push({ target: "world", ref: op.ref, direction, steps });
    } else out.push({ target: "game", ref: "", direction, steps, ...(op.aspect === "speed" ? { aspect: "speed" as const } : {}) });
  }
  return out;
}

function byName(spec: GameSpec, ref: string): string | undefined {
  const k = ref.trim().toLowerCase();
  if (!k) return undefined;
  for (const x of [...spec.bosses, ...spec.enemies, ...spec.regions]) if (x.name.toLowerCase() === k || x.id === k.replace(/\s+/g, "_")) return x.id;
  return undefined;
}

function finalBoss(spec: GameSpec) {
  return spec.bosses.find((b) => b.id === spec.win.ref) ?? spec.bosses.find((b) => spec.regions.some((r) => r.boss === b.id && r.id === spec.regions[spec.regions.length - 1]?.id)) ?? spec.bosses[spec.bosses.length - 1];
}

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
    const members = op.target === "faction" ? new Set((s.factions ?? []).find((x) => x.id === op.ref)?.members ?? []) : null;
    const inRegion = op.target === "region" ? new Set((s.regions.find((x) => x.id === op.ref)?.enemies ?? []).map((m) => m.enemy)) : null;
    const about = (e: GameSpec["enemies"][number]) => (op.target === "enemy" ? e.id === op.ref : members ? members.has(e.id) : inRegion ? inRegion.has(e.id) : true);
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
      for (const ph of b.phases) for (const a of ph.attacks) a.power = tier(a.power, d);
      if (before !== b.toughness) notes.push(`boss ${b.id}: toughness ${before} -> ${b.toughness}`);
    }
  }
  return { spec: s, notes };
}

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

export const harderBias = (bias: BossBias) => Object.values(bias).some((f) => f.hp > 1 || f.damage > 1);

export function softenBias(bias: BossBias): BossBias {
  const out: BossBias = {};
  for (const [id, f] of Object.entries(bias)) {
    const hp = f.hp > 1 ? r3(f.hp / REVISION_BALANCE.harder.hp) : f.hp;
    const damage = f.damage > 1 ? r3(f.damage / REVISION_BALANCE.harder.damage) : f.damage;
    if (Math.abs(hp - 1) > 0.01 || Math.abs(damage - 1) > 0.01) out[id] = { hp: Math.abs(hp - 1) <= 0.01 ? 1 : hp, damage: Math.abs(damage - 1) <= 0.01 ? 1 : damage };
  }
  return out;
}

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
