import { FeelSpec, FEEL_MODELS, type FeelModel, type GameSpec } from "@gen/spec";
import { chooseFeel, type FeelSignals } from "@gen/design";

const RANGED = /^ranged_/;
const MELEE = /^melee_/;
const LONG = /rifle|shotgun|carbine|musket|sniper|launcher|cannon|repeater|crossbow|blunderbuss|minigun/i;

export function feelSignals(spec: GameSpec, ask?: string): FeelSignals {
  const o = spec.open!;
  const arms = spec.weapons.map((w) => `${w.id} ${w.name} ${w.look?.tags ?? ""}`);
  const guns = spec.weapons.filter((w) => RANGED.test(w.kind));
  const text = [
    spec.meta.title, spec.meta.tagline, spec.meta.synopsis, spec.meta.tone, spec.brief.fantasy, spec.brief.loop, spec.brief.twist, spec.text.goal,
    spec.player.name, spec.player.look.tags, ...spec.regions.map((r) => r.name),
  ].join(" ");
  return {
    family: o.family,
    text,
    arms: arms.join(" "),
    guns: guns.length,
    melee: spec.weapons.filter((w) => MELEE.test(w.kind)).length,
    long: guns.filter((w) => LONG.test(`${w.id} ${w.name} ${w.look?.tags ?? ""}`)).length,
    auto: guns.filter((w) => w.kind === "ranged_auto" || w.kind === "ranged_spray").length,
    mounts: (spec.vehicles ?? []).some((v) => v.kind === "mount"),
    roofs: o.explore?.roofs ?? 0,
    needs: !!o.needs,
    stealth: spec.player.abilities.includes("sneak") || spec.quests.some((q) => q.stages.some((st) => st.objective.type === "tail")),
    sprint: spec.player.abilities.includes("sprint"),
    seed: spec.meta.seed,
    ...(ask && Object.hasOwn(FEEL_MODELS, ask) ? { ask: ask as FeelModel } : {}),
  };
}

export function settleFeel(spec: GameSpec, stored: FeelSpec | null | undefined, ask?: string): void {
  if (!spec.open || stored === null) {
    delete spec.feel;
    return;
  }
  spec.feel = FeelSpec.parse(stored ?? chooseFeel(feelSignals(spec, ask)));
}
