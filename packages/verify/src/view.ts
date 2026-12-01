/**
 * View compatibility: every vocabulary id must exist in `meta.view` and be
 * enabled. Removable uses (a beat, a start ability, an unreferenced object)
 * are removed; uses that carry design weight (a layout, an ability gate or
 * ability item) are errors with a suggested replacement.
 */
import {
  ABILITIES, AIM_MODES, BEATS, ENEMY_ARCHETYPES, LAYOUTS, OBJECT_TYPES, BOSS_PATTERNS, WEAPON_KINDS,
  type VocabEntry, type View,
} from "@gen/spec";
import { removeAt, type Ctx } from "./context";
import { refSites } from "./refs";

export const inView = (table: Record<string, VocabEntry>, id: string, view: View): boolean => {
  const e = table[id];
  return !!e && (!e.views || e.views.includes(view));
};
const enabled = (table: Record<string, VocabEntry>, id: string): boolean => table[id]?.enabled !== false;

const LAYOUT_SWAP: Record<string, string> = {
  side_linear: "top_overworld", side_vertical: "top_dungeon", side_hub: "top_dungeon", side_arena: "top_arena",
  top_dungeon: "side_hub", top_overworld: "side_linear", top_arena: "side_arena", top_chambers: "side_linear", top_town: "side_linear",
};
const BEAT_SWAP: Record<string, string> = {
  platforming: "hazards", vertical: "hazards", moving_platforms: "hazards", gauntlet: "combat_room",
  combat_room: "gauntlet", maze: "puzzle", choice: "treasure",
};

export function fixView(ctx: Ctx): void {
  const spec = ctx.spec;
  const view = spec.meta.view;
  let changed = false;

  if (spec.meta.render === "3d" && view !== "top") {
    spec.meta.render = "2d";
    ctx.fixed("view.render", "meta.render", `3D rendering only exists for the top view; set to "2d" for this side-view game.`);
  }
  if (!inView(AIM_MODES, spec.player.aim, view)) {
    ctx.fixed("view.aim", "player.aim", `Aim mode "${spec.player.aim}" does not exist in the ${view} view; set to "facing".`);
    spec.player.aim = "facing";
  }
  const badAbilities = spec.player.abilities.map((a, i) => [a, i] as const).filter(([a]) => !inView(ABILITIES, a, view) || !enabled(ABILITIES, a));
  for (const [a, i] of badAbilities) {
    ctx.fixed("view.ability", `player.abilities[${i}]`, `Ability "${a}" does not exist in the ${view} view; removed from the start abilities.`);
  }
  removeAt(spec.player.abilities, badAbilities.map(([, i]) => i));

  spec.regions.forEach((r, ri) => {
    const bad = r.beats.map((b, i) => [b, i] as const).filter(([b]) => !inView(BEATS, b.beat, view) || !enabled(BEATS, b.beat));
    if (!bad.length) return;
    if (bad.length === r.beats.length) {
      ctx.add("region.no_beats", `regions[${ri}].beats`, `Every beat of ${r.id} is unavailable in the ${view} view.`,
        `Use ${view}-view beats such as ${bad.map(([b]) => BEAT_SWAP[b.beat] ?? "intro").join(", ")}.`);
      return;
    }
    for (const [b, i] of bad) {
      ctx.fixed("view.beat", `regions[${ri}].beats[${i}]`, `Beat "${b.beat}" does not exist in the ${view} view; removed from ${r.id}.`,
        BEAT_SWAP[b.beat] ? `A "${BEAT_SWAP[b.beat]}" beat is the ${view}-view equivalent.` : undefined);
    }
    removeAt(r.beats, bad.map(([, i]) => i));
    changed = true;
  });

  // Objects of a type the view lacks: drop them unless something names them.
  const referenced = new Set(refSites(spec).filter((s) => s.kind === "object" || s.kind === "npc_or_object" || s.kind === "place" || s.kind === "object_or_tag" || s.kind === "destroy_target").map((s) => s.value));
  const badObjects: number[] = [];
  spec.objects.forEach((o, oi) => {
    if (inView(OBJECT_TYPES, o.type, view) && enabled(OBJECT_TYPES, o.type)) return;
    if (referenced.has(o.id)) {
      ctx.add("view.object", `objects[${oi}].type`, `Object ${o.id} is a "${o.type}", which does not exist in the ${view} view, and other parts of the game use it.`,
        `Change its type to one available in the ${view} view.`, "error");
    } else {
      ctx.fixed("view.object", `objects[${oi}]`, `Object ${o.id} is a "${o.type}", which does not exist in the ${view} view; removed.`);
      badObjects.push(oi);
    }
  });
  if (badObjects.length) { removeAt(spec.objects, badObjects); changed = true; }

  // grant_ability actions for abilities the view lacks do nothing: drop them.
  const dropFrom: { arr: { do: string; ref: string }[]; i: number; path: string }[] = [];
  const scan = (arr: { do: string; ref: string }[], path: string) => arr.forEach((a, i) => {
    if (a.do === "grant_ability" && Object.hasOwn(ABILITIES, a.ref) && !inView(ABILITIES, a.ref, view)) dropFrom.push({ arr, i, path: `${path}[${i}]` });
  });
  forEachActionList(spec, scan);
  for (const d of dropFrom.reverse()) {
    ctx.fixed("view.ability", d.path, `grant_ability "${d.arr[d.i]!.ref}" does not exist in the ${view} view; action removed.`);
    d.arr.splice(d.i, 1);
    changed = true;
  }

  // Teach beats naming a view-less ability lose the ref.
  spec.regions.forEach((r, ri) => r.beats.forEach((b, bi) => {
    if (b.beat === "teach" && Object.hasOwn(ABILITIES, b.ref) && !inView(ABILITIES, b.ref, view)) {
      ctx.fixed("view.ability", `regions[${ri}].beats[${bi}].ref`, `Teach beat names "${b.ref}", which does not exist in the ${view} view; ref cleared.`);
      b.ref = "";
    }
  }));
  if (changed) ctx.invalidate();
}

export function checkView(ctx: Ctx): void {
  const spec = ctx.spec;
  const view = spec.meta.view;
  spec.regions.forEach((r, ri) => {
    if (!inView(LAYOUTS, r.layout, view)) {
      ctx.add("view.layout", `regions[${ri}].layout`, `Layout "${r.layout}" does not exist in the ${view} view.`,
        `Use "${LAYOUT_SWAP[r.layout]}" or another ${view}-view layout.`);
    }
    if (!enabled(LAYOUTS, r.layout)) ctx.add("vocab.disabled", `regions[${ri}].layout`, `Layout "${r.layout}" is disabled in this engine build.`, "Pick an enabled layout.");
  });
  const abilityUse = (a: string, path: string, what: string) => {
    if (!Object.hasOwn(ABILITIES, a)) return;
    if (!inView(ABILITIES, a, view)) {
      ctx.add("view.ability", path, `${what} uses ability "${a}", which does not exist in the ${view} view.`,
        `Use a ${view}-view ability such as ${Object.keys(ABILITIES).filter((k) => inView(ABILITIES, k, view)).slice(0, 5).join(", ")}.`, "error");
    } else if (!enabled(ABILITIES, a)) {
      ctx.add("vocab.disabled", path, `${what} uses ability "${a}", which is disabled in this engine build.`, "Pick an enabled ability.");
    }
  };
  spec.items.forEach((it, i) => { if (it.kind === "ability") abilityUse(it.ref, `items[${i}].ref`, `Item ${it.id}`); });
  spec.regions.forEach((r, ri) => r.connections.forEach((c, ci) => {
    if (c.gate?.kind === "ability") abilityUse(c.gate.ref, `regions[${ri}].connections[${ci}].gate.ref`, `The gate from ${r.id} to ${c.to}`);
  }));
  spec.objects.forEach((o, oi) => { if (o.gate?.kind === "ability") abilityUse(o.gate.ref, `objects[${oi}].gate.ref`, `Object ${o.id}'s gate`); });

  // Disabled ids anywhere else (none today; guards future vocab changes).
  const dis = (table: Record<string, VocabEntry>, id: string, path: string) => {
    if (!enabled(table, id)) ctx.add("vocab.disabled", path, `"${id}" is disabled in this engine build.`, "Pick an enabled alternative.");
  };
  spec.weapons.forEach((w, i) => dis(WEAPON_KINDS, w.kind, `weapons[${i}].kind`));
  spec.enemies.forEach((e, i) => dis(ENEMY_ARCHETYPES, e.archetype, `enemies[${i}].archetype`));
  spec.bosses.forEach((b, bi) => b.phases.forEach((p, pi) => p.attacks.forEach((a, ai) => dis(BOSS_PATTERNS, a.pattern, `bosses[${bi}].phases[${pi}].attacks[${ai}].pattern`))));
}

type ActionList = { do: string; ref: string }[];
/** Visit every action list in the spec with its path. */
export function forEachActionList(spec: import("@gen/spec").GameSpec, fn: (arr: ActionList, path: string) => void): void {
  spec.quests.forEach((q, qi) => {
    q.stages.forEach((s, si) => {
      // Open-world stages run `begin` when they start (absent in every other game).
      if (s.begin) fn(s.begin, `quests[${qi}].stages[${si}].begin`);
      fn(s.then, `quests[${qi}].stages[${si}].then`);
    });
    fn(q.rewards, `quests[${qi}].rewards`);
  });
  spec.dialogues.forEach((d, di) => d.nodes.forEach((n, ni) => {
    fn(n.do, `dialogues[${di}].nodes[${ni}].do`);
    n.choices.forEach((c, ci) => fn(c.do, `dialogues[${di}].nodes[${ni}].choices[${ci}].do`));
  }));
  spec.rules.forEach((r, ri) => fn(r.do, `rules[${ri}].do`));
}
