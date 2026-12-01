/** Every cross-reference in a GameSpec, with the table it must resolve in. */
import { ABILITIES, LIGHTING, MUSIC_MOODS, WEATHER, available, type Action, type Cond, type GameSpec, type Gate } from "@gen/spec";

export type RefTable =
  | "region" | "landmark" | "weapon" | "enemy" | "boss" | "npc" | "item" | "upgrade" | "object" | "quest" | "dialogue"
  | "behavior" | "ability" | "mood" | "weather" | "lighting" | "enemy|boss" | "region|landmark" | "npc|object" | "landmark|object";

export interface RefUse {
  path: string;
  table: RefTable;
  ref: string;
}

const ACTION_TABLE: Partial<Record<Action["do"], RefTable>> = {
  give_item: "item", take_item: "item", spawn_item: "item", spawn_enemy: "enemy", open: "object", close: "object", reveal: "object",
  start_quest: "quest", advance_quest: "quest", start_dialogue: "dialogue", set_music: "mood", set_weather: "weather",
  set_lighting: "lighting", teleport: "region", grant_ability: "ability", grant_upgrade: "upgrade",
};
const COND_TABLE: Partial<Record<Cond["test"], RefTable>> = { has_item: "item", quest: "quest", in_region: "region", has_ability: "ability" };
const GATE_TABLE: Partial<Record<Gate["kind"], RefTable>> = { key: "item", items: "item", ability: "ability", quest: "quest", boss: "boss" };
const TRIGGER_TABLE: Record<string, RefTable> = {
  enter_region: "region", enter_landmark: "landmark", enemy_defeated: "enemy", boss_phase: "boss", boss_defeated: "boss",
  item_collected: "item", quest_started: "quest", quest_stage: "quest", quest_done: "quest", interact: "object", dialogue_ended: "dialogue",
};
const OBJ_TABLE: Record<string, RefTable> = { reach: "region|landmark", defeat: "enemy|boss", collect: "item", talk: "npc", deliver: "item", activate: "object", defend: "object", clear: "region" };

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
      if (t) add(`quests[${i}].stages[${j}].objective.ref`, t, s.objective.ref, false);
      if (s.objective.type === "deliver") add(`quests[${i}].stages[${j}].objective.to`, "npc|object", s.objective.to, false);
      acts(`quests[${i}].stages[${j}].then`, s.then);
    });
    acts(`quests[${i}].rewards`, q.rewards);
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
    if (t) add(`rules[${i}].ref`, t, r.ref, r.on === "enemy_defeated");
    conds(`rules[${i}].if`, r.if);
    acts(`rules[${i}].do`, r.do);
  });
  add("progression.currency", "item", spec.progression.currency);
  spec.progression.draft.forEach((u, i) => add(`progression.draft[${i}]`, "upgrade", u, false));
  if (spec.win.kind === "quest") add("win.ref", "quest", spec.win.ref, false);
  if (spec.win.kind === "boss") add("win.ref", "boss", spec.win.ref, false);
  return out;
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
    case "ability": return (available(ABILITIES, spec.meta.view) as string[]).includes(ref);
    case "mood": return (available(MUSIC_MOODS) as string[]).includes(ref);
    case "weather": return (available(WEATHER) as string[]).includes(ref);
    case "lighting": return (available(LIGHTING) as string[]).includes(ref);
    default: return table.split("|").some((t) => refExists(spec, t as RefTable, ref));
  }
}
