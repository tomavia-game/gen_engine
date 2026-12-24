import { plural, type BossPattern, type GameSpec } from "@gen/spec";
import { shieldHolder, textKinds, untrueLines, vaguePhaseBanners } from "@gen/verify";
import { getText } from "./keys";

const ANSWER: Record<BossPattern, string> = {
  charge: "Step out of the charge",
  slam: "Get clear of the slam",
  fan: "Keep moving between the shots",
  ring: "Find the gap in the shots",
  spiral: "Find the gap in the shots",
  aimed_burst: "Keep moving between the shots",
  rain: "Stay off the marked ground",
  summon: "Deal with the helpers first",
  laser_sweep: "Get off the painted line",
  leap: "Move off the growing shadow",
  teleport_strike: "Keep moving, the next hit comes from beside you",
  wall: "Slip through the gap",
  spikes: "Stay off the marked ground",
  shield_phase: "Break the glowing pylons to drop the shield",
  bomb_lob: "Keep out of the pools",
  sweep_melee: "Keep your distance",
  dash_combo: "Dodge more than once",
  enrage: "",
};

export function phaseAnswer(spec: GameSpec, boss: string, phase: number): string {
  const phases = spec.bosses.find((b) => b.id === boss)?.phases ?? [];
  const seen = new Set(phases.slice(0, Math.max(0, phase - 1)).flatMap((p) => p.attacks.map((a) => a.pattern)));
  const now = (phases[phase - 1]?.attacks ?? []).map((a) => a.pattern);
  const pick = now.find((p) => p === "shield_phase") ?? now.find((p) => !seen.has(p) && ANSWER[p]) ?? now.find((p) => ANSWER[p]);
  if (pick !== "shield_phase") return pick ? ANSWER[pick] : "";
  const minion = spec.bosses.find((b) => b.id === boss)?.phases[phase - 1]?.attacks.find((a) => a.pattern === pick)?.minion;
  const holder = shieldHolder(spec, boss, phase);
  return spec.enemies.some((e) => e.id === minion) ? `Defeat the ${plural(holder)} to drop the shield` : ANSWER[pick];
}

export function answersFor(spec: GameSpec): { path: string; before: string; text: string }[] {
  const wrong = untrueLines(spec, textKinds(spec)).filter((u) => /^rules\[/.test(u.path)).map((u) => ({ path: u.path, text: getText(spec, u.path) ?? "" }));
  const vague = vaguePhaseBanners(spec);
  return [...vague, ...wrong.filter((w) => !vague.some((v) => v.path === w.path))].map(({ path, text }) => {
    const rule = spec.rules[Number(/^rules\[(\d+)\]/.exec(path)![1])]!;
    return { path, before: text, text: phaseAnswer(spec, rule.ref, rule.n) };
  });
}
