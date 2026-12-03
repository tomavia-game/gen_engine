/**
 * Reference integrity.
 *
 * `refSites` enumerates every place in a spec that names another id, with what
 * it must resolve to and, when the reference is optional, how to drop it.
 * The same enumeration drives the dangling-reference fix, the error report,
 * and id renames, so a new reference field only needs adding here.
 */
import {
  ABILITIES, CRIMES, ENEMY_ARCHETYPES, ITEM_KINDS, LAYOUTS, LIGHTING, MUSIC_MOODS, OBJECTIVES, TOOL_KINDS, VEHICLE_KINDS, WEAPON_KINDS, WEATHER,
  type Action, type Cond, type GameSpec, type Gate,
} from "@gen/spec";
import { failKind, openSites } from "./open/refs";
import { type Ctx, type Index } from "./context";

export type RefKind =
  | "region" | "enemy" | "boss" | "enemy_or_boss" | "npc" | "item" | "weapon" | "upgrade" | "object" | "quest"
  | "dialogue" | "behavior" | "landmark" | "region_or_landmark" | "npc_or_object" | "place" | "object_or_tag"
  | "ability" | "teach" | "mood" | "weather" | "lighting" | "node" | "state" | "who" | "name"
  | "objective_type" | "archetype" | "layout" | "weapon_kind" | "item_kind"
  // Open world (V1): ids in the open tables and the open vocabulary tables.
  | "vehicle" | "faction" | "block" | "recipe" | "vehicle_kind" | "tool_kind" | "vehicle_or_kind"
  | "enemy_or_vehicle" | "destroy_target" | "crime";

export interface RefSite {
  path: string;
  kind: RefKind;
  value: string;
  /** An empty value is allowed. */
  optional: boolean;
  /** Region for landmark lookups that must be local. */
  region?: string;
  /** Dialogue or behavior index for local node/state lookups. */
  scope?: number;
  /** Safe removal of an optional reference. Absent: a dangling value is an error. */
  drop?: { what: string; apply: () => void };
  set(v: string): void;
}

/** Mechanics a teach beat or hint may name besides abilities. */
export const BASIC_MECHANICS = new Set(["move", "jump", "attack", "dash", "interact", "shoot", "dodge", "special", "item", "block", "aim"]);

const gateKind = (g: Gate): RefKind | null =>
  g.kind === "key" || g.kind === "items" ? "item"
    : g.kind === "ability" ? "ability"
      : g.kind === "flag" ? "name"
        : g.kind === "quest" ? "quest"
          : g.kind === "boss" ? "boss"
            : g.kind === "tool" ? "tool_kind"
              : g.kind === "rep" ? "faction"
                : g.kind === "vehicle" ? "vehicle_kind"
                  : null;

export const actionKinds = (a: Action): { ref: RefKind | null; at: RefKind | null } => {
  switch (a.do) {
    case "give_item": case "take_item": return { ref: "item", at: null };
    case "spawn_item": return { ref: "item", at: "place" };
    case "spawn_enemy": return { ref: "enemy", at: "place" };
    case "open": case "close": case "reveal": return { ref: "object", at: null };
    case "start_quest": case "advance_quest": return { ref: "quest", at: null };
    case "start_dialogue": return { ref: "dialogue", at: null };
    case "set_music": return { ref: "mood", at: null };
    case "set_weather": return { ref: "weather", at: null };
    case "set_lighting": return { ref: "lighting", at: null };
    case "teleport": return { ref: "region", at: "landmark" };
    case "grant_ability": return { ref: "ability", at: null };
    case "grant_upgrade": return { ref: "upgrade", at: null };
    case "set_flag": case "clear_flag": case "set_var": case "add_var": return { ref: "name", at: null };
    // Open world.
    case "add_rep": return { ref: "faction", at: null };
    case "give_vehicle": return { ref: "vehicle", at: "landmark" };
    case "spawn_vehicle": return { ref: "vehicle", at: "place" };
    case "unlock_recipe": return { ref: "recipe", at: null };
    case "fail_quest": return { ref: "quest", at: null };
    case "mark": case "unmark": return { ref: null, at: "place" };
    default: return { ref: null, at: null };
  }
};

const condKind = (c: Cond): RefKind | null =>
  c.test === "flag" || c.test === "var" ? "name"
    : c.test === "has_item" ? "item"
      : c.test === "quest" ? "quest"
        : c.test === "in_region" ? "region"
          : c.test === "has_ability" ? "ability"
            : c.test === "rep" ? "faction"
              : c.test === "knows_recipe" ? "recipe"
                : c.test === "in_vehicle" ? "vehicle_or_kind"
                  : null;

export function triggerKind(on: string): { kind: RefKind | null; optional: boolean } {
  switch (on) {
    case "enter_region": return { kind: "region", optional: false };
    case "enter_landmark": return { kind: "landmark", optional: false };
    case "enemy_defeated": return { kind: "enemy", optional: true };
    case "boss_phase": case "boss_defeated": return { kind: "boss", optional: false };
    case "item_collected": return { kind: "item", optional: false };
    case "flag_set": case "var_reached": return { kind: "name", optional: false };
    case "quest_started": case "quest_stage": case "quest_done": return { kind: "quest", optional: false };
    case "interact": return { kind: "object", optional: false };
    case "dialogue_ended": return { kind: "dialogue", optional: false };
    // Open world.
    case "vehicle_entered": case "vehicle_wrecked": return { kind: "vehicle", optional: true };
    case "crime": return { kind: "crime", optional: true };
    case "crafted": return { kind: "item", optional: true };
    case "block_mined": case "block_placed": return { kind: "block", optional: true };
    case "mission_failed": return { kind: "quest", optional: true };
    case "rep_reached": return { kind: "faction", optional: false };
    default: return { kind: null, optional: true };
  }
}

/**
 * What an objective's ref and to must name. `refOptional` and `toOptional` mark fields
 * that may be empty (only open-world objectives have optional ones).
 */
export const objectiveKinds = (type: string): { ref: RefKind | null; to: RefKind | null; refOptional?: boolean; toOptional?: boolean } => {
  switch (type) {
    // Open world (vocabulary descriptions in @gen/spec vocab.ts).
    case "escape": return { ref: "faction", to: null, refOptional: true };
    case "chase": return { ref: "enemy_or_vehicle", to: "landmark", toOptional: true };
    case "race": return { ref: "landmark", to: "landmark" };
    case "escort": case "tail": return { ref: "npc", to: "landmark" };
    case "steal": return { ref: "vehicle_or_kind", to: "landmark" };
    case "destroy": return { ref: "destroy_target", to: null };
    case "gather": return { ref: "item", to: null };
    case "craft": return { ref: "item", to: null };
    case "build": return { ref: "block", to: "landmark", refOptional: true, toOptional: true };
    case "drive": return { ref: "vehicle_kind", to: "landmark", refOptional: true };
    case "reach": return { ref: "region_or_landmark", to: null };
    case "defeat": return { ref: "enemy_or_boss", to: null };
    case "collect": return { ref: "item", to: null };
    case "talk": return { ref: "npc", to: null };
    case "deliver": return { ref: "item", to: "npc_or_object" };
    case "activate": return { ref: "object_or_tag", to: null };
    case "choice": return { ref: "name", to: null };
    case "defend": return { ref: "object", to: null };
    case "clear": return { ref: "region", to: null };
    default: return { ref: null, to: null };
  }
};

const beatKind = (beat: string): RefKind | null => {
  switch (beat) {
    case "teach": return "teach";
    case "npc": case "shop": return "npc";
    case "landmark": return "landmark";
    case "treasure": case "secret": return "item";
    case "key_door": return "object";
    case "miniboss": return "enemy";
    case "boss": return "boss";
    default: return null;
  }
};

const checklistKind = (check: string): RefKind | null => {
  switch (check) {
    case "has_ability": return "ability";
    case "boss_min_phases": case "has_boss": return "boss";
    case "has_objective": return "objective_type";
    case "uses_archetype": return "archetype";
    case "uses_layout": return "layout";
    case "uses_weapon_kind": return "weapon_kind";
    case "has_item_kind": return "item_kind";
    default: return null;
  }
};

type Holder = Record<string, unknown>;
const setter = (o: Holder, k: string) => (v: string) => { o[k] = v; };

export function refSites(spec: GameSpec): RefSite[] {
  const out: RefSite[] = [];
  const push = (s: RefSite) => out.push(s);
  const site = (
    o: Holder, key: string, path: string, kind: RefKind | null, optional: boolean,
    extra: Partial<Pick<RefSite, "region" | "scope" | "drop">> = {},
  ) => {
    if (!kind) return;
    push({ path, kind, value: String(o[key] ?? ""), optional, set: setter(o, key), ...extra });
  };
  const clearDrop = (o: Holder, key: string, what: string) => ({ what, apply: () => { o[key] = ""; } });
  const removeDrop = <T>(arr: T[], i: number, what: string) => ({ what, apply: () => { arr.splice(i, 1); } });

  const actions = (arr: Action[], path: string, region?: string) => {
    arr.forEach((a, i) => {
      const k = actionKinds(a);
      const p = `${path}[${i}]`;
      site(a as Holder, "ref", `${p}.ref`, k.ref, false, { drop: removeDrop(arr, i, `the ${a.do} action`), region });
      if (k.at && a.at) {
        const atRegion = a.do === "teleport" ? a.ref : undefined;
        site(a as Holder, "at", `${p}.at`, k.at, true, { drop: clearDrop(a as Holder, "at", "the at field"), region: atRegion });
      }
      // spawn_vehicle names its driver (an enemy id) in text.
      if (a.do === "spawn_vehicle" && a.text) site(a as Holder, "text", `${p}.text`, "enemy", true, { drop: clearDrop(a as Holder, "text", "the driver") });
    });
  };
  const conds = (arr: Cond[], path: string) => {
    arr.forEach((c, i) => site(c as Holder, "ref", `${path}[${i}].ref`, condKind(c), false));
  };
  const gate = (g: Gate | undefined, path: string) => {
    if (g) site(g as Holder, "ref", `${path}.ref`, gateKind(g), false);
  };

  push({ path: "start", kind: "region", value: spec.start, optional: false, set: (v) => { spec.start = v; } });
  const p = spec.player;
  site(p as Holder, "primary", "player.primary", "weapon", true);
  site(p as Holder, "secondary", "player.secondary", "weapon", true, { drop: clearDrop(p as Holder, "secondary", "the secondary weapon") });
  site(p as Holder, "special", "player.special", "weapon", true, { drop: clearDrop(p as Holder, "special", "the special weapon") });
  p.items.forEach((it, i) =>
    site(it as Holder, "item", `player.items[${i}].item`, "item", false, { drop: removeDrop(p.items, i, "the start item") }));

  spec.regions.forEach((r, ri) => {
    const rp = `regions[${ri}]`;
    r.enemies.forEach((e, i) =>
      site(e as Holder, "enemy", `${rp}.enemies[${i}].enemy`, "enemy", false, { drop: removeDrop(r.enemies, i, "the enemy mix entry") }));
    site(r as Holder, "boss", `${rp}.boss`, "boss", true);
    r.connections.forEach((c, i) => {
      site(c as Holder, "to", `${rp}.connections[${i}].to`, "region", false);
      gate(c.gate, `${rp}.connections[${i}].gate`);
    });
    r.beats.forEach((b, i) =>
      site(b as Holder, "ref", `${rp}.beats[${i}].ref`, beatKind(b.beat), true, { region: r.id, drop: clearDrop(b as Holder, "ref", "the beat ref") }));
  });

  spec.enemies.forEach((e, ei) => {
    const ep = `enemies[${ei}]`;
    const needsMinion = e.archetype === "spawner" || e.archetype === "splitter";
    site(e as Holder, "minion", `${ep}.minion`, "enemy", true, needsMinion ? {} : { drop: clearDrop(e as Holder, "minion", "the unused minion") });
    e.drops.forEach((d, i) =>
      site(d as Holder, "item", `${ep}.drops[${i}].item`, "item", false, { drop: removeDrop(e.drops, i, "the drop") }));
    site(e as Holder, "behavior", `${ep}.behavior`, "behavior", true, { drop: clearDrop(e as Holder, "behavior", "the behaviour") });
  });

  spec.bosses.forEach((b, bi) => {
    const bp = `bosses[${bi}]`;
    b.phases.forEach((ph, pi) => ph.attacks.forEach((a, ai) => {
      const needs = a.pattern === "summon" || a.pattern === "shield_phase";
      // summon and shield_phase minions are checked (with a better message) by the fairness pass.
      if (!needs) site(a as Holder, "minion", `${bp}.phases[${pi}].attacks[${ai}].minion`, "enemy", true, { drop: clearDrop(a as Holder, "minion", "the unused minion") });
    }));
    b.drops.forEach((d, i) =>
      site(d as Holder, "item", `${bp}.drops[${i}].item`, "item", false, { drop: removeDrop(b.drops, i, "the drop") }));
  });

  spec.npcs.forEach((n, ni) => {
    const np = `npcs[${ni}]`;
    site(n as Holder, "region", `${np}.region`, "region", false);
    site(n as Holder, "dialogue", `${np}.dialogue`, "dialogue", true, { drop: clearDrop(n as Holder, "dialogue", "the dialogue link") });
    site(n as Holder, "at", `${np}.at`, "landmark", true, { region: n.region, drop: clearDrop(n as Holder, "at", "the landmark placement") });
    n.shop.forEach((s, i) =>
      site(s as Holder, "item", `${np}.shop[${i}].item`, "item", false, { drop: removeDrop(n.shop, i, "the shop entry") }));
  });

  spec.items.forEach((it, ii) => {
    const k: RefKind | null = it.kind === "ability" ? "ability" : it.kind === "weapon" ? "weapon" : it.kind === "upgrade" ? "upgrade"
      : it.kind === "tool" ? "tool_kind" : it.kind === "block" ? "block" : it.kind === "vehicle" ? "vehicle"
        : it.kind === "blueprint" ? "recipe" : it.kind === "ammo" ? "weapon" : null;
    // An ammo item with no ref loads every weapon that names it as ammo.
    site(it as Holder, "ref", `items[${ii}].ref`, k, it.kind === "ammo");
  });

  spec.objects.forEach((o, oi) => {
    const op = `objects[${oi}]`;
    site(o as Holder, "region", `${op}.region`, "region", false);
    site(o as Holder, "at", `${op}.at`, "landmark", true, { region: o.region, drop: clearDrop(o as Holder, "at", "the landmark placement") });
    gate(o.gate, `${op}.gate`);
    site(o as Holder, "item", `${op}.item`, "item", true, { drop: clearDrop(o as Holder, "item", "the object's item") });
    if (o.type === "portal") site(o as Holder, "text", `${op}.text`, "region", false);
  });

  spec.quests.forEach((q, qi) => {
    const qp = `quests[${qi}]`;
    q.stages.forEach((s, si) => {
      const k = objectiveKinds(s.objective.type);
      const sp = `${qp}.stages[${si}]`;
      site(s.objective as Holder, "ref", `${sp}.objective.ref`, k.ref, !!k.refOptional);
      site(s.objective as Holder, "to", `${sp}.objective.to`, k.to, !!k.toOptional);
      if (s.begin) actions(s.begin, `${sp}.begin`);
      actions(s.then, `${sp}.then`);
      s.fail?.forEach((f, fi) => {
        const fk = failKind(f.kind);
        site(f as Holder, "ref", `${sp}.fail[${fi}].ref`, fk.kind, fk.optional, { drop: removeDrop(s.fail!, fi, "the fail condition") });
      });
    });
    actions(q.rewards, `${qp}.rewards`);
    site(q as Holder, "next", `${qp}.next`, "quest", true, { drop: clearDrop(q as Holder, "next", "the next link") });
    const m = q.mission;
    if (m) {
      const mp = `${qp}.mission`;
      site(m as Holder, "giver", `${mp}.giver`, "npc", true);
      site(m as Holder, "at", `${mp}.at`, "landmark", true);
      m.requires.forEach((g, gi) => gate(g, `${mp}.requires[${gi}]`));
      m.rep.forEach((r, ri) => site(r as Holder, "faction", `${mp}.rep[${ri}].faction`, "faction", false, { drop: removeDrop(m.rep, ri, "the reputation change") }));
    }
  });

  spec.dialogues.forEach((d, di) => {
    const dp = `dialogues[${di}]`;
    d.starts.forEach((s, i) => {
      site(s as Holder, "node", `${dp}.starts[${i}].node`, "node", false, {
        scope: di,
        drop: d.starts.length > 1 ? removeDrop(d.starts, i, "the start") : undefined,
      });
      conds(s.if, `${dp}.starts[${i}].if`);
    });
    d.nodes.forEach((n, ni) => {
      const np = `${dp}.nodes[${ni}]`;
      site(n as Holder, "who", `${np}.who`, "who", false);
      site(n as Holder, "next", `${np}.next`, "node", false, {
        scope: di, drop: { what: "the link (re-pointed to end)", apply: () => { n.next = "end"; } },
      });
      actions(n.do, `${np}.do`);
      n.choices.forEach((c, ci) => {
        site(c as Holder, "next", `${np}.choices[${ci}].next`, "node", false, {
          scope: di, drop: { what: "the link (re-pointed to end)", apply: () => { c.next = "end"; } },
        });
        conds(c.if, `${np}.choices[${ci}].if`);
        actions(c.do, `${np}.choices[${ci}].do`);
      });
    });
  });

  spec.rules.forEach((r, ri) => {
    const rp = `rules[${ri}]`;
    const t = triggerKind(r.on);
    site(r as Holder, "ref", `${rp}.ref`, t.kind, t.optional);
    conds(r.if, `${rp}.if`);
    actions(r.do, `${rp}.do`);
  });

  spec.behaviors.forEach((b, bi) => {
    b.states.forEach((s, si) => {
      const sp = `behaviors[${bi}].states[${si}]`;
      for (const key of ["enter", "tick"] as const) {
        const steps = s[key];
        steps.forEach((st, i) => {
          const k: RefKind | null = st.do === "spawn_minion" ? "enemy" : st.do === "give_item" ? "item" : null;
          const optional = st.do === "spawn_minion"; // empty spawns the host's own minion
          site(st as Holder, "ref", `${sp}.${key}[${i}].ref`, k, optional, { drop: removeDrop(steps, i, `the ${st.do} step`) });
        });
      }
      s.transitions.forEach((t, i) => {
        site(t as Holder, "to", `${sp}.transitions[${i}].to`, "state", false, { scope: bi, drop: removeDrop(s.transitions, i, "the transition") });
        if (t.when === "flag_set" || t.when === "flag_clear") site(t as Holder, "ref", `${sp}.transitions[${i}].ref`, "name", false);
      });
    });
  });

  const pr = spec.progression;
  site(pr as Holder, "currency", "progression.currency", "item", true, { drop: clearDrop(pr as Holder, "currency", "the currency") });
  pr.draft.forEach((_, i) => push({
    path: `progression.draft[${i}]`, kind: "upgrade", value: pr.draft[i]!, optional: false,
    set: (v) => { pr.draft[i] = v; }, drop: removeDrop(pr.draft, i, "the draft entry"),
  }));

  openSites(spec, { site, push, clearDrop, removeDrop, actions, gate });

  const w = spec.win;
  site(w as Holder, "ref", "win.ref", w.kind === "quest" ? "quest" : w.kind === "boss" ? "boss" : w.kind === "flag" ? "name" : null, false);

  spec.brief.checklist.forEach((c, i) => {
    const k = checklistKind(c.check);
    site(c as Holder, "ref", `brief.checklist[${i}].ref`, k, c.check === "has_boss");
  });
  return out;
}

const isAbility = (v: string) => Object.hasOwn(ABILITIES, v);

/** Does `site.value` resolve? Empty values are handled by the caller. */
export function resolves(site: RefSite, spec: GameSpec, ix: Index): boolean {
  const v = site.value;
  const landmarkOk = (region?: string) => {
    const where = ix.landmarks.get(v);
    return !!where && (!region || !ix.regions.has(region) || where.includes(region));
  };
  switch (site.kind) {
    case "region": return ix.regions.has(v);
    case "enemy": return ix.enemies.has(v);
    case "boss": return ix.bosses.has(v);
    case "enemy_or_boss": return ix.enemies.has(v) || ix.bosses.has(v);
    case "npc": return ix.npcs.has(v);
    case "item": return ix.items.has(v);
    case "weapon": return ix.weapons.has(v);
    case "upgrade": return ix.upgrades.has(v);
    case "object": return ix.objects.has(v);
    case "quest": return ix.quests.has(v);
    case "dialogue": return ix.dialogues.has(v);
    case "behavior": return ix.behaviors.has(v);
    case "landmark": return landmarkOk(site.region);
    case "region_or_landmark": return ix.regions.has(v) || ix.landmarks.has(v);
    case "npc_or_object": return ix.npcs.has(v) || ix.objects.has(v);
    case "place": return ix.landmarks.has(v) || ix.objects.has(v);
    case "object_or_tag": return ix.objects.has(v) || spec.objects.some((o) => o.id.startsWith(v));
    case "ability": return isAbility(v);
    case "teach": return isAbility(v) || BASIC_MECHANICS.has(v);
    case "mood": return Object.hasOwn(MUSIC_MOODS, v);
    case "weather": return Object.hasOwn(WEATHER, v);
    case "lighting": return Object.hasOwn(LIGHTING, v);
    case "node": {
      if (v === "end" && !site.path.includes(".starts[")) return true;
      return spec.dialogues[site.scope!]?.nodes.some((n) => n.id === v) ?? false;
    }
    case "state": return spec.behaviors[site.scope!]?.states.some((s) => s.id === v) ?? false;
    case "who": return v === "player" || v === "narrator" || ix.npcs.has(v);
    case "name": return v.length > 0;
    case "objective_type": return Object.hasOwn(OBJECTIVES, v);
    case "archetype": return Object.hasOwn(ENEMY_ARCHETYPES, v);
    case "layout": return Object.hasOwn(LAYOUTS, v);
    case "weapon_kind": return Object.hasOwn(WEAPON_KINDS, v);
    case "item_kind": return Object.hasOwn(ITEM_KINDS, v);
    case "vehicle": return has(spec.vehicles, v);
    case "faction": return has(spec.factions, v);
    case "block": return has(spec.blocks, v);
    case "recipe": return has(spec.recipes, v);
    case "vehicle_kind": return Object.hasOwn(VEHICLE_KINDS, v);
    case "tool_kind": return Object.hasOwn(TOOL_KINDS, v);
    case "vehicle_or_kind": return has(spec.vehicles, v) || Object.hasOwn(VEHICLE_KINDS, v);
    case "enemy_or_vehicle": return ix.enemies.has(v) || has(spec.vehicles, v);
    case "destroy_target": return ix.objects.has(v) || spec.objects.some((o) => o.id.startsWith(v)) || has(spec.vehicles, v);
    case "crime": return (CRIMES as readonly string[]).includes(v);
  }
}

const has = (rows: readonly { id: string }[] | undefined, id: string) => !!rows?.some((r) => r.id === id);

const KIND_WORD: Record<RefKind, string> = {
  region: "region", enemy: "enemy", boss: "boss", enemy_or_boss: "enemy or boss", npc: "NPC", item: "item",
  weapon: "weapon", upgrade: "upgrade", object: "object", quest: "quest", dialogue: "dialogue", behavior: "behaviour",
  landmark: "landmark", region_or_landmark: "region or landmark", npc_or_object: "NPC or object",
  place: "landmark or object", object_or_tag: "object (or object id prefix)", ability: "ability",
  teach: "ability or basic mechanic", mood: "music mood", weather: "weather", lighting: "lighting",
  node: "dialogue node", state: "behaviour state", who: "speaker (npc id, player or narrator)", name: "name",
  objective_type: "objective type", archetype: "enemy archetype", layout: "layout", weapon_kind: "weapon kind",
  item_kind: "item kind",
  vehicle: "vehicle", faction: "faction", block: "block", recipe: "recipe", vehicle_kind: "vehicle kind", tool_kind: "tool kind",
  vehicle_or_kind: "vehicle or vehicle kind", enemy_or_vehicle: "enemy or vehicle",
  destroy_target: "object, object id prefix or vehicle", crime: "crime kind",
};

function candidates(site: RefSite, spec: GameSpec, ix: Index): string[] {
  switch (site.kind) {
    case "region": return [...ix.regions.keys()];
    case "enemy": return [...ix.enemies.keys()];
    case "boss": return [...ix.bosses.keys()];
    case "enemy_or_boss": return [...ix.enemies.keys(), ...ix.bosses.keys()];
    case "npc": return [...ix.npcs.keys()];
    case "item": return [...ix.items.keys()];
    case "weapon": return [...ix.weapons.keys()];
    case "upgrade": return [...ix.upgrades.keys()];
    case "object": case "object_or_tag": return [...ix.objects.keys()];
    case "quest": return [...ix.quests.keys()];
    case "dialogue": return [...ix.dialogues.keys()];
    case "behavior": return [...ix.behaviors.keys()];
    case "landmark":
      return site.region
        ? (spec.regions.find((r) => r.id === site.region)?.landmarks.map((l) => l.id) ?? [])
        : [...ix.landmarks.keys()];
    case "node": return spec.dialogues[site.scope!]?.nodes.map((n) => n.id) ?? [];
    case "state": return spec.behaviors[site.scope!]?.states.map((s) => s.id) ?? [];
    case "ability": case "teach": return Object.keys(ABILITIES);
    case "who": return ["player", "narrator", ...ix.npcs.keys()];
    case "vehicle": return (spec.vehicles ?? []).map((x) => x.id);
    case "faction": return (spec.factions ?? []).map((x) => x.id);
    case "block": return (spec.blocks ?? []).map((x) => x.id);
    case "recipe": return (spec.recipes ?? []).map((x) => x.id);
    case "vehicle_kind": return Object.keys(VEHICLE_KINDS);
    case "tool_kind": return Object.keys(TOOL_KINDS);
    case "vehicle_or_kind": return [...(spec.vehicles ?? []).map((x) => x.id), ...Object.keys(VEHICLE_KINDS)];
    case "enemy_or_vehicle": return [...ix.enemies.keys(), ...(spec.vehicles ?? []).map((x) => x.id)];
    case "destroy_target": return [...ix.objects.keys(), ...(spec.vehicles ?? []).map((x) => x.id)];
    case "crime": return [...CRIMES];
    default: return [];
  }
}

const shortList = (xs: string[]) => (xs.length > 8 ? `${xs.slice(0, 8).join(", ")}, ...` : xs.join(", "));

/** Fix pass: drop dangling optional references. */
export function fixRefs(ctx: Ctx): void {
  const sites = refSites(ctx.spec);
  const ix = ctx.ix;
  const fixes: (() => void)[] = [];
  for (const s of sites) {
    if (!s.value || !s.drop || resolves(s, ctx.spec, ix)) continue;
    const opts = candidates(s, ctx.spec, ix);
    ctx.fixed("ref.missing", s.path, `"${s.value}" is not a known ${KIND_WORD[s.kind]}; dropped ${s.drop.what}.`,
      opts.length ? `If it mattered, use one of: ${shortList(opts)}.` : undefined);
    fixes.push(s.drop.apply);
  }
  // Reverse document order keeps earlier array indices valid while splicing.
  for (let i = fixes.length - 1; i >= 0; i--) fixes[i]!();
  if (fixes.length) ctx.invalidate();
}

/** Report pass: every reference that still does not resolve is an error. */
export function checkRefs(ctx: Ctx): void {
  const ix = ctx.ix;
  for (const s of refSites(ctx.spec)) {
    if (!s.value) {
      if (!s.optional) {
        ctx.add("ref.missing", s.path, `This field must name a ${KIND_WORD[s.kind]} but is empty.`,
          hintFor(s, ctx.spec, ix));
      }
      continue;
    }
    if (resolves(s, ctx.spec, ix)) continue;
    if (s.kind === "landmark" && s.region && ix.landmarks.has(s.value)) {
      ctx.add("ref.wrong_kind", s.path, `Landmark "${s.value}" is defined in ${ix.landmarks.get(s.value)!.join(", ")}, not in region ${s.region}.`,
        `Move the landmark into ${s.region} or pick one of its landmarks: ${shortList(candidates(s, ctx.spec, ix)) || "(none)"}.`);
      continue;
    }
    ctx.add("ref.missing", s.path, `"${s.value}" is not a known ${KIND_WORD[s.kind]}.`, hintFor(s, ctx.spec, ix));
  }
  checkRefKinds(ctx);
}

function hintFor(s: RefSite, spec: GameSpec, ix: Index): string {
  const opts = candidates(s, spec, ix);
  return opts.length ? `Use one of: ${shortList(opts)}, or add the missing ${KIND_WORD[s.kind]}.` : `Add the missing ${KIND_WORD[s.kind]} or remove this reference.`;
}

/** References that resolve but to the wrong sort of thing. */
function checkRefKinds(ctx: Ctx): void {
  const { spec, ix } = ctx;
  const gateCheck = (g: Gate | undefined, path: string) => {
    if (!g || (g.kind !== "key" && g.kind !== "items")) return;
    const it = ix.items.get(g.ref);
    if (it && g.kind === "key" && it.kind !== "key") {
      ctx.add("ref.wrong_kind", `${path}.ref`, `Key gate needs "${g.ref}", which is a ${it.kind} item, not a key.`,
        `Set item ${g.ref}'s kind to "key", or use an "items" gate for non-key items.`, "warn");
    }
  };
  spec.regions.forEach((r, ri) => r.connections.forEach((c, ci) => gateCheck(c.gate, `regions[${ri}].connections[${ci}].gate`)));
  spec.objects.forEach((o, oi) => gateCheck(o.gate, `objects[${oi}].gate`));
  spec.regions.forEach((r, ri) => r.beats.forEach((b, bi) => {
    if (b.beat === "shop" && b.ref) {
      const n = ix.npcs.get(b.ref);
      if (n && n.shop.length === 0) {
        ctx.add("ref.wrong_kind", `regions[${ri}].beats[${bi}].ref`, `Shop beat names ${b.ref}, who sells nothing.`, `Give ${b.ref} shop entries or change the beat to "npc".`, "warn");
      }
    }
    if ((b.beat === "npc" || b.beat === "shop") && b.ref) {
      const n = ix.npcs.get(b.ref);
      if (n && n.region !== r.id) {
        ctx.add("ref.npc_elsewhere", `regions[${ri}].beats[${bi}].ref`, `Beat places ${b.ref} in ${r.id}, but the NPC's region is ${n.region}.`, `Set npcs.${b.ref}.region to ${r.id} or move the beat to ${n.region}.`);
      }
    }
    if (b.beat === "boss" && b.ref && r.boss && b.ref !== r.boss) {
      ctx.add("ref.wrong_kind", `regions[${ri}].beats[${bi}].ref`, `Boss beat names ${b.ref} but the region's boss is ${r.boss}.`, `Make the beat ref "${r.boss}" or empty.`);
    }
    if (b.beat === "key_door" && b.ref) {
      const o = ix.objects.get(b.ref);
      if (o && (o.type !== "door" || o.region !== r.id)) {
        ctx.add("ref.wrong_kind", `regions[${ri}].beats[${bi}].ref`, `key_door beat names ${b.ref}, which is a ${o.type} in ${o.region}, not a door in ${r.id}.`, `Point the beat at a door object in ${r.id}.`, "warn");
      }
    }
  }));
  const cur = spec.progression.currency;
  if (cur && ix.items.has(cur) && ix.items.get(cur)!.kind !== "currency") {
    ctx.add("ref.wrong_kind", "progression.currency", `The currency "${cur}" is a ${ix.items.get(cur)!.kind} item, not a currency item.`,
      `Set item ${cur}'s kind to "currency", or point progression.currency at a currency item.`, "warn");
  }
  if (!cur && spec.npcs.some((n) => n.shop.some((s) => s.price > 0))) {
    ctx.add("ref.missing", "progression.currency", `Shops have prices but progression.currency names no currency, so nothing can be bought.`,
      `Set progression.currency to a currency item id, or make the shop items free (price 0).`);
  }
  spec.bosses.forEach((b) => {
    if (ix.enemies.has(b.id)) {
      ctx.add("id.ambiguous", `bosses`, `"${b.id}" is both an enemy id and a boss id, so defeat objectives and triggers are ambiguous.`, `Rename one of them.`);
    }
  });
  for (const [id, regs] of ix.landmarks) {
    if (ix.regions.has(id)) ctx.add("id.ambiguous", "regions", `"${id}" is both a region id and a landmark id, so reach objectives are ambiguous.`, "Rename the landmark.");
    void regs;
  }
  spec.objects.forEach((o) => {
    if (ix.npcs.has(o.id)) ctx.add("id.ambiguous", "objects", `"${o.id}" is both an NPC id and an object id, so deliver objectives are ambiguous.`, "Rename the object.");
  });
}
