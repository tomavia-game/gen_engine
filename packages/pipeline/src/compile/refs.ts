/** Every cross-reference in a GameSpec, with the table it must resolve in. */
import { ABILITIES, LIGHTING, MUSIC_MOODS, WEATHER, available, openTables, type Action, type Cond, type GameSpec, type Gate } from "@gen/spec";
import { openAvailable } from "@gen/design";

export type RefTable =
  | "region" | "landmark" | "weapon" | "enemy" | "boss" | "npc" | "item" | "upgrade" | "object" | "quest" | "dialogue"
  | "behavior" | "ability" | "mood" | "weather" | "lighting" | "enemy|boss" | "region|landmark" | "npc|object" | "landmark|object"
  // Open-world tables (docs/OPENWORLD.md).
  | "vehicle" | "faction" | "block" | "recipe" | "vehicle|enemy";

export interface RefUse {
  path: string;
  table: RefTable;
  ref: string;
}

const ACTION_TABLE: Partial<Record<Action["do"], RefTable>> = {
  give_item: "item", take_item: "item", spawn_item: "item", spawn_enemy: "enemy", open: "object", close: "object", reveal: "object",
  start_quest: "quest", advance_quest: "quest", start_dialogue: "dialogue", set_music: "mood", set_weather: "weather",
  set_lighting: "lighting", teleport: "region", grant_ability: "ability", grant_upgrade: "upgrade",
  add_rep: "faction", give_vehicle: "vehicle", spawn_vehicle: "vehicle", unlock_recipe: "recipe", fail_quest: "quest",
};
const COND_TABLE: Partial<Record<Cond["test"], RefTable>> = { has_item: "item", quest: "quest", in_region: "region", has_ability: "ability", rep: "faction", knows_recipe: "recipe" };
const GATE_TABLE: Partial<Record<Gate["kind"], RefTable>> = { key: "item", items: "item", ability: "ability", quest: "quest", boss: "boss", rep: "faction" };
const TRIGGER_TABLE: Record<string, RefTable> = {
  enter_region: "region", enter_landmark: "landmark", enemy_defeated: "enemy", boss_phase: "boss", boss_defeated: "boss",
  item_collected: "item", quest_started: "quest", quest_stage: "quest", quest_done: "quest", interact: "object", dialogue_ended: "dialogue",
  vehicle_entered: "vehicle", vehicle_wrecked: "vehicle", crafted: "item", block_mined: "block", block_placed: "block", mission_failed: "quest", rep_reached: "faction",
};
/** Triggers whose ref may be empty (any). */
const TRIGGER_OPTIONAL = new Set(["enemy_defeated", "vehicle_entered", "vehicle_wrecked", "crafted", "block_mined", "block_placed", "mission_failed"]);
const OBJ_TABLE: Record<string, RefTable> = {
  reach: "region|landmark", defeat: "enemy|boss", collect: "item", talk: "npc", deliver: "item", activate: "object", defend: "object", clear: "region",
  chase: "vehicle|enemy", race: "landmark", escort: "npc", steal: "vehicle", gather: "item", craft: "item",
};
/** Objectives whose ref may be empty. */
const OBJ_OPTIONAL = new Set(["escape", "build", "drive", "destroy"]);
/** Objectives whose `to` is a landmark. */
const OBJ_TO_LANDMARK = new Set(["race", "escort", "steal", "drive", "chase", "build"]);
const FAIL_TABLE: Record<string, RefTable> = { npc_dies: "npc", vehicle_wrecked: "vehicle", object_destroyed: "object", spotted: "faction", left_area: "region", target_escapes: "vehicle|enemy" };

export function collectRefs(spec: GameSpec): RefUse[] {
  const out: RefUse[] = [];
  const add = (path: string, table: RefTable, ref: string, optional = true) => {
    if (ref || !optional) out.push({ path, table, ref });
  };
  const acts = (path: string, xs: Action[]) =>
    xs.forEach((a, i) => {
      const t = ACTION_TABLE[a.do];
      if (t) add(`${path}[${i}].ref`, t, a.ref, false);
      if (a.at) add(`${path}[${i}].at`, "landmark|object", a.at);
    });
  const conds = (path: string, xs: Cond[]) =>
    xs.forEach((c, i) => {
      const t = COND_TABLE[c.test];
      if (t) add(`${path}[${i}].ref`, t, c.ref, false);
    });
  const gate = (path: string, g?: Gate) => {
    const t = g && GATE_TABLE[g.kind];
    if (t) add(`${path}.ref`, t, g.ref, false);
  };

  add("start", "region", spec.start, false);
  ["primary", "secondary", "special"].forEach((k) => add(`player.${k}`, "weapon", (spec.player as unknown as Record<string, string>)[k]!));
  spec.player.items.forEach((x, i) => add(`player.items[${i}].item`, "item", x.item, false));
  spec.player.abilities.forEach((x, i) => add(`player.abilities[${i}]`, "ability", x, false));
  spec.enemies.forEach((e, i) => {
    add(`enemies[${i}].minion`, "enemy", e.minion);
    add(`enemies[${i}].behavior`, "behavior", e.behavior);
    e.drops.forEach((d, j) => add(`enemies[${i}].drops[${j}].item`, "item", d.item, false));
  });
  spec.bosses.forEach((b, i) => {
    b.drops.forEach((d, j) => add(`bosses[${i}].drops[${j}].item`, "item", d.item, false));
    b.phases.forEach((p, j) => p.attacks.forEach((a, k) => add(`bosses[${i}].phases[${j}].attacks[${k}].minion`, "enemy", a.minion)));
  });
  spec.npcs.forEach((n, i) => {
    add(`npcs[${i}].region`, "region", n.region, false);
    add(`npcs[${i}].at`, "landmark", n.at);
    add(`npcs[${i}].dialogue`, "dialogue", n.dialogue);
    n.shop.forEach((s, j) => add(`npcs[${i}].shop[${j}].item`, "item", s.item, false));
  });
  spec.items.forEach((it, i) => {
    const t: RefTable | undefined = it.kind === "ability" ? "ability" : it.kind === "weapon" ? "weapon" : it.kind === "upgrade" ? "upgrade" : undefined;
    if (t) add(`items[${i}].ref`, t, it.ref, false);
  });
  spec.objects.forEach((o, i) => {
    add(`objects[${i}].region`, "region", o.region, false);
    add(`objects[${i}].at`, "landmark", o.at);
    add(`objects[${i}].item`, "item", o.item);
    gate(`objects[${i}].gate`, o.gate);
    if (o.type === "portal") add(`objects[${i}].text`, "region", o.text, false);
  });
  spec.regions.forEach((r, i) => {
    add(`regions[${i}].boss`, "boss", r.boss);
    r.enemies.forEach((m, j) => add(`regions[${i}].enemies[${j}].enemy`, "enemy", m.enemy, false));
    r.connections.forEach((c, j) => {
      add(`regions[${i}].connections[${j}].to`, "region", c.to, false);
      gate(`regions[${i}].connections[${j}].gate`, c.gate);
    });
    r.beats.forEach((b, j) => {
      const t: RefTable | undefined =
        b.beat === "npc" || b.beat === "shop" ? "npc" : b.beat === "landmark" ? "landmark" : b.beat === "treasure" || b.beat === "secret" ? "item"
        : b.beat === "teach" ? "ability" : b.beat === "key_door" ? "object" : b.beat === "boss" ? "boss" : b.beat === "miniboss" ? "enemy" : undefined;
      if (t) add(`regions[${i}].beats[${j}].ref`, t, b.ref, b.beat !== "npc" && b.beat !== "landmark");
    });
  });
  spec.quests.forEach((q, i) => {
    add(`quests[${i}].next`, "quest", q.next);
    q.stages.forEach((s, j) => {
      const t = OBJ_TABLE[s.objective.type];
      if (t) add(`quests[${i}].stages[${j}].objective.ref`, t, s.objective.ref, OBJ_OPTIONAL.has(s.objective.type));
      if (s.objective.type === "build" && s.objective.ref) add(`quests[${i}].stages[${j}].objective.ref`, "block", s.objective.ref);
      if (s.objective.type === "escape" && s.objective.ref) add(`quests[${i}].stages[${j}].objective.ref`, "faction", s.objective.ref);
      if (s.objective.type === "deliver") add(`quests[${i}].stages[${j}].objective.to`, "npc|object", s.objective.to, false);
      if (OBJ_TO_LANDMARK.has(s.objective.type)) add(`quests[${i}].stages[${j}].objective.to`, "landmark", s.objective.to);
      acts(`quests[${i}].stages[${j}].then`, s.then);
      acts(`quests[${i}].stages[${j}].begin`, s.begin ?? []);
      (s.fail ?? []).forEach((f, k) => {
        const ft = FAIL_TABLE[f.kind];
        if (ft) add(`quests[${i}].stages[${j}].fail[${k}].ref`, ft, f.ref);
      });
    });
    acts(`quests[${i}].rewards`, q.rewards);
    if (q.mission) {
      add(`quests[${i}].mission.giver`, "npc", q.mission.giver);
      add(`quests[${i}].mission.at`, "landmark", q.mission.at);
      q.mission.requires.forEach((g, k) => {
        const t = GATE_TABLE[g.kind];
        if (t) add(`quests[${i}].mission.requires[${k}].ref`, t, g.ref, false);
      });
      q.mission.rep.forEach((r, k) => add(`quests[${i}].mission.rep[${k}].faction`, "faction", r.faction, false));
    }
  });
  spec.dialogues.forEach((d, i) =>
    d.nodes.forEach((n, j) => {
      acts(`dialogues[${i}].nodes[${j}].do`, n.do);
      n.choices.forEach((c, k) => {
        conds(`dialogues[${i}].nodes[${j}].choices[${k}].if`, c.if);
        acts(`dialogues[${i}].nodes[${j}].choices[${k}].do`, c.do);
      });
    }),
  );
  spec.dialogues.forEach((d, i) => d.starts.forEach((s, j) => conds(`dialogues[${i}].starts[${j}].if`, s.if)));
  spec.rules.forEach((r, i) => {
    const t = TRIGGER_TABLE[r.on];
    if (t) add(`rules[${i}].ref`, t, r.ref, TRIGGER_OPTIONAL.has(r.on));
    conds(`rules[${i}].if`, r.if);
    acts(`rules[${i}].do`, r.do);
  });
  add("progression.currency", "item", spec.progression.currency);
  spec.progression.draft.forEach((u, i) => add(`progression.draft[${i}]`, "upgrade", u, false));
  if (spec.win.kind === "quest") add("win.ref", "quest", spec.win.ref, false);
  if (spec.win.kind === "boss") add("win.ref", "boss", spec.win.ref, false);
  if (spec.open) collectOpenRefs(spec, add);
  return out;
}

/** References in the open-world tables and fields (docs/OPENWORLD.md). */
function collectOpenRefs(spec: GameSpec, add: (path: string, table: RefTable, ref: string, optional?: boolean) => void): void {
  const o = openTables(spec);
  const open = spec.open!;
  add("open.home", "landmark", open.home);
  add("open.startVehicle", "vehicle", open.startVehicle);
  add("open.wanted.faction", "faction", open.wanted.faction);
  spec.weapons.forEach((w, i) => add(`weapons[${i}].ammo`, "item", w.ammo ?? ""));
  spec.enemies.forEach((e, i) => add(`enemies[${i}].faction`, "faction", e.faction ?? ""));
  spec.npcs.forEach((n, i) => add(`npcs[${i}].faction`, "faction", n.faction ?? ""));
  spec.items.forEach((it, i) => {
    const t: RefTable | undefined = it.kind === "vehicle" ? "vehicle" : it.kind === "block" ? "block" : it.kind === "blueprint" ? "recipe" : it.kind === "ammo" ? "weapon" : undefined;
    if (t) add(`items[${i}].ref`, t, it.ref, it.kind === "ammo");
  });
  spec.regions.forEach((r, i) => add(`regions[${i}].district.turf`, "faction", r.district?.turf ?? ""));
  o.vehicles.forEach((v, i) => {
    add(`vehicles[${i}].weapon`, "weapon", v.weapon);
    v.regions.forEach((r, j) => add(`vehicles[${i}].regions[${j}]`, "region", r, false));
  });
  o.factions.forEach((f, i) => {
    f.members.forEach((m, j) => add(`factions[${i}].members[${j}]`, "enemy", m, false));
    f.vehicles.forEach((m, j) => add(`factions[${i}].vehicles[${j}]`, "vehicle", m, false));
    f.turf.forEach((m, j) => add(`factions[${i}].turf[${j}]`, "region", m, false));
    f.rivals.forEach((m, j) => add(`factions[${i}].rivals[${j}]`, "faction", m, false));
    f.ranks.forEach((r, j) => {
      add(`factions[${i}].ranks[${j}].enemy`, "enemy", r.enemy, false);
      add(`factions[${i}].ranks[${j}].vehicle`, "vehicle", r.vehicle);
    });
  });
  o.peds.forEach((p, i) => p.regions.forEach((r, j) => add(`peds[${i}].regions[${j}]`, "region", r, false)));
  o.blocks.forEach((b, i) => {
    b.drops.forEach((d, j) => add(`blocks[${i}].drops[${j}].item`, "item", d.item, false));
    add(`blocks[${i}].item`, "item", b.item);
    b.regions.forEach((r, j) => add(`blocks[${i}].regions[${j}]`, "region", r, false));
  });
  o.recipes.forEach((r, i) => {
    add(`recipes[${i}].item`, "item", r.item, false);
    r.inputs.forEach((x, j) => add(`recipes[${i}].inputs[${j}].item`, "item", x.item, false));
    add(`recipes[${i}].station`, "block", r.station);
  });
}

export function refExists(spec: GameSpec, table: RefTable, ref: string): boolean {
  const ids = (xs: { id: string }[]) => xs.some((x) => x.id === ref);
  switch (table) {
    case "region": return ids(spec.regions);
    case "landmark": return spec.regions.some((r) => ids(r.landmarks));
    case "weapon": return ids(spec.weapons);
    case "enemy": return ids(spec.enemies);
    case "boss": return ids(spec.bosses);
    case "npc": return ids(spec.npcs);
    case "item": return ids(spec.items);
    case "upgrade": return ids(spec.upgrades);
    case "object": return ids(spec.objects);
    case "quest": return ids(spec.quests);
    case "dialogue": return ids(spec.dialogues);
    case "behavior": return ids(spec.behaviors);
    case "ability": return ((spec.open ? openAvailable(ABILITIES, spec.meta.view) : available(ABILITIES, spec.meta.view)) as string[]).includes(ref);
    case "vehicle": return ids(spec.vehicles ?? []);
    case "faction": return ids(spec.factions ?? []);
    case "block": return ids(spec.blocks ?? []);
    case "recipe": return ids(spec.recipes ?? []);
    case "mood": return (available(MUSIC_MOODS) as string[]).includes(ref);
    case "weather": return (available(WEATHER) as string[]).includes(ref);
    case "lighting": return (available(LIGHTING) as string[]).includes(ref);
    default: return table.split("|").some((t) => refExists(spec, t as RefTable, ref));
  }
}
