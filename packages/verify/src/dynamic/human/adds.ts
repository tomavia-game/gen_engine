import { HUMAN_ADDS, type GameSpec } from "@gen/spec";

export interface BossAdds {
  minions: string[];
  arena: string[];
  shared: string[];
}

export function bossAdds(spec: GameSpec, ref: string): BossAdds {
  const boss = spec.bosses.find((b) => b.id === ref);
  const ids = new Set(spec.enemies.map((e) => e.id));
  const minions = [...new Set((boss?.phases ?? []).flatMap((p) => p.attacks.map((a) => a.minion)).filter((m) => !!m && ids.has(m)))];
  const home = spec.regions.filter((r) => r.boss === ref);
  const elsewhere = new Set(spec.regions.filter((r) => r.boss !== ref).flatMap((r) => r.enemies.map((e) => e.enemy)));
  const mix = [...new Set(home.flatMap((r) => r.enemies.map((e) => e.enemy)).filter((e) => ids.has(e)))];
  return {
    minions,
    arena: mix.filter((e) => !elsewhere.has(e) && !minions.includes(e)),
    shared: mix.filter((e) => elsewhere.has(e) && !minions.includes(e)),
  };
}

export const hasAdds = (a: BossAdds) => a.minions.length > 0 || a.arena.length > 0;

export function withAdds(base: Record<string, number>, ref: string, a: BossAdds, mul: number): Record<string, number> {
  const out = { ...base };
  const r2 = (v: number) => Math.round(v * 100) / 100;
  const set = (k: string) => {
    const was = base[k] ?? 1;
    const v = r2(mul >= 1 ? was * mul : Math.min(was, Math.max(HUMAN_ADDS.floor, was * mul)));
    if (v === 1) delete out[k];
    else out[k] = v;
  };
  if (a.minions.length) set(`${ref}.minions`);
  for (const e of a.arena) set(`${e}.damage`);
  return out;
}
