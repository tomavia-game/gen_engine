/**
 * Mutation suite: break the reference fixtures in targeted ways and assert
 * the right code fires (and that fixable breaks come back fixed).
 */
import { describe, expect, it } from "vitest";
import type { GameSpec, Issue } from "@gen/spec";
import { CODES } from "./codes";
import { createStaticCheck, staticCheck } from "./static";
import { describeIssues, findIssue, fixture, make, type FixtureName, type Want } from "./testkit";

interface Case {
  name: string;
  fixture: FixtureName;
  mutate(s: GameSpec): void;
  want: Want[];
  /** Extra assertions on the fixed spec. */
  after?(spec: GameSpec, issues: Issue[]): void;
}

const E: FixtureName = "side_emberwake";
const L: FixtureName = "top_lanternfox";

const cases: Case[] = [
  {
    name: "dialogue and a quest description that quote a count the quest does not ask", fixture: E,
    mutate: (s) => {
      s.dialogues[0]!.nodes[0]!.text = "Bring me 7 Ember Shards from the ice, little one.";
      s.quests.find((q) => q.id === "old_flames")!.desc = "Tamsin would like 3 ember shards back.";
    },
    want: [
      { code: "text.count_mismatch", path: "dialogues[0].nodes[0].text", severity: "warn" },
      { code: "text.count_mismatch", path: /^quests\[\d+\]\.desc$/, severity: "warn" },
    ],
    after: (_s, issues) => expect(issues.find((i) => i.code === "text.count_mismatch")?.message).toMatch(/asks for 7 Ember Shard, but the game asks for 5/),
  },
  {
    name: "an item's text that quotes a price the shop does not ask", fixture: L,
    mutate: (s) => {
      const row = s.npcs.flatMap((n) => n.shop)[0]!;
      const money = s.items.find((i) => i.id === s.progression.currency)!.name;
      s.items.find((i) => i.id === row.item)!.desc = `Buy it for ${row.price + 7} ${money}.`;
    },
    want: [{ code: "text.price_mismatch", path: /^items\[\d+\]\.desc$/, severity: "warn" }],
  },
  /* ------------------------------------------------------------ references */
  {
    name: "text promising an ability whose item is never placed", fixture: E,
    mutate: (s) => {
      s.meta.tagline = "Earn the air dash with the Ember Boots and relight the beacon.";
      s.regions[0]!.beats = s.regions[0]!.beats.filter((b) => !(b.beat === "treasure" && b.ref === "ember_boots"));
    },
    want: [{ code: "text.promise_unkept", path: "meta.tagline", severity: "warn" }],
  },
  {
    name: "dangling enemy drop is dropped", fixture: L,
    mutate: (s) => { s.enemies[0]!.drops.push({ item: "ghost_coin", chance: 0.5 }); },
    want: [{ code: "ref.missing", fixed: true, path: "enemies[0].drops[1].item" }],
    after: (s) => expect(s.enemies[0]!.drops.map((d) => d.item)).toEqual(["glim"]),
  },
  {
    name: "dangling shop entry is dropped", fixture: L,
    mutate: (s) => { s.npcs[1]!.shop.unshift({ item: "moon_pie", price: 3 }); },
    want: [{ code: "ref.missing", fixed: true, path: "npcs[1].shop[0].item" }],
    after: (s) => expect(s.npcs[1]!.shop.map((x) => x.item)).toEqual(["heart_bun", "flare_kit"]),
  },
  {
    name: "dangling rule action is dropped, emptied rule removed", fixture: E,
    mutate: (s) => {
      s.rules[1]!.do.push(make.action({ do: "give_item", ref: "no_such_item", n: 1 }));
      s.rules.push(make.rule({ id: "only_bad", on: "enter_region", ref: "summit", do: [{ do: "spawn_enemy", ref: "nobody" }] }));
    },
    want: [
      { code: "ref.missing", fixed: true, path: "rules[1].do[1].ref" },
      { code: "ref.missing", fixed: true, path: "rules[4].do[0].ref" },
      { code: "rule.empty", fixed: true, path: "rules[4]" },
    ],
    after: (s) => { expect(s.rules).toHaveLength(4); expect(s.rules[1]!.do).toHaveLength(1); },
  },
  {
    name: "unknown music mood, weather and lighting actions are dropped", fixture: L,
    mutate: (s) => {
      s.rules[3]!.do.push(make.action({ do: "set_weather", ref: "acid_rain" }), make.action({ do: "set_lighting", ref: "strobe" }));
      s.rules[3]!.do[0]!.ref = "jazzy";
    },
    want: [
      { code: "ref.missing", fixed: true, path: "rules[3].do[0].ref" },
      { code: "ref.missing", fixed: true, path: "rules[3].do[1].ref" },
      { code: "ref.missing", fixed: true, path: "rules[3].do[2].ref" },
    ],
  },
  {
    name: "missing dialogue next is re-pointed to end", fixture: E,
    mutate: (s) => { s.dialogues[0]!.nodes[5]!.next = "nowhere"; s.dialogues[0]!.nodes[1]!.choices[0]!.next = "gone"; },
    want: [
      { code: "ref.missing", fixed: true, path: "dialogues[0].nodes[5].next" },
      { code: "ref.missing", fixed: true, path: "dialogues[0].nodes[1].choices[0].next" },
    ],
    after: (s) => {
      expect(s.dialogues[0]!.nodes[5]!.next).toBe("end");
      expect(s.dialogues[0]!.nodes[1]!.choices[0]!.next).toBe("end");
    },
  },
  {
    name: "optional refs: npc landmark, secondary weapon, quest next, behaviour, draft, currency", fixture: L,
    mutate: (s) => {
      s.npcs[0]!.at = "town_hall";
      s.player.secondary = "laser";
      s.quests[0]!.next = "epilogue";
      s.enemies[0]!.behavior = "dance";
      s.progression.draft = ["no_upgrade"];
      s.progression.currency = "doubloon";
    },
    want: [
      { code: "ref.missing", fixed: true, path: "npcs[0].at" },
      { code: "ref.missing", fixed: true, path: "player.secondary" },
      { code: "ref.missing", fixed: true, path: "quests[0].next" },
      { code: "ref.missing", fixed: true, path: "enemies[0].behavior" },
      { code: "ref.missing", fixed: true, path: "progression.draft[0]" },
      { code: "ref.missing", fixed: true, path: "progression.currency" },
    ],
    after: (s) => { expect(s.npcs[0]!.at).toBe(""); expect(s.player.secondary).toBe(""); expect(s.progression.draft).toEqual([]); },
  },
  {
    name: "connection to a missing region is an error", fixture: E,
    mutate: (s) => { s.regions[0]!.connections.push({ to: "the_moon" }); },
    want: [{ code: "ref.missing", severity: "error", path: "regions[0].connections[1].to" }],
  },
  {
    name: "quest pointed at a missing NPC", fixture: L,
    mutate: (s) => { s.quests[0]!.stages[0]!.objective.ref = "postmaster_odd"; },
    want: [{ code: "ref.missing", severity: "error", path: "quests[0].stages[0].objective.ref" }, { code: "win.unreachable" }],
  },
  {
    name: "missing start region, npc region, rule trigger and speaker", fixture: E,
    mutate: (s) => {
      s.start = "nowhere";
      s.npcs[0]!.region = "atlantis";
      s.rules[1]!.ref = "sumit";
      s.dialogues[0]!.nodes[0]!.who = "tamsin";
    },
    want: [
      { code: "ref.missing", path: "start" },
      { code: "ref.missing", path: "npcs[0].region" },
      { code: "ref.missing", path: "rules[1].ref" },
      { code: "ref.missing", path: "dialogues[0].nodes[0].who" },
    ],
  },
  {
    name: "condition, item effect, gate and checklist refs", fixture: E,
    mutate: (s) => {
      s.rules[2]!.if[0]!.ref = "cold_tea";
      s.items[0]!.ref = "rocket_jump";
      s.regions[1]!.connections[0]!.gate = { kind: "quest", ref: "no_quest", n: 1 };
      s.brief.checklist.push({ id: "c_layout", text: "a maze", check: "uses_layout", ref: "labyrinth", n: 0 });
    },
    want: [
      { code: "ref.missing", path: "rules[2].if[0].ref" },
      { code: "ref.missing", path: "items[0].ref" },
      { code: "ref.missing", path: "regions[1].connections[0].gate.ref" },
      { code: "ref.missing", path: "brief.checklist[4].ref" },
    ],
  },
  {
    name: "behaviour with a missing state transition is fixed", fixture: E,
    mutate: (s) => {
      s.behaviors.push({ id: "sleepy", states: [{ id: "nap", enter: [], tick: [], every: 1, transitions: [{ to: "wake", when: "player_near", n: 3, ref: "" }] }] });
      s.enemies[0]!.behavior = "sleepy";
    },
    want: [{ code: "ref.missing", fixed: true, path: "behaviors[0].states[0].transitions[0].to" }],
    after: (s) => expect(s.behaviors[0]!.states[0]!.transitions).toEqual([]),
  },
  {
    name: "key gate naming a non-key item", fixture: E,
    mutate: (s) => { s.items[1]!.kind = "quest"; },
    want: [{ code: "ref.wrong_kind", severity: "warn", path: "regions[1].connections[0].gate.ref" }],
  },
  {
    name: "currency that is not a currency item", fixture: L,
    mutate: (s) => { s.items[4]!.kind = "collectible"; },
    want: [{ code: "ref.wrong_kind", path: "progression.currency", severity: "warn" }],
  },
  {
    name: "priced shop with no currency", fixture: L,
    mutate: (s) => { s.progression.currency = ""; },
    want: [{ code: "ref.missing", path: "progression.currency", severity: "error" }],
  },
  {
    name: "npc beat for an NPC placed elsewhere", fixture: L,
    mutate: (s) => { s.regions[1]!.beats[2]!.ref = "baker_fen"; },
    want: [{ code: "ref.npc_elsewhere", path: "regions[1].beats[2].ref" }],
  },
  {
    name: "duplicate ids are renamed", fixture: E,
    mutate: (s) => { s.enemies.push(make.enemy({ id: "frost_mite", name: "Second Mite", archetype: "chaser" })); },
    want: [{ code: "id.duplicate", fixed: true, path: "enemies[5].id" }],
    after: (s) => expect(s.enemies[5]!.id).toBe("frost_mite_2"),
  },
  {
    name: "duplicate landmark ids are renamed with local references", fixture: L,
    mutate: (s) => {
      s.regions[2]!.landmarks.push({ id: "post_office", name: "Dead Letter Office", tags: "dusty sorting room" });
      s.npcs[3]!.at = "post_office";
    },
    want: [{ code: "id.duplicate", fixed: true, path: "regions[2].landmarks[1].id" }],
    after: (s) => { expect(s.regions[2]!.landmarks[1]!.id).toBe("post_office_2"); expect(s.npcs[3]!.at).toBe("post_office_2"); expect(s.npcs[0]!.at).toBe("post_office"); },
  },
  {
    name: "an id shared by an enemy and a boss is ambiguous", fixture: E,
    mutate: (s) => { s.enemies[3]!.id = "rime_warden"; s.regions[1]!.enemies[2]!.enemy = "rime_warden"; },
    want: [{ code: "id.ambiguous" }],
  },

  /* ------------------------------------------------------------------ view */
  {
    name: "side-only start ability in a top game is removed", fixture: L,
    mutate: (s) => { s.player.abilities.push("double_jump"); },
    want: [{ code: "view.ability", fixed: true, path: "player.abilities[2]" }],
    after: (s) => expect(s.player.abilities).toEqual(["dash", "light"]),
  },
  {
    name: "side layout in a top game", fixture: L,
    mutate: (s) => { s.regions[1]!.layout = "side_linear"; },
    want: [{ code: "view.layout", severity: "error", path: "regions[1].layout" }],
  },
  {
    name: "side beat in a top game is removed", fixture: L,
    mutate: (s) => { s.regions[1]!.beats.splice(1, 0, { beat: "platforming", ref: "" }); },
    want: [{ code: "view.beat", fixed: true, path: "regions[1].beats[1]" }],
    after: (s) => expect(s.regions[1]!.beats.some((b) => b.beat === "platforming")).toBe(false),
  },
  {
    name: "top-only beat in a side game is removed", fixture: E,
    mutate: (s) => { s.regions[0]!.beats.splice(2, 0, { beat: "combat_room", ref: "" }); },
    want: [{ code: "view.beat", fixed: true, path: "regions[0].beats[2]" }],
  },
  {
    name: "region left with no valid beats", fixture: L,
    mutate: (s) => { s.regions[0]!.beats = [{ beat: "platforming", ref: "" }, { beat: "vertical", ref: "" }]; },
    want: [{ code: "region.no_beats", path: "regions[0].beats" }],
  },
  {
    name: "side-only objects in a top game: removed, or an error when used", fixture: L,
    mutate: (s) => {
      s.objects.push(make.object({ id: "old_ladder", type: "ladder", region: "marsh_road" }));
      s.objects.push(make.object({ id: "crusher_a", type: "crusher", region: "mill_cellars" }));
      s.rules.push(make.rule({ id: "crush", on: "interact", ref: "crusher_a", do: [{ do: "toast", text: "Crunch." }] }));
    },
    want: [
      { code: "view.object", fixed: true, path: "objects[2]" },
      { code: "view.object", severity: "error", path: "objects[3].type" },
    ],
  },
  {
    name: "twin-stick aim and 3D render in a side game are reset", fixture: E,
    mutate: (s) => { s.player.aim = "twin_stick"; s.meta.render = "3d"; },
    want: [{ code: "view.aim", fixed: true }, { code: "view.render", fixed: true }],
    after: (s) => { expect(s.player.aim).toBe("facing"); expect(s.meta.render).toBe("2d"); },
  },
  {
    name: "ability gate on a side-only ability in a top game", fixture: L,
    mutate: (s) => { s.regions[0]!.connections[0]!.gate = { kind: "ability", ref: "wall_jump", n: 1 }; },
    want: [{ code: "view.ability", severity: "error", path: "regions[0].connections[0].gate.ref" }, { code: "win.unreachable" }],
  },
  {
    name: "grant_ability of a view-less ability is dropped", fixture: L,
    mutate: (s) => { s.rules[1]!.do.push(make.action({ do: "grant_ability", ref: "glide" })); },
    want: [{ code: "view.ability", fixed: true, path: "rules[1].do[1]" }],
  },

  /* ------------------------------------------------------------- structure */
  {
    name: "region not connected from start", fixture: E,
    mutate: (s) => { s.regions[1]!.connections = []; },
    want: [{ code: "region.disconnected", path: "regions[2]" }, { code: "win.unreachable" }],
  },
  {
    name: "missing boss beat is added", fixture: E,
    mutate: (s) => { s.regions[2]!.beats.splice(1, 1); },
    want: [{ code: "region.boss_beat_missing", fixed: true }],
    after: (s, issues) => {
      expect(s.regions[2]!.beats.map((b) => b.beat)).toEqual(["rest", "landmark", "boss"]);
      expect(issues.filter((i) => i.severity === "error" && !i.fixed)).toEqual([]);
    },
  },
  {
    name: "boss beat without a boss", fixture: E,
    mutate: (s) => { s.regions[2]!.boss = ""; },
    want: [{ code: "region.boss_beat_orphan", path: "regions[2].beats[1]" }, { code: "win.unreachable" }],
  },
  {
    name: "two boss beats in one region", fixture: L,
    mutate: (s) => { s.regions[2]!.beats.push({ beat: "boss", ref: "" }); },
    want: [{ code: "region.multiple_boss_beats", path: "regions[2].beats" }],
  },
  {
    name: "waves beat without settings; settings without beat", fixture: L,
    mutate: (s) => { s.regions[1]!.beats.splice(2, 0, { beat: "waves", ref: "" }); s.regions[2]!.waves = { count: 3, seconds: 20 }; },
    want: [{ code: "region.waves_missing", path: "regions[1].waves" }, { code: "cleanup.empty", fixed: true, path: "regions[2].waves" }],
    after: (s) => expect(s.regions[2]!.waves).toBeUndefined(),
  },
  {
    name: "boss in two regions, boss in none, unused enemy", fixture: E,
    mutate: (s) => {
      s.regions[1]!.boss = "rime_warden";
      s.bosses.push(make.boss({ id: "spare_boss", name: "Spare", phases: [{ untilHpPct: 0, attacks: [{ pattern: "slam" }] }] }));
      s.enemies.push(make.enemy({ id: "lost_mite", name: "Lost Mite", archetype: "walker" }));
    },
    want: [
      { code: "boss.multiple_regions", path: "bosses[0]" },
      { code: "boss.unplaced", path: "bosses[1]" },
      { code: "enemy.unused", path: "enemies[5]" },
    ],
  },
  {
    name: "combat in a town, region with no layout beat", fixture: L,
    mutate: (s) => { s.regions[0]!.beats.splice(1, 0, { beat: "combat_room", ref: "" }); s.regions[1]!.beats = [{ beat: "intro", ref: "" }, { beat: "rest", ref: "" }]; },
    want: [{ code: "region.layout_beats", path: "regions[0].beats[1]" }, { code: "region.layout_beats", path: "regions[1].beats" }],
  },
  {
    name: "out-of-range tiers are clamped", fixture: E,
    mutate: (s) => { s.enemies[0]!.toughness = 9; s.regions[0]!.difficulty = 14; s.player.hp = 0; },
    want: [
      { code: "tier.clamped", fixed: true, path: "enemies[0].toughness" },
      { code: "tier.clamped", fixed: true, path: "regions[0].difficulty" },
      { code: "tier.clamped", fixed: true, path: "player.hp" },
    ],
    after: (s) => { expect(s.enemies[0]!.toughness).toBe(5); expect(s.regions[0]!.difficulty).toBe(10); expect(s.player.hp).toBe(1); },
  },

  /* ---------------------------------------------------------- lock and key */
  {
    name: "deleting the key item's source strands the summit", fixture: E,
    mutate: (s) => { s.regions[1]!.beats[6]!.ref = ""; },
    want: [
      { code: "progress.gate_unsatisfiable", path: "regions[1].connections[0].gate" },
      { code: "progress.region_unreachable", path: "regions[2]" },
      { code: "win.unreachable" },
    ],
  },
  {
    name: "region gated behind its own boss is circular", fixture: E,
    mutate: (s) => { s.regions[1]!.connections[0]!.gate = { kind: "boss", ref: "rime_warden", n: 1 }; s.objects[0]!.gate = { kind: "boss", ref: "rime_warden", n: 1 }; },
    want: [{ code: "progress.circular", path: "regions[2]" }],
    after: (_, issues) => expect(findIssue(issues, { code: "progress.circular", path: "regions[2]" })!.message).toMatch(/rime_warden/),
  },
  {
    name: "ability needed to reach the ability is circular", fixture: E,
    mutate: (s) => {
      s.regions[0]!.beats[6]!.ref = "";
      s.regions[1]!.beats[6]!.ref = "ember_boots";
      s.regions[1]!.beats.splice(7, 0, { beat: "treasure", ref: "beacon_key" });
    },
    want: [{ code: "progress.circular", path: "regions[1]" }],
  },
  {
    name: "one key for two locks can softlock", fixture: L,
    mutate: (s) => {
      s.objects.push(make.object({ id: "reed_chest", type: "chest", region: "marsh_road", item: "heart_bun", gate: { kind: "key", ref: "cellar_key" } }));
    },
    want: [{ code: "progress.softlock" }],
    after: (_, issues) => expect(findIssue(issues, { code: "progress.softlock" })!.message).toMatch(/reed_chest/),
  },
  {
    name: "flag gate nothing sets", fixture: L,
    mutate: (s) => { s.regions[1]!.connections[1]!.gate = { kind: "flag", ref: "mill_unsealed", n: 1 }; s.objects[0]!.gate = { kind: "flag", ref: "mill_unsealed", n: 1 }; },
    want: [
      { code: "flag.never_set", path: "regions[1].connections[1].gate" },
      { code: "progress.gate_unsatisfiable", path: "regions[1].connections[1].gate" },
      { code: "quest.stage_unreachable", path: "quests[0].stages[3].objective" },
    ],
  },
  {
    name: "teach beat before its ability; difficulty drop", fixture: E,
    mutate: (s) => { const b = s.regions[0]!.beats; [b[6], b[7]] = [b[7]!, b[6]!]; s.regions[2]!.difficulty = 1; },
    want: [{ code: "progress.teach_order", path: "regions[0].beats[6]" }, { code: "progress.difficulty_curve", path: "regions[2].difficulty" }],
  },
  {
    name: "difficulty cliff between regions (re-tiered by code)", fixture: E,
    mutate: (s) => { s.regions[1]!.difficulty = 9; },
    want: [{ code: "progress.difficulty_step", fixed: true, path: "regions[1].difficulty" }],
    after: (out) => expect(out.regions[1]!.difficulty).toBe(5),
  },
  {
    name: "items gate needing more copies than the spec provides", fixture: E,
    mutate: (s) => {
      s.items[1]!.kind = "quest";
      s.regions[1]!.connections[0]!.gate = { kind: "items", ref: "beacon_key", n: 3 };
      s.objects[0]!.gate = { kind: "items", ref: "beacon_key", n: 3 };
    },
    want: [{ code: "item.count_short", severity: "error", path: "regions[1].connections[0].gate.n" }],
    after: (_, issues) => expect(issues.some((i) => i.code === "progress.gate_unsatisfiable" && i.path === "regions[1].connections[0].gate")).toBe(false),
  },
  {
    name: "two key gates for one copy of a key", fixture: E,
    mutate: (s) => { s.objects[1]!.gate = { kind: "key", ref: "beacon_key", n: 1 }; },
    want: [{ code: "item.count_short", severity: "error", path: "items[1]" }],
  },
  {
    name: "a scattered collectible is left to the world stage", fixture: E,
    mutate: (s) => { s.regions[1]!.connections[0]!.gate = { kind: "items", ref: "ember_shard", n: 4 }; s.objects[0]!.gate = { kind: "items", ref: "ember_shard", n: 4 }; },
    want: [],
    after: (_, issues) => {
      expect(issues.some((i) => i.code === "item.count_short")).toBe(false);
      expect(issues.filter((i) => i.severity === "error" && !i.fixed)).toEqual([]);
    },
  },
  {
    name: "key that opens nothing", fixture: E,
    mutate: (s) => { s.items.push({ ...s.items[1]!, id: "spare_key", name: "Spare Key" }); s.regions[0]!.beats.splice(4, 0, { beat: "treasure", ref: "spare_key" }); },
    want: [{ code: "item.key_unused", path: "items[5]" }],
  },
  {
    name: "a tiny state cap truncates the search", fixture: L,
    mutate: () => {},
    want: [{ code: "progress.search_truncated", severity: "info" }],
  },

  /* -------------------------------------------------------------- win/lose */
  {
    name: "boss win with an unplaced boss", fixture: E,
    mutate: (s) => { s.win = { kind: "boss", ref: "rime_warden", n: 0, text: "Done." }; s.regions[2]!.boss = ""; s.regions[2]!.beats.splice(1, 1); },
    want: [{ code: "win.unreachable" }, { code: "boss.unplaced" }],
  },
  {
    name: "flag win nothing sets", fixture: L,
    mutate: (s) => { s.win = { kind: "flag", ref: "dawn", n: 0, text: "Dawn." }; },
    want: [{ code: "win.unreachable" }, { code: "flag.never_set", path: "win.ref" }],
  },
  {
    name: "win action reachable before the quest is done", fixture: E,
    mutate: (s) => { s.rules.push(make.rule({ id: "early", on: "enter_region", ref: "frozen_stair", do: [{ do: "win", text: "Early." }] })); },
    want: [{ code: "win.bypass", severity: "warn" }],
  },
  {
    name: "rule that wins at game start", fixture: L,
    mutate: (s) => { s.rules.push(make.rule({ id: "instant", on: "game_start", do: [{ do: "win", text: "Yay." }] })); },
    want: [{ code: "rule.win_at_start", path: "rules[4].do" }, { code: "win.bypass" }],
  },
  {
    name: "win quest not marked main", fixture: L,
    mutate: (s) => { s.quests[0]!.main = false; },
    want: [{ code: "win.not_main", path: "win.ref" }, { code: "quest.main_chain" }],
  },
  {
    name: "survive win with bad times and a short time limit", fixture: L,
    mutate: (s) => { s.win = { kind: "survive", ref: "", n: 0, text: "Dawn." }; },
    want: [{ code: "win.survive_time", path: "win.n", severity: "error" }],
  },
  {
    name: "time limit shorter than the survive win", fixture: L,
    mutate: (s) => { s.win = { kind: "survive", ref: "", n: 300, text: "Dawn." }; s.lose.timeLimit = 200; },
    want: [{ code: "lose.time_limit", path: "lose.timeLimit", severity: "error" }, { code: "rule.trigger_impossible", path: "rules[2].on" }],
  },
  {
    name: "permadeath in a long game", fixture: L,
    mutate: (s) => { s.lose.death = "permadeath"; s.meta.minutes = 45; },
    want: [{ code: "lose.permadeath_long", severity: "warn" }],
  },

  /* ---------------------------------------------------------------- quests */
  {
    name: "side quest nobody starts", fixture: E,
    mutate: (s) => { s.dialogues[0]!.nodes[4]!.do = []; },
    want: [{ code: "quest.never_started", severity: "warn", path: "quests[1]" }],
  },
  {
    name: "two unlinked main chains; quest next loop", fixture: L,
    mutate: (s) => {
      s.quests.push(make.quest({ id: "side_a", title: "A", main: true, auto: true, stages: [{ text: "Talk", objective: { type: "talk", ref: "baker_fen" } }], next: "side_b" }));
      s.quests.push(make.quest({ id: "side_b", title: "B", stages: [{ text: "Talk", objective: { type: "talk", ref: "hermit_sedge" } }], next: "side_a" }));
    },
    want: [{ code: "quest.main_chain" }, { code: "quest.next_cycle", path: "quests[1].next" }],
  },
  {
    name: "defeat objective for an enemy that never appears", fixture: E,
    mutate: (s) => {
      s.enemies.push(make.enemy({ id: "yeti", name: "Yeti", archetype: "brute" }));
      s.quests[1]!.stages.unshift({ text: "Hunt the yeti", objective: { type: "defeat", ref: "yeti", to: "", n: 1 }, then: [] });
    },
    want: [{ code: "quest.enemy_absent", path: "quests[1].stages[0].objective.ref", severity: "warn" }],
  },
  {
    name: "deliver objective whose item nothing gives", fixture: L,
    mutate: (s) => { s.dialogues[0]!.nodes[1]!.do.splice(0, 1); },
    want: [{ code: "quest.item_unobtainable", severity: "error", path: "quests[0].stages[1].objective.ref" }, { code: "win.unreachable" }],
  },
  {
    name: "collect objective needing more than exists", fixture: E,
    mutate: (s) => { s.quests[0]!.stages[1]!.objective.n = 3; },
    want: [{ code: "quest.item_unobtainable", severity: "error", path: "quests[0].stages[1].objective.n" }],
  },
  {
    name: "deliver item given only after the delivery stage", fixture: L,
    mutate: (s) => {
      // The miller's letter now only arrives when the stage after its delivery completes.
      s.dialogues[0]!.nodes[1]!.do.splice(2, 1);
      s.quests[0]!.stages[5]!.then.push(make.action({ do: "give_item", ref: "letter_miller", n: 1 }));
    },
    want: [{ code: "progress.circular", severity: "error", path: "quests[0].stages[4].objective" }, { code: "progress.circular", path: "win" }],
  },
  {
    name: "talk objective for an NPC in an unreachable region", fixture: L,
    mutate: (s) => {
      s.regions.push(make.region({ id: "far_isle", name: "Far Isle", layout: "top_overworld", beats: [{ beat: "npc", ref: "hermit_sedge" }] }));
      s.regions[1]!.connections.push({ to: "far_isle", gate: { kind: "flag", ref: "ferry_paid", n: 1 } });
      s.npcs[2]!.region = "far_isle";
      s.npcs[2]!.at = "";
    },
    want: [{ code: "quest.npc_unplaced", path: "quests[0].stages[2].objective" }],
  },
  {
    name: "activate a hazard; clear an empty town; choice flag unset; silly survive", fixture: L,
    mutate: (s) => {
      s.objects.push(make.object({ id: "spike_row", type: "spikes", region: "marsh_road" }));
      s.quests.push(make.quest({
        id: "odd_jobs", title: "Odd Jobs", auto: true, stages: [
          { text: "Use the spikes", objective: { type: "activate", ref: "spike_row" } },
          { text: "Clear the town", objective: { type: "clear", ref: "lowmarsh" } },
          { text: "Decide", objective: { type: "choice", ref: "never_chosen" } },
          { text: "Wait", objective: { type: "survive", n: 2 } },
        ],
      }));
    },
    want: [
      { code: "quest.activate_invalid", path: "quests[1].stages[0].objective.ref" },
      { code: "quest.clear_no_enemies", path: "quests[1].stages[1].objective.ref" },
      { code: "quest.choice_flag_unset", path: "quests[1].stages[2].objective.ref" },
      { code: "quest.survive_time", path: "quests[1].stages[3].objective.n" },
    ],
  },
  {
    // Ice-shelf (study round A): "Bring the Mast Coil to the Ridge Seal", a door. Only people and altars take items
    // in the sim; V1 accepted any usable object, and the mission softlocked in play.
    name: "deliver to a door", fixture: L,
    mutate: (s) => {
      s.objects.push(make.object({ id: "rusted_gate", type: "door", region: "marsh_road" }));
      s.quests.push(make.quest({
        id: "gate_offering", title: "Gate Offering", auto: true, stages: [
          { text: "Bring it to the gate", objective: { type: "deliver", ref: s.items[0]!.id, to: "rusted_gate", n: 1 } },
        ],
      }));
    },
    want: [{ code: "quest.activate_invalid", path: "quests[1].stages[0].objective.to" }],
  },
  {
    // #35: the greeting of the person a talk stage names carries advance_quest; talking already passes the stage.
    name: "advance_quest in the conversation of a talk stage's person", fixture: L,
    mutate: (s) => {
      s.dialogues.find((d) => d.id === "ode_talk")!.nodes[0]!.do.push(make.action({ do: "advance_quest", ref: "the_route" }));
    },
    want: [{ code: "quest.action_spent", severity: "warn", path: "dialogues[0].nodes[0].do[0]" }],
  },
  {
    // #98: a chest with neither an item nor a flag gives and does nothing.
    name: "a chest with no item and no flag", fixture: L,
    mutate: (s) => {
      s.objects.push(make.object({ id: "bare_box", type: "chest", name: "Bare Box", region: "lowmarsh" }));
    },
    want: [{ code: "object.chest_empty", severity: "error", path: /^objects\[\d+\]\.item$/ }],
  },
  {
    // #66: a door a rule opens on a story beat has no gate, so the player opens it by hand first.
    name: "a door the story opens has no gate", fixture: L,
    mutate: (s) => {
      const door = s.objects.find((o) => o.id === "mill_door")!;
      delete (door as { gate?: unknown }).gate;
      s.rules.push({ id: "mill_opens", on: "quest_stage", ref: s.quests[0]!.id, n: 1, if: [], do: [make.action({ do: "open", ref: "mill_door" })], once: true } as (typeof s.rules)[number]);
    },
    want: [{ code: "object.story_door_ungated", severity: "warn" }],
  },
  {
    name: "a game that ends on an altar usable from the start", fixture: E,
    mutate: (s) => {
      const q = s.quests.find((x) => x.id === s.win.ref)!;
      s.objects.push({ id: "last_altar", type: "altar", name: "Last Altar", region: s.start, at: "", item: "", flag: "", text: "", hidden: false, look: { tags: "stone altar" } } as unknown as (typeof s.objects)[number]);
      q.stages.push({ text: "Use the Last Altar", objective: { type: "activate", ref: "last_altar", to: "", n: 1 }, then: [] } as unknown as (typeof q.stages)[number]);
    },
    want: [{ code: "finale.early", severity: "warn", path: /^quests\[\d+\]\.stages\[\d+\]\.objective$/ }],
  },
  {
    // #127: a game without fighting still places enemies, and every regional enemy hurts.
    name: "no fighting promised, an enemy still placed", fixture: L,
    mutate: (s) => {
      s.brief.checklist.push({ id: "c_peace", text: "No fighting.", check: "uses_weapon_kind", ref: "none", n: 0 });
    },
    want: [{ code: "peace.enemy_hurts", severity: "warn", path: /^regions\[\d+\]\.enemies\[\d+\]$/ }],
  },
  {
    // #64: an item's text says to show it to someone whose conversation has no line for it.
    name: "a clue the text says to show to someone who has no line for it", fixture: L,
    mutate: (s) => {
      const npc = s.npcs.find((n) => n.dialogue)!;
      s.items[0]!.desc = `A torn note. Show it to ${npc.name}.`;
    },
    want: [{ code: "item.show_unbuilt", severity: "warn", path: "items[0].desc" }],
  },
  {
    // #105: a top-view game hands out swim with no gate that asks for it: no water is laid.
    name: "swim granted with no gate that needs it", fixture: L,
    mutate: (s) => {
      s.items.push({ ...s.items[0]!, id: "cork_vest", name: "Cork Vest", kind: "ability", ref: "swim" });
    },
    want: [{ code: "ability.unneeded", severity: "warn" }],
  },
  {
    // #136: a line ties the boss's shield to an authored object; the shield falls only to its own pylons or minions.
    name: "a line that ties the boss's shield to an object", fixture: E,
    mutate: (s) => {
      s.bosses[0]!.phases[0]!.attacks[0]!.pattern = "shield_phase";
      const o = s.objects[0]!;
      s.items[0]!.desc = `Break the ${o.name} to drop the boss's shield.`;
    },
    want: [{ code: "text.shield_source", severity: "warn", path: "items[0].desc" }],
  },
  {
    name: "main stage behind a gate nothing opens", fixture: E,
    mutate: (s) => {
      // A quest item: the generator never scatters those, so the spec's count is exact.
      s.items.push({ ...s.items[3]!, id: "lost_relic", name: "Lost Relic", kind: "quest" });
      s.objects[1]!.gate = { kind: "items", ref: "lost_relic", n: 1 };
    },
    want: [
      { code: "quest.stage_unreachable", severity: "error", path: "quests[0].stages[3].objective" },
      { code: "item.count_short", path: "objects[1].gate.n" },
      { code: "item.unobtainable", path: "items[5]" },
    ],
  },

  /* -------------------------------------------------------------- dialogue */
  {
    name: "orphan dialogue node", fixture: E,
    mutate: (s) => { s.dialogues[0]!.nodes.push({ id: "lost", who: "old_tamsin", text: "Nobody hears this.", emote: "neutral", next: "end", choices: [], do: [] }); },
    want: [{ code: "dialogue.unreachable_node", path: "dialogues[0].nodes[7]" }],
  },
  {
    name: "conditional last start is made unconditional; shadowed start", fixture: L,
    mutate: (s) => {
      s.dialogues[0]!.starts[1]!.if = [{ test: "flag", ref: "got_mail", op: "not", n: 0 }];
      s.dialogues[1]!.starts.reverse();
    },
    want: [
      { code: "dialogue.last_start_conditional", fixed: true, path: "dialogues[0].starts[1].if" },
      { code: "dialogue.start_shadowed", path: "dialogues[1].starts[1]" },
    ],
    after: (s) => expect(s.dialogues[0]!.starts[1]!.if).toEqual([]),
  },
  {
    name: "dialogue loop with no way to end", fixture: E,
    mutate: (s) => { s.dialogues[0]!.nodes[5]!.next = "after_boss"; s.dialogues[0]!.nodes[6]!.next = "again"; },
    want: [{ code: "dialogue.dead_end", path: "dialogues[0].nodes[5]" }],
  },
  {
    name: "every choice conditional", fixture: E,
    mutate: (s) => { for (const c of s.dialogues[0]!.nodes[1]!.choices) c.if = [{ test: "flag", ref: "knows_boots", op: "is", n: 0 }]; },
    want: [{ code: "dialogue.choices_may_all_fail", path: "dialogues[0].nodes[1].choices" }],
  },
  {
    name: "huge dialogue; unused dialogue", fixture: L,
    mutate: (s) => {
      const nodes = Array.from({ length: 35 }, (_, i) => ({ id: `n${i}`, who: "narrator", text: "...", next: i < 34 ? `n${i + 1}` : "end" }));
      s.dialogues.push(make.dialogue({ id: "saga", starts: [{ node: "n0" }], nodes }));
    },
    want: [{ code: "dialogue.too_many_nodes", path: "dialogues[4].nodes" }, { code: "dialogue.unused", path: "dialogues[4]" }],
  },
  {
    // #68: survive the waves, then defeat the boss, in a region whose boss is in the fight from the start.
    name: "a boss met before the waves the quest asks to survive", fixture: L,
    mutate: (s) => {
      const r = s.regions.find((x) => x.id === "mill_cellars")!;
      r.waves = { count: 2, seconds: 30 };
      r.beats.splice(1, 0, { beat: "waves", ref: "" });
      s.quests[0]!.stages.splice(5, 0, { text: "Survive 2 waves in the Mill Cellars", objective: { type: "survive", ref: "", to: "", n: 2 }, then: [] });
    },
    want: [{ code: "quest.boss_before_waves", path: "quests[0].stages[6].objective" }],
  },
  {
    // #109: a wave's reward that also lies in a chest.
    name: "a wave reward also in a treasure beat", fixture: L,
    mutate: (s) => {
      const r = s.regions.find((x) => x.id === "marsh_road")!;
      r.waves = { count: 2, seconds: 30 };
      r.beats.splice(1, 0, { beat: "waves", ref: "" }, { beat: "treasure", ref: s.items[0]!.id });
      s.rules.push({ id: "wave_gift", on: "wave_cleared", ref: "", n: 1, if: [], once: true, do: [{ do: "give_item", ref: s.items[0]!.id, n: 1, at: "", text: "" }] });
    },
    want: [{ code: "item.wave_and_chest", path: "regions[1].beats[2]" }],
  },
  {
    name: "a paid key also in a chest before the step, and a delivery's item handed out twice", fixture: L,
    mutate: (s) => {
      const npc = s.npcs.find((n) => n.region === s.start)!;
      s.items.push({ ...structuredClone(s.items[0]!), id: "sealed_note", name: "Sealed Note", kind: "quest" }, { ...structuredClone(s.items[0]!), id: "odd_blade", name: "Odd Blade", kind: "quest" });
      s.regions.find((r) => r.id === s.start)!.beats.splice(1, 0, { beat: "treasure", ref: "odd_blade" });
      s.player.items.push({ item: "sealed_note", n: 1 });
      s.rules.push({ id: "note_again", on: "game_start", ref: "", n: 0, if: [], once: true, do: [{ do: "give_item", ref: "sealed_note", n: 1, at: "", text: "" }] });
      s.quests[0]!.stages.unshift({ text: "Bring the Sealed Note", objective: { type: "deliver", ref: "sealed_note", to: npc.id, n: 1 }, then: [{ do: "give_item", ref: "odd_blade", n: 1, at: "", text: "" }] });
    },
    want: [{ code: "item.before_payment", path: "regions[0].beats[1]" }, { code: "item.oversupplied", path: /^rules\[\d+\]\.do\[0\]$/ }],
  },
  {
    // #69: the goal says guard, pylons exist, no defend stage names one.
    name: "a defend game with nothing to defend", fixture: L,
    mutate: (s) => {
      s.text.goal = "Guard the Beacon Stone through the night.";
      s.objects.push(make.object({ id: "beacon_stone", type: "pylon", name: "Beacon Stone", region: "lowmarsh" }));
    },
    want: [{ code: "quest.unguarded", path: "objects[2]" }],
  },
  {
    // #36: the winning quest's choice stage, two options with different outcome flags nothing reads, same result.
    name: "a final choice that decides nothing; a label that spoils it", fixture: L,
    mutate: (s) => {
      s.quests[0]!.stages[4]!.objective = { type: "choice", ref: "miller_delivered", to: "", n: 1 };
      const ask = s.dialogues[3]!.nodes[1]!;
      ask.choices[0]!.text = "It's yours. Here. (the dead rest)";
      ask.choices[1]!.do[1]!.ref = "letter_kept";
    },
    want: [{ code: "choice.decides_nothing", path: "quests[0].stages[4].objective" }, { code: "choice.label_spoils", path: "dialogues[3].nodes[1].choices[0]" }],
  },
  {
    name: "a final choice with an answer that ends nothing (#306)", fixture: L,
    mutate: (s) => {
      s.quests[0]!.stages.at(-1)!.objective = { type: "choice", ref: "letter_given", to: "", n: 1 };
      const ask = s.dialogues[3]!.nodes[1]!;
      ask.text = "What will you do with the letter?";
      ask.choices[0]!.text = "Give the letter back";
      ask.choices[0]!.do = [{ do: "set_flag", ref: "letter_given", n: 0, at: "", text: "" }];
      ask.choices[1]!.text = "Keep the letter";
      ask.choices[1]!.do = [{ do: "set_flag", ref: "letter_kept", n: 0, at: "", text: "" }];
    },
    want: [{ code: "choice.option_no_end", path: "dialogues[3].nodes[1].choices[1]" }],
  },
  {
    name: "a line that waits for the quest that wins the game (#315)", fixture: L,
    mutate: (s) => { s.dialogues[0]!.starts.unshift({ node: s.dialogues[0]!.nodes[0]!.id, if: [{ test: "quest", ref: s.win.ref, op: "done", n: 0 }] }); },
    want: [{ code: "win.waits_on_win", path: "dialogues[0].starts[0]" }],
  },
  {
    name: "flag read but never set; flag set but never read", fixture: L,
    mutate: (s) => { s.dialogues[1]!.starts[0]!.if[0]!.ref = "fen_happy"; },
    want: [{ code: "flag.never_set", path: "dialogues[1].starts[0].if[0]" }, { code: "flag.unused", path: "dialogues[1].nodes[0].do[0]" }],
  },

  /* ----------------------------------------------------------------- rules */
  {
    name: "impossible triggers", fixture: E,
    mutate: (s) => {
      s.rules.push(make.rule({ id: "p5", on: "boss_phase", ref: "rime_warden", n: 5, do: [{ do: "shake", n: 2 }] }));
      s.rules.push(make.rule({ id: "wv", on: "wave_cleared", do: [{ do: "shake", n: 2 }] }));
      s.rules.push(make.rule({ id: "vr", on: "var_reached", ref: "score", n: 10, do: [{ do: "shake", n: 2 }] }));
    },
    want: [
      { code: "rule.trigger_impossible", path: "rules[4].on" },
      { code: "rule.trigger_impossible", path: "rules[5].on" },
      { code: "rule.trigger_impossible", path: "rules[6].on" },
    ],
  },
  {
    name: "rule whose condition never holds never fires", fixture: L,
    mutate: (s) => {
      s.rules.push(make.rule({ id: "sign_after", on: "interact", ref: "marsh_sign", if: [{ test: "quest", ref: "the_route", op: "done" }], do: [{ do: "toast", text: "The ink has faded." }] }));
    },
    want: [{ code: "rule.never_fires", path: "rules[4]" }],
  },
  {
    name: "repeatable rules that re-trigger each other", fixture: E,
    mutate: (s) => {
      s.rules.push(make.rule({ id: "ping", on: "flag_set", ref: "a", once: false, do: [{ do: "set_flag", ref: "b" }] }));
      s.rules.push(make.rule({ id: "pong", on: "flag_set", ref: "b", once: false, do: [{ do: "set_flag", ref: "a" }] }));
    },
    want: [{ code: "rule.loop" }],
  },
  {
    name: "contradictory rule conditions", fixture: E,
    mutate: (s) => { s.rules[1]!.if = [{ test: "flag", ref: "boss_down", op: "is", n: 0 }, { test: "flag", ref: "boss_down", op: "not", n: 0 }]; },
    want: [{ code: "rule.contradiction", path: "rules[1].if[1]" }],
  },

  /* -------------------------------------------------------------- fairness */
  {
    name: "last boss phase non-zero is normalised", fixture: E,
    mutate: (s) => { s.bosses[0]!.phases[1]!.untilHpPct = 10; },
    want: [{ code: "boss.phase_order", fixed: true, path: "bosses[0].phases" }],
    after: (s) => expect(s.bosses[0]!.phases.map((p) => p.untilHpPct)).toEqual([50, 0]),
  },
  {
    name: "unsorted and duplicate phase thresholds are normalised", fixture: L,
    mutate: (s) => { const p = s.bosses[0]!.phases; p[0]!.untilHpPct = 33; p[1]!.untilHpPct = 66; p[2]!.untilHpPct = 33; },
    want: [{ code: "boss.phase_order", fixed: true }],
    after: (s) => expect(s.bosses[0]!.phases.map((p) => p.untilHpPct)).toEqual([66, 33, 0]),
  },
  {
    name: "passive phase; summon without minion", fixture: L,
    mutate: (s) => {
      s.bosses[0]!.phases[1]!.attacks = [{ pattern: "enrage", power: 3, speed: 3, element: "none", minion: "" }];
      s.bosses[0]!.phases[0]!.attacks[2]!.minion = "";
    },
    want: [{ code: "boss.phase_passive", path: "bosses[0].phases[1].attacks" }, { code: "boss.minion_missing", path: "bosses[0].phases[0].attacks[2].minion" }],
  },
  {
    name: "spawner without minion; minion loop", fixture: L,
    mutate: (s) => {
      s.enemies[6]!.minion = "";
      s.enemies.push(make.enemy({ id: "pod_a", name: "Pod A", archetype: "spawner", minion: "pod_b" }));
      s.enemies.push(make.enemy({ id: "pod_b", name: "Pod B", archetype: "splitter", minion: "pod_a" }));
      s.regions[2]!.enemies.push({ enemy: "pod_a", weight: 1 });
    },
    want: [{ code: "enemy.minion_missing", path: "enemies[6].minion" }, { code: "enemy.minion_loop", path: "enemies[7].minion" }],
  },
  {
    name: "player cannot damage what they must defeat", fixture: E,
    mutate: (s) => { s.weapons[0]!.kind = "none"; s.weapons[1]!.kind = "heal_pulse"; },
    want: [{ code: "player.cannot_damage", path: "player.primary" }, { code: "win.unreachable" }],
  },
  {
    name: "absurdly tough enemies and boss", fixture: E,
    mutate: (s) => {
      s.meta.difficulty = "tough";
      for (const w of s.weapons) w.damage = 1;
      s.enemies[3]!.toughness = 5;
      s.bosses[0]!.toughness = 5;
    },
    want: [{ code: "enemy.too_tough", path: "enemies[3].toughness" }, { code: "boss.too_tough", path: "bosses[0].toughness" }],
  },

  /* ------------------------------------------------------------------ text */
  {
    name: "empty, overlong and duplicate text; unknown hint topic", fixture: L,
    mutate: (s) => {
      s.player.name = "";
      s.meta.title = "T".repeat(80);
      s.npcs[2]!.name = "Fen";
      s.text.hints.push({ about: "grapple", text: "Hook onto things." });
    },
    want: [
      { code: "text.empty", path: "player.name" },
      { code: "text.too_long", path: "meta.title" },
      { code: "text.duplicate_name", path: "npcs[2].name" },
      { code: "text.hint_about", path: "text.hints[4].about" },
    ],
  },
  {
    name: "cryptic text: vague goal, silent shopkeeper, filler, no verbs, mood banner, long toast", fixture: L,
    mutate: (s) => {
      s.text.goal = "Bring the light home.";
      const shop = s.dialogues.find((d) => d.id === s.npcs[1]!.dialogue)!;
      for (const n of shop.nodes) n.text = "Bargain, bargain!";
      s.quests[0]!.stages[1]!.text = "The baker waits";
      s.regions[1]!.intro = "Reeds whisper in the wet.";
      s.rules[2]!.do[0]!.text = "Lit enemies move slowly. Keep your lantern between you and the dark, and never, ever answer the reeds.";
    },
    want: [
      { code: "text.goal_vague", path: "text.goal" },
      { code: "text.shop_vague", path: /^dialogues\[\d\]$/ },
      { code: "text.filler_line", path: /^dialogues\[\d\]\.nodes\[\d\]\.text$/ },
      { code: "text.no_verb", path: "quests[0].stages[1].text" },
      { code: "text.region_intro", path: "regions[1].intro" },
      { code: "text.wordy", path: "rules[2].do[0].text" },
    ],
  },
  {
    name: "no goal sentence; a quest-giver who never names the place", fixture: L,
    mutate: (s) => { s.text.goal = ""; },
    want: [{ code: "text.goal_missing", path: "text.goal" }, { code: "text.quest_giver_vague", path: "dialogues[0]" }],
  },
  {
    name: "a bark that gives an instruction; a bark that says nothing", fixture: L,
    mutate: (s) => { s.npcs[0]!.barks = [{ if: [], text: `Go to ${s.regions[1]!.name} before dark.` }, { if: [], text: "Hey, hey!" }]; },
    want: [{ code: "text.small_talk", path: "npcs[0].barks[0].text" }, { code: "text.filler_line", path: "npcs[0].barks[1].text" }],
  },

  {
    name: "a cut-off title, a jump in a top view without vault, a sign repeating its banner, two toasts for one stage", fixture: L,
    mutate: (s) => {
      s.quests[0]!.title = "Find the Ledger Page at the Room of Mr.";
      s.player.abilities = s.player.abilities.filter((a) => a !== "vault");
      s.items = s.items.filter((i) => !(i.kind === "ability" && i.ref === "vault"));
      s.bosses[0]!.phases[0]!.bark = "Jump out of the way when I slam!";
      const r = s.regions[0]!;
      r.intro = `${r.name}: Talk to the postmaster first.`;
      s.objects.push({ id: "same_sign", type: "sign", name: "Sign", region: r.id, at: "", item: "", flag: "", text: "Talk to the postmaster first.", hidden: false });
      const q = s.quests[0]!;
      q.stages[0]!.then.push({ do: "toast", ref: "", n: 0, at: "", text: "The postmaster is waiting." });
      s.rules.push({ ...structuredClone(s.rules[0]!), id: "twice", on: "quest_stage", ref: q.id, n: 1, if: [], once: true, do: [{ do: "toast", ref: "", n: 0, at: "", text: "Go see the postmaster." }] });
    },
    want: [
      { code: "text.cut_off", path: "quests[0].title" },
      { code: "text.no_such_move", path: "bosses[0].phases[0].bark" },
      { code: "text.sign_repeats_banner", path: /^objects\[\d+\]\.text$/ },
      { code: "text.double_toast", path: /^rules\[\d+\]\.do\[0\]\.text$/ },
    ],
  },

  {
    name: "a giver who names themselves; a boss in person who gives directions", fixture: L,
    mutate: (s) => {
      const [a, b] = [s.npcs[0]!, s.npcs[1]!];
      const da = s.dialogues.find((d) => d.id === a.dialogue)!;
      da.nodes.find((n) => n.who === a.id)!.text = `Talk to ${a.name} by the well. That is me!`;
      b.name = s.bosses[0]!.name;
      const db = s.dialogues.find((d) => d.id === b.dialogue)!;
      db.nodes.find((n) => n.who === b.id)!.text = `Head on to ${s.regions[1]!.name} next.`;
    },
    want: [
      { code: "text.self_named", path: /^dialogues\[\d+\]\.nodes\[\d+\]\.text$/ },
      { code: "text.foe_directions", path: /^dialogues\[\d+\]\.nodes\[\d+\]\.text$/ },
    ],
  },
  {
    name: "a banner naming a place the game does not have", fixture: L,
    mutate: (s) => { s.regions[0]!.intro = `${s.regions[0]!.name}: Stand at the Accuse Altar and wait.`; },
    want: [{ code: "text.unknown_place", path: "regions[0].intro" }],
  },

  {
    name: "a currency nothing spends whose text promises a level-up (round B, Straw Sentinel)", fixture: L,
    mutate: (s) => {
      for (const n of s.npcs) n.shop = [];
      s.items.find((i) => i.id === "glim")!.desc = "Collect them to fill your level bar and pick an upgrade.";
    },
    want: [
      { code: "item.no_use", path: /^items\[\d+\]$/ },
      { code: "text.xp_promise", path: /^items\[\d+\]\.desc$/ },
    ],
  },

  {
    name: "text promising new rooms on each run and a choice after every room (round C, Fox Fold)", fixture: L,
    mutate: (s) => {
      s.progression.xp = true;
      s.text.intro[0] = "If you fall, you start a new run with a different chain of rooms.";
      s.text.intro[1] = "Pick an upgrade after every room.";
    },
    want: [
      { code: "text.run_promise", path: "text.intro[0]" },
      { code: "text.draft_promise", path: "text.intro[1]" },
    ],
  },

  {
    name: "a win text that says the player accused someone in a game with no step that names anyone (#272)", fixture: L,
    mutate: (s) => {
      s.win.text = "You accused the fox at the Long Table. The lanterns are safe.";
    },
    want: [{ code: "text.ending_act", path: "win.text" }],
  },

  {
    name: "a choice after every room is no promise when a rule offers it on each cleared room (#221)", fixture: L,
    mutate: (s) => {
      s.progression.xp = true;
      s.text.intro[1] = "Pick an upgrade after every room.";
      s.rules.push({ id: "upgrade_after_room", on: "room_cleared" as never, ref: "", n: 0, if: [], once: false, do: [{ do: "offer_upgrade" as never, ref: "", n: 0, at: "", text: "" }] });
    },
    want: [],
  },

  /* ----------------------------------------------------------------- waves */
  {
    name: "wave game: survive past the waves, defend a switch, a wave 1 of shooters", fixture: L,
    mutate: (s) => {
      const r = s.regions[1]!;
      r.waves = { count: 3, seconds: 30 };
      r.beats.push({ beat: "waves", ref: "" });
      r.enemies = [{ enemy: "paper_wraith", weight: 1 }];
      s.objects.push(make.object({ id: "lamp_switch", type: "switch", name: "Lamp Switch", region: "marsh_road", flag: "lamp_on" }));
      s.quests.push(make.quest({ id: "hold", title: "Hold the road", auto: true, stages: [
        { text: "Survive 3 waves", objective: { type: "survive", ref: "", to: "", n: 3 }, then: [] },
        { text: "Survive 2 more waves", objective: { type: "survive", ref: "", to: "", n: 2 }, then: [] },
        { text: "Protect the Lamp Switch", objective: { type: "defend", ref: "lamp_switch", n: 30 }, then: [] },
      ] }));
    },
    want: [
      { code: "quest.survive_waves", path: "quests[1].stages[1].objective.n" },
      { code: "quest.defend_unthreatened", path: "quests[1].stages[2].objective.ref", severity: "warn" },
      { code: "fair.wave_outrange", path: "regions[1].enemies" },
    ],
  },
  {
    name: "wrong wave number in dialogue is corrected", fixture: L,
    mutate: (s) => {
      s.regions[1]!.waves = { count: 4, seconds: 30 };
      s.regions[1]!.beats.push({ beat: "waves", ref: "" });
      s.dialogues[0]!.nodes[0]!.text = "Hold the road through all 6 waves.";
    },
    want: [{ code: "text.wave_count", fixed: true, path: "dialogues[0].nodes[0].text" }],
    after: (s) => expect(s.dialogues[0]!.nodes[0]!.text).toBe("Hold the road through all 4 waves."),
  },
  /* ------------------------------------------------------------- checklist */
  {
    name: "unmet checklist requirement", fixture: E,
    mutate: (s) => { s.brief.checklist.push({ id: "c_glide", text: "The player can glide", check: "has_ability", ref: "glide", n: 0 }); },
    want: [{ code: "checklist.fail", path: "brief.checklist[4]" }],
  },
];

const truncated = createStaticCheck({ maxStates: 3 });

describe("mutation suite", () => {
  for (const c of cases) {
    it(c.name, () => {
      const spec = fixture(c.fixture);
      c.mutate(spec);
      const run = c.name.startsWith("a tiny state cap") ? truncated : staticCheck;
      const { spec: out, issues } = run(spec);
      for (const w of c.want) {
        expect(findIssue(issues, w), `expected ${JSON.stringify({ ...w, path: String(w.path ?? "") })}\n${describeIssues(issues)}`).toBeDefined();
      }
      c.after?.(out, issues);
    });
  }

  it("never mutates its input", () => {
    const spec = fixture(E);
    spec.bosses[0]!.phases[1]!.untilHpPct = 10;
    const before = JSON.stringify(spec);
    staticCheck(spec);
    expect(JSON.stringify(spec)).toBe(before);
  });

  it("exercises every issue code except those that need engine-side changes", () => {
    // Not reachable from a spec alone: tuning tables, disabled vocabulary, pipeline stages and the external finder.
    // World-stage codes are exercised in dynamic/world.test.ts.
    const exempt = new Set(["fair.tell_floor", "vocab.disabled", "verify.playtests_skipped", "verify.runs_skipped", "verify.stage_failed", "verify.solver_disagrees", "text.protected_name",
      // Raised by the pipeline after structural repair (it compares the final game with the authored one).
      "text.stale_name",
      // Raised by the pipeline from the bots' measured play time against meta.minutes (stages/pace.ts).
      "pace.short",
      // Open worlds only (mission conditions and items): exercised by open/mutations.test.ts.
      "text.condition_unkept", "text.stray_item", "text.stray_place",
      // Statically it fires only for a row without a stand-in (visuals/reach.test.ts, fake table): a spec carries no art.
      // On the real table it fires in the pipeline, which sees the resolved art: a state whose stand-in is drawn from
      // the thing's own sprite is missing when that sprite is unresolved (packages/pipeline/src/visuals/plan.test.ts, act.test.ts).
      "visual.state_uncovered",
      "stealth.nothing_to_pass",
      ...Object.keys(CODES).filter((k) => k === "text.wrong_direction" || k.startsWith("world.") || k.startsWith("playtest.") || k.startsWith("inject.") || k.startsWith("balance.")),
      // Open-world codes (L1's life.* and C1's city.* among them) and the content limits are exercised by open/mutations.test.ts on the open fixtures.
      ...Object.keys(CODES).filter((k) => k.startsWith("open.") || k.startsWith("life.") || k.startsWith("city.") || k === "text.limit"),
      // V1 survival-depth codes are exercised by open/wild.test.ts.
      ...Object.keys(CODES).filter((k) => k.startsWith("wild."))]);
    const wanted = new Set(cases.flatMap((c) => c.want.map((w) => w.code)));
    // Dynamic codes (playtest, inject, balance) are exercised by dynamic/*.test.ts.
    // The human stage's codes are exercised by dynamic/human/*.test.ts.
    const missing = Object.keys(CODES).filter((k) => !wanted.has(k) && !exempt.has(k) && !/^(playtest|inject|balance|human)\./.test(k));
    expect(missing).toEqual([]);
  });
});
