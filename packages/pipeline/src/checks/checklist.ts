/** Machine evaluation of the design brief's requirement checklist against a finished spec. */
import type { ChecklistItem, GameSpec } from "@gen/spec";

export interface ChecklistResult {
  id: string;
  pass: boolean;
  note: string;
}

export function evaluateChecklist(spec: GameSpec): ChecklistResult[] {
  return spec.brief.checklist.map((c) => {
    const { pass, note } = evalOne(spec, c);
    return { id: c.id, pass, note };
  });
}

function evalOne(spec: GameSpec, c: ChecklistItem): { pass: boolean; note: string } {
  const r = (pass: boolean, note: string) => ({ pass, note });
  const n = Math.max(1, c.n);
  switch (c.check) {
    case "has_ability": {
      const has = spec.player.abilities.includes(c.ref as never) ||
        spec.items.some((i) => i.kind === "ability" && i.ref === c.ref) ||
        allActions(spec).some((a) => a.do === "grant_ability" && a.ref === c.ref);
      return r(has, has ? `${c.ref} is obtainable` : `nothing grants ${c.ref}`);
    }
    case "min_regions":
      return r(spec.regions.length >= n, `${spec.regions.length} regions`);
    case "min_enemies":
      return r(spec.enemies.length >= n, `${spec.enemies.length} enemies`);
    case "has_boss":
      return r(spec.bosses.length > 0, `${spec.bosses.length} bosses`);
    case "boss_min_phases": {
      const b = spec.bosses.find((x) => x.id === c.ref) ?? spec.bosses[spec.bosses.length - 1];
      return r(!!b && b.phases.length >= n, b ? `${b.id} has ${b.phases.length} phases` : "no boss");
    }
    case "min_npcs":
      return r(spec.npcs.length >= n, `${spec.npcs.length} npcs`);
    case "has_objective": {
      const k = spec.quests.flatMap((q) => q.stages).filter((s) => s.objective.type === c.ref).length;
      return r(k >= n, `${k} ${c.ref} objectives`);
    }
    case "min_quests":
      return r(spec.quests.length >= n, `${spec.quests.length} quests`);
    case "has_choice": {
      const k = spec.dialogues.flatMap((d) => d.nodes).filter((nd) => nd.choices.length >= 2 && nd.choices.some((ch) => ch.do.length > 0)).length;
      return r(k > 0, k ? `${k} choices with consequences` : "no dialogue choice changes anything");
    }
    case "has_shop":
      return r(spec.npcs.some((x) => x.shop.length > 0), "shop");
    case "has_upgrades":
      return r(spec.upgrades.length > 0, `${spec.upgrades.length} upgrades`);
    case "uses_archetype":
      return r(spec.enemies.some((e) => e.archetype === c.ref), `archetype ${c.ref}`);
    case "uses_layout":
      return r(spec.regions.some((x) => x.layout === c.ref), `layout ${c.ref}`);
    case "uses_weapon_kind":
      return r(spec.weapons.some((w) => w.kind === c.ref), `weapon kind ${c.ref}`);
    case "has_item_kind":
      return r(spec.items.some((i) => i.kind === c.ref), `item kind ${c.ref}`);
    case "min_dialogue_nodes": {
      const k = spec.dialogues.reduce((s, d) => s + d.nodes.length, 0);
      return r(k >= n, `${k} dialogue nodes`);
    }
    case "has_waves":
      return r(spec.regions.some((x) => x.beats.some((b) => b.beat === "waves")), "waves");
    case "manual":
      return r(true, "not machine-checked");
  }
}

export function allActions(spec: GameSpec) {
  return [
    ...spec.rules.flatMap((x) => x.do),
    ...spec.quests.flatMap((q) => [...q.rewards, ...q.stages.flatMap((s) => s.then)]),
    ...spec.dialogues.flatMap((d) => d.nodes.flatMap((n) => [...n.do, ...n.choices.flatMap((c) => c.do)])),
  ];
}
