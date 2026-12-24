import type { BuiltWorld, GameSpec, Issue } from "@gen/spec";
import { directionHits, directionMessage, hasDirections, playedSeeds, type DirectionHit } from "@gen/verify";
import { buildWorld } from "@gen/worldgen";
import { getText, limits, setText } from "./keys";

function playedWorlds(spec: GameSpec, shipped?: BuiltWorld): BuiltWorld[] {
  if (!hasDirections(spec)) return [];
  try {
    return playedSeeds(spec).map((seed) => (shipped && seed === spec.meta.seed ? shipped : buildWorld(spec, seed)));
  } catch {
    return [];
  }
}

export function fixDirections(spec: GameSpec, shipped?: BuiltWorld): string[] {
  const worlds = playedWorlds(spec, shipped);
  if (!worlds.length) return [];
  const out: string[] = [];
  const max = limits(spec);
  const tried = new Set<string>();
  const next = (): DirectionHit | undefined => directionHits(spec, worlds).find((h) => !tried.has(`${h.path}\u0000${h.text}\u0000${h.fixed}`));
  for (let h = next(); h; h = next()) {
    tried.add(`${h.path}\u0000${h.text}\u0000${h.fixed}`);
    if (getText(spec, h.path) !== h.text || h.fixed.length > (max.get(h.path) ?? 240) || !setText(spec, h.path, h.fixed)) continue;
    out.push(`${h.path}: "${h.text}" -> "${h.fixed}" (${h.place} is ${h.now ? `to the ${h.now}` : "not on that side"})`);
  }
  return out;
}

export function directionsLeft(spec: GameSpec, shipped?: BuiltWorld): Issue[] {
  const worlds = playedWorlds(spec, shipped);
  return directionHits(spec, worlds).map((h) => {
    const m = directionMessage(h);
    return { code: "text.wrong_direction", severity: "warn", path: h.path, message: m.message, hint: m.hint };
  });
}
