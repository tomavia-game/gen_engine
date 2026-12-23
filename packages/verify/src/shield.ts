import type { GameSpec } from "@gen/spec";
import type { Ctx } from "./context";
import { readableText } from "./text";

export interface ShieldLine { path: string; names: string[] }

export function shieldElsewhere(spec: GameSpec): ShieldLine[] {
  if (spec.open) return [];
  const shielded = spec.bosses.some((b) => b.phases.some((p) => p.attacks.some((a) => a.pattern === "shield_phase")));
  if (!shielded) return [];
  const names = [...spec.objects.map((o) => o.name), ...spec.regions.flatMap((r) => r.landmarks.map((l) => l.name))].filter((n) => n && n.length >= 3);
  const out: ShieldLine[] = [];
  for (const s of readableText(spec)) {
    for (const sentence of s.text.split(/(?<=[.!?])\s+/)) {
      if (!/\bshield/i.test(sentence)) continue;
      const low = sentence.toLowerCase();
      const hit = [...new Set(names.filter((n) => low.includes(n.toLowerCase().replace(/^the\s+/, ""))))];
      if (hit.length) out.push({ path: s.path, names: hit });
    }
  }
  return out;
}

export function checkShieldElsewhere(ctx: Ctx): void {
  for (const l of shieldElsewhere(ctx.spec)) {
    ctx.add("text.shield_source", l.path,
      `This line ties the boss's shield to ${l.names.join(", ")}, but the shield falls only to the pylons the fight raises or the minions it calls.`,
      "Say what drops the shield in the fight (its pylons or its minions), or drop the sentence.");
  }
}
