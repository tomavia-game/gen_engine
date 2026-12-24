/**
 * Promises the creator's request made, kept through the repair ladders (docs/PIPELINE.md, "Promises").
 *
 * The brief's checklist is the list of what the request asked for, each with a machine check
 * (`evaluateChecklist` in @gen/verify). The ladders cut and simplify to make a game playable; this
 * module decides, per check kind, (1) which repairs address a miss, (2) which ladder fixes must not
 * break a kept entry when a gentler rung exists, and (3) whether an entry that still fails at the end
 * fails the job or ships with a plain note for the creator. `PROMISE_RULES` is that table; the code
 * below implements the repairs it names.
 *
 * Deterministic: every function is spec -> spec, built from the spec alone.
 */
import { parseSpec, type ChecklistItem, type GameSpec, type QuestStage } from "@gen/spec";
import { evaluateChecklist, evaluateItem, fightsIn, FIGHT_BEATS, FIGHTING_ROLES, HARMLESS_WEAPONS, itemKindCount, objectiveCount, playerWeaponIds, promisesFacts, promisesPeace, regionsWithoutFact, wavesOf } from "@gen/verify";
import { pruneDangling } from "../compile/prune";
import { calmPeace, dropUnplaced } from "./calm";
import type { Fix } from "./fixes";
import { keepPromised } from "./tidy";

type Spec = GameSpec;
type Check = ChecklistItem["check"];

/* ------------------------------------------------------------------ the table */

export interface PromiseRule {
  /** An entry of this kind that still fails when the game would ship fails the job instead. */
  core: (c: ChecklistItem) => boolean;
  /** Repairs that address a miss, in the order they are tried (names of the functions below and in tidy.ts). */
  repairs: readonly string[];
  /** Ladder fixes known to break a kept entry: the ladder logs it (`brokenPromises`) and the creator is told. */
  guards: readonly string[];
}

const NOTE_ONLY: PromiseRule = { core: () => false, repairs: [], guards: [] };

/**
 * One row per checklist check kind. Only the "no fighting" promise is core: a game for someone who
 * said "no fighting" (often for a child, or a mystery with "no fighting at all") that ships with a
 * fight contradicts the request, and the peace repair can always remove the fights in code, so the
 * job fails only when the repaired game cannot be proved. Everything else ships with a plain note:
 * failing a game that kept most of what was asked is worse for the creator than telling them what
 * it lacks, and the ladder already fails the job when nothing playable is left.
 */
export const PROMISE_RULES: Record<Check, PromiseRule> = {
  uses_weapon_kind: {
    core: (c) => c.ref === "none",
    repairs: ["peaceFix"],
    guards: ["weaponFix (never arms a peaceful game)", "compile's final-boss stage (removed by peaceFix)"],
  },
  min_regions: { core: () => false, repairs: [], guards: ["spine", "single"] },
  uses_layout: { core: () => false, repairs: [], guards: ["layouts", "spine", "single"] },
  has_ability: { core: () => false, repairs: ["keepPromised (a chest in the start region)"], guards: ["static degrade", "cleanStatic"] },
  has_boss: NOTE_ONLY,
  boss_min_phases: NOTE_ONLY,
  min_enemies: NOTE_ONLY,
  min_npcs: NOTE_ONLY,
  has_objective: NOTE_ONLY,
  min_quests: NOTE_ONLY,
  has_choice: NOTE_ONLY,
  has_shop: NOTE_ONLY,
  has_upgrades: NOTE_ONLY,
  uses_archetype: NOTE_ONLY,
  // Keys and locks (#67): a key to nothing still passes `has_item_kind key`, so what keeps the promise is a
  // key gate. `lockPromised` reads the promise; the regional ladder's core (stages/core.ts) refuses a step
  // that leaves no key gate in a game that made it, and fails the job if nothing that keeps one passes.
  has_item_kind: { core: () => false, repairs: ["deadLocks (a key no lock asks for goes with its chests)"], guards: ["open_here", "open", "spine", "single"] },
  min_dialogue_nodes: NOTE_ONLY,
  has_waves: NOTE_ONLY,
  fact_per_region: NOTE_ONLY,
  makes_item: NOTE_ONLY,
  text_per_item: NOTE_ONLY,
  has_animals: NOTE_ONLY,
  manual: NOTE_ONLY,
};

/** Engine-added goals (compile's engagement floor), not the creator's words: never a note, never core. */
const engineGoal = (c: ChecklistItem) => c.id.startsWith("c_engaging_");

/** Whether the request promised keys and locks: a `has_item_kind key` line, or a line whose text names keys or locks (#67). */
export function lockPromised(spec: Spec): boolean {
  return spec.brief.checklist.some((c) => !engineGoal(c) && ((c.check === "has_item_kind" && c.ref === "key") || /\b(keys?|locks?|locked)\b/i.test(c.text)));
}

const NAMES_PUZZLES = /\bpuzzles?\b|\b(pressure|floor)[- ]plates?\b|\bpush[- ]?blocks?\b|\bpush(es|ing)?\b[^.]*\b(blocks?|plates?)\b/i;
const NO_PUZZLES = /\b(no|not|never|without)\b[^.,;]*\bpuzzles?\b/i;

export function puzzlePromised(spec: Spec): boolean {
  return spec.brief.checklist.some((c) => !engineGoal(c) && NAMES_PUZZLES.test(c.text) && !NO_PUZZLES.test(c.text));
}

/** Entries the spec does not meet, with their checklist item. */
export function unmet(spec: Spec): { item: ChecklistItem; note: string }[] {
  return evaluateChecklist(spec).flatMap((r) => {
    const item = spec.brief.checklist.find((c) => c.id === r.id);
    return !r.pass && item && item.check !== "manual" ? [{ item, note: r.note }] : [];
  });
}

export const UNCHECKED_LINE = "Not checked by the build";

export function uncheckedLines(spec: Spec): string[] {
  const open = new Set(evaluateChecklist(spec).filter((r) => r.unchecked).map((r) => r.id));
  const asked = [...new Set(spec.brief.checklist.filter((c) => open.has(c.id)).map(quoteOf))];
  if (!asked.length) return [];
  const one = asked.length === 1;
  return [`${UNCHECKED_LINE}: ${list(asked)}. Play the game to see whether it keeps ${one ? "this promise" : "these promises"}.`];
}

export const FACTS_LINE = "The game was asked to teach one fact in each place";

export function factsLine(spec: Spec): string[] {
  const none = promisesFacts(spec) ? regionsWithoutFact(spec).map((r) => r.name) : [];
  if (!none.length) return [];
  return [none.length === 1 ? `${FACTS_LINE}. This place has none: ${none[0]}.` : `${FACTS_LINE}. These places have none: ${none.join(", ")}.`];
}

/** Core promises the spec breaks: a game that ships with one of these must fail instead. */
export function coreFailures(spec: Spec): ChecklistItem[] {
  return unmet(spec).map((u) => u.item).filter((c) => !engineGoal(c) && PROMISE_RULES[c.check].core(c));
}

/** Entries `before` met that `after` does not. */
export function brokenPromises(before: Spec, after: Spec): ChecklistItem[] {
  const was = new Map(evaluateChecklist(before).map((r) => [r.id, r.pass]));
  return unmet(after).map((u) => u.item).filter((c) => was.get(c.id));
}

/** The plain message of a job that fails on a core promise. */
export function coreFailureMessage(items: ChecklistItem[]): string {
  if (items.some((c) => c.check === "uses_weapon_kind" && c.ref === "none")) {
    return "You asked for no fighting, and we could not make this game work without a fight. Please try again, or say how the game ends without one.";
  }
  return "We could not make a game that keeps what you asked for. Please try again, or try a slightly different idea.";
}

/* ------------------------------------------------------------- no fighting */

/**
 * Did this game promise no fighting? True when the brief's checklist has the "no fighting" line
 * (`uses_weapon_kind none`), which the first build adds for the sheet's `combat: none` answer
 * (`withSheetPromises`), so the spec alone answers it. The one call other stages use for the question.
 */
export function promisedNoFighting(spec: Spec): boolean {
  return promisesPeace(spec);
}

/**
 * The design sheet's `combat: none` as a brief checklist entry, when the brief did not write one: the build
 * keeps what the checklist says. Only the first build reads the sheet; a revision keeps the stored checklist
 * (its axes are read back from the spec, and a game without an engagement goal is not a promise of peace).
 */
export function withSheetPromises<T extends { brief: { checklist?: unknown[] } }>(sections: T, axes: { combat?: string }): T {
  if (axes.combat !== "none") return sections;
  const list = (sections.brief.checklist ?? []) as { check?: string; ref?: string }[];
  if (list.some((c) => c.check === "uses_weapon_kind" && c.ref === "none")) return sections;
  const { id: _id, ...item } = NO_FIGHTING;
  return { ...sections, brief: { ...sections.brief, checklist: [...list.slice(0, 15), item] } };
}

const clone = (s: Spec): Spec => JSON.parse(JSON.stringify(s));
const finish = (s: Spec): Spec => {
  pruneDangling(s, () => {});
  return parseSpec(s);
};

/** The checklist entry a `combat: none` sheet answer stands for, when the brief did not write one. */
export const NO_FIGHTING: ChecklistItem = { id: "c_no_fighting", text: "No fighting.", check: "uses_weapon_kind", ref: "none", n: 0 };

const placeName = (s: Spec, id: string) => s.regions.find((r) => r.id === id)?.name ?? s.regions.flatMap((r) => r.landmarks).find((l) => l.id === id)?.name ?? id;

/** Where a fight stage's foe is: a spawn's landmark, the boss's region (its last named set piece), an enemy's region. */
function fightPlace(s: Spec, st: QuestStage, lairs: Map<string, string>): string {
  const o = st.objective;
  if (o.type === "clear") return s.regions.some((r) => r.id === o.ref) ? o.ref : "";
  const spawnAt = (st.begin ?? []).find((a) => a.do === "spawn_enemy" && a.ref === o.ref && a.at)?.at;
  if (spawnAt) return spawnAt;
  const lair = lairs.get(o.ref);
  if (lair) {
    const r = s.regions.find((x) => x.id === lair)!;
    const lm = [...r.beats].reverse().find((b) => b.beat === "landmark" && b.ref && r.landmarks.some((l) => l.id === b.ref))?.ref;
    return s.open ? lair : lm || lair;
  }
  return s.regions.find((r) => r.enemies.some((m) => m.enemy === o.ref))?.id ?? "";
}

/** Where a stage takes the player, if it is a trip. */
const destination = (st: QuestStage): string => {
  const o = st.objective;
  if (o.type === "reach") return o.ref;
  if (["drive", "escort", "steal", "race"].includes(o.type)) return o.to;
  return "";
};

/**
 * The peace repair. A game whose brief promises no fighting (the checklist's `uses_weapon_kind none`,
 * or, with `addPromise`, a `combat: none` sheet answer) has its fights taken out instead of the player
 * being armed: weapons the player holds stop hurting, every boss goes (its sure drops stay as chests
 * in its region) and a boss win becomes the main quest's or the finale's, each defeat or clear stage
 * becomes a trip to where the fight was (or goes, when the stage before already ends there), fight
 * beats and fight gates go, fighting companions become medics, and an open world's districts lose
 * their hostile spawns. Enemies a regional game asks the player to dodge stay: they are hazards.
 */
/**
 * Items some quest stage or gate asks for whose only source is an ordinary enemy's drop, with the
 * enemy that drops them. Anything a place, a person, a shop, a quest or a rule also gives is left alone.
 */
export function fightOnlyNeeds(s: Spec): Map<string, string> {
  const items = new Set(s.items.map((i) => i.id));
  const needed = new Set<string>();
  const need = (ref: string | undefined) => { if (ref && items.has(ref)) needed.add(ref); };
  for (const q of s.quests) for (const st of q.stages) (need(st.objective.ref), need(st.objective.to));
  for (const r of s.regions) for (const c of r.connections) need(c.gate?.ref);
  for (const o of s.objects) need(o.gate?.ref);
  // Every other way to get an item: the whole spec as text, without the enemies' and bosses' drop lists.
  const rest = JSON.stringify({ ...s, enemies: s.enemies.map((e) => ({ ...e, drops: [] })), bosses: s.bosses.map((b) => ({ ...b, drops: [] })), quests: s.quests.map((q) => ({ ...q, stages: q.stages.map((st) => ({ ...st, objective: null, text: "" })) })), brief: null, text: null });
  const out = new Map<string, string>();
  for (const e of s.enemies) {
    for (const d of e.drops) {
      if (!needed.has(d.item) || out.has(d.item)) continue;
      // Named anywhere else (a treasure beat, a chest, a give_item, a shop row, a reward): it has another source or a gate; gates alone do not give it.
      const elsewhere = rest.split(`"${d.item}"`).length - 1;
      const asGate = s.regions.reduce((n, r) => n + r.connections.filter((c) => c.gate?.ref === d.item).length, 0) + s.objects.filter((o) => o.gate?.ref === d.item).length;
      const own = 1; // its entry in spec.items
      if (elsewhere - asGate - own <= 0) out.set(d.item, e.id);
    }
  }
  return out;
}

/** What stands where a boss fight stood in a game with no fighting: a challenge that is not a fight. */
function challengeBeats(view: "side" | "top"): { beat: "hazards" | "platforming"; ref: string }[] {
  return view === "side"
    ? [{ beat: "hazards", ref: "" }, { beat: "platforming", ref: "" }, { beat: "hazards", ref: "" }]
    : [{ beat: "hazards", ref: "" }, { beat: "hazards", ref: "" }];
}

const MAX_BEATS = 16;
const SPARE_BEATS = ["rest", "platforming", "hazards", "puzzle"] as const;

function fitBeats(beats: Spec["regions"][number]["beats"]): Spec["regions"][number]["beats"] {
  const out = [...beats];
  while (out.length > MAX_BEATS) {
    const spare = (kind: string) => out.flatMap((b, i) => (b.beat === kind && !b.ref ? [i] : []));
    const kind = SPARE_BEATS.find((k) => spare(k).length > (k === "rest" ? 0 : 1)) ?? SPARE_BEATS.find((k) => spare(k).length);
    if (!kind) break;
    out.splice(spare(kind).at(-1)!, 1);
  }
  return out;
}

export function peaceFix(addPromise: boolean): Fix {
  return {
    name: "peace",
    apply(spec) {
      if (!promisesPeace(spec) && !addPromise) return { spec, changes: [] };
      const s = clone(spec);
      const changes: string[] = [];
      if (!promisesPeace(s)) {
        s.brief.checklist = [...s.brief.checklist.slice(0, 15), NO_FIGHTING];
        changes.push("the sheet's \"no fighting\" added to the brief's checklist");
      }
      // No enemy in a regional game without fighting: every one can hurt the unarmed player (#127, stages/calm.ts).
      // With fights, after D's fightOnlyNeeds below (it picks the chest's region from the enemy lists).
      if (!fightsIn(s).length) {
        calmPeace(s, (m) => changes.push(m));
        dropUnplaced(s, (m) => changes.push(m));
        return changes.length ? { spec: finish(s), changes } : { spec, changes };
      }

      const held = playerWeaponIds(s);
      for (const w of s.weapons) if (held.has(w.id) && !HARMLESS_WEAPONS.has(w.kind)) (changes.push(`weapon ${w.id}: ${w.kind} -> none`), (w.kind = "none"));

      // Bosses: where each stood, what it surely dropped.
      const lairs = new Map<string, string>();
      for (const r of s.regions) if (r.boss) lairs.set(r.boss, r.id);
      for (const b of s.bosses) {
        const lair = s.regions.find((r) => r.id === lairs.get(b.id));
        if (!lair) continue;
        for (const d of b.drops) if (d.chance >= 0.5 && s.items.some((i) => i.id === d.item)) lair.beats.push({ beat: "treasure", ref: d.item });
      }

      // What a quest stage or a gate needs and only a fight gave goes into a chest where that foe
      // stood (the same rule as for the boss): the player can no longer win it by fighting.
      for (const [item, from] of fightOnlyNeeds(s)) {
        const home = s.regions.find((r) => r.enemies.some((x) => x.enemy === from)) ?? s.regions[0]!;
        home.beats.push({ beat: "treasure", ref: item });
        changes.push(`item ${item}: now in a chest in ${home.id}, because only fighting ${from} gave it`);
      }
      calmPeace(s, (m) => changes.push(m));

      // Fight stages become trips to the fight's place.
      for (const q of s.quests) {
        const stages: QuestStage[] = [];
        for (const st of q.stages) {
          const o = st.objective;
          const foe = s.enemies.some((e) => e.id === o.ref) || s.bosses.some((b) => b.id === o.ref);
          if (!(o.type === "defeat" || o.type === "clear" || (o.type === "chase" && foe))) {
            stages.push(st);
            continue;
          }
          const place = fightPlace(s, st, lairs);
          const then = (st.then ?? []).filter((a) => a.do !== "spawn_enemy");
          const prev = stages[stages.length - 1];
          if (prev && (!place || destination(prev) === place)) {
            prev.then = [...(prev.then ?? []), ...then];
            changes.push(`quest ${q.id}: ${o.type} ${o.ref} dropped`);
            continue;
          }
          const to = place || s.regions[s.regions.length - 1]!.id;
          stages.push({ text: `Go to ${placeName(s, to)}`.slice(0, 80), objective: { type: "reach", ref: to, to: "", n: 1 }, then });
          changes.push(`quest ${q.id}: ${o.type} ${o.ref} became a trip to ${to}`);
        }
        q.stages = stages;
      }

      // The win: a boss win becomes the finale's (open worlds) or the main quest's.
      if (s.win.kind === "boss") {
        const lair = lairs.get(s.win.ref) ?? s.regions[s.regions.length - 1]!.id;
        let q = s.open ? s.quests.find((x) => x.mission?.kind === "finale") : s.quests.find((x) => x.main) ?? s.quests[0];
        if (!q) {
          q = { id: "the_journey", title: `Reach ${placeName(s, lair)}`.slice(0, 60), desc: "", main: true, auto: true, stages: [{ text: `Go to ${placeName(s, lair)}`.slice(0, 80), objective: { type: "reach", ref: lair, to: "", n: 1 }, then: [] }], rewards: [], next: "" } as Spec["quests"][number];
          s.quests.unshift(q);
        }
        s.win = { ...s.win, kind: "quest", ref: q.id, n: 0, text: `You finished ${q.title}. You won!`.slice(0, 240) };
        changes.push(`win: the quest ${q.id} instead of a boss`);
      }

      if (s.bosses.length) changes.push(`bosses removed: ${s.bosses.map((b) => b.id).join(", ")}`);
      // A checklist entry about a boss stays, as "a boss fight", and fails honestly: the creator is told the game has none, and why.
      for (const c of s.brief.checklist) if (c.check === "has_boss" || c.check === "boss_min_phases") Object.assign(c, { check: "has_boss", ref: "", n: 0 });
      s.bosses = [];
      for (const r of s.regions) {
        r.boss = "";
        const n = r.beats.length;
        // The boss's place must not become a stroll: where the fight stood, the genre's own
        // challenge stands instead (things to time and dodge; jumps in side view). Regional games only:
        // an open world's finale is a mission, not a room (stream K). A side-view
        // arena is one room built for a fight, so it becomes a run that has room for them.
        const hadBoss = !s.open && r.beats.some((b) => b.beat === "boss");
        r.beats = r.beats.flatMap((b) => (b.beat === "boss" ? (hadBoss ? challengeBeats(s.meta.view) : []) : FIGHT_BEATS.has(b.beat) ? [] : [b]));
        if (hadBoss && r.layout === "side_arena") (r.layout = "side_linear", changes.push(`region ${r.id}: side_arena -> side_linear`));
        if (hadBoss) changes.push(`region ${r.id}: the boss fight is now hazards to get past`);
        if (!r.beats.some((b) => b.beat === "waves")) delete r.waves;
        if (!r.beats.length) r.beats = [{ beat: "intro", ref: "" }];
        r.beats = fitBeats(r.beats);
        const cut = n - (r.beats.length - (hadBoss ? challengeBeats(s.meta.view).length - 1 : 0)) - (hadBoss ? 1 : 0);
        if (cut > 0) changes.push(`region ${r.id}: ${cut} fight beats removed`);
        for (const c of r.connections) if (c.gate?.kind === "clear" || c.gate?.kind === "boss") (delete c.gate, changes.push(`region ${r.id}: the way to ${c.to} no longer waits for a fight`));
        if (s.open && r.enemies.length) (r.enemies = [], changes.push(`district ${r.id}: no hostile spawns`));
      }
      for (const o of s.objects) if (o.gate?.kind === "clear" || o.gate?.kind === "boss") delete o.gate;
      for (const c of s.open?.life?.companions ?? []) if (FIGHTING_ROLES.has(c.role)) (changes.push(`companion ${c.npc}: ${c.role} -> medic`), (c.role = "medic"), (c.weapon = ""));
      if (s.open) {
        for (const q of s.quests) for (const st of q.stages) (st.then = st.then.filter((a) => a.do !== "spawn_enemy")), st.begin && (st.begin = st.begin.filter((a) => a.do !== "spawn_enemy"));
        for (const r of s.rules) r.do = r.do.filter((a) => a.do !== "spawn_enemy");
      }
      dropUnplaced(s, (m) => changes.push(m));
      return { spec: finish(s), changes };
    },
  };
}

/** Abilities the checklist asks for that a static cut took away (a quest that gave them): their item goes in a chest in the start region. */
export function keepAbilities(before: Spec, spec: Spec): { spec: Spec; changes: string[] } {
  if (spec.open) return { spec, changes: [] };
  const s = clone(spec);
  const changes = keepPromised(before, s);
  return changes.length ? { spec: finish(s), changes } : { spec, changes };
}

/* --------------------------------------------------------- what the creator reads */

const NUMBER = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"];
const count = (n: number, word: string) => `${NUMBER[n] ?? String(n)} ${word}${n === 1 ? "" : "s"}`;
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${NUMBER[n] ?? String(n)} times`);
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const quoteOf = (c: ChecklistItem) => `"${c.text.replace(/[.!\s]+$/, "")}"`;

const LAYOUT_WORDS: Record<string, string> = {
  side_vertical: "a climb", side_hub: "a connected maze of rooms", side_arena: "an arena", side_linear: "a run from left to right",
  top_dungeon: "a dungeon", top_overworld: "an open outdoor area", top_arena: "an arena", top_chambers: "a chain of rooms", top_town: "a town",
};

const OBJECTIVE_WORDS: Record<string, string> = {
  deliver: "deliver something", defeat: "defeat someone", collect: "collect something", talk: "talk to someone", reach: "reach a place",
  activate: "use a switch", survive: "survive", choice: "make a choice", defend: "defend something", escort: "lead someone",
};

/** What the game has instead of an unmet entry, in plain words (the second half of the sentence). */
function instead(spec: Spec, c: ChecklistItem, peace: boolean): string {
  const quests = spec.open ? "mission" : "quest";
  switch (c.check) {
    case "min_regions": return `the game has ${count(spec.regions.length, "place")}: ${list(spec.regions.map((r) => r.name))}`;
    case "uses_layout": return `no place in the game is ${LAYOUT_WORDS[c.ref] ?? "laid out that way"}`;
    case "has_ability": return `you cannot get the ${c.ref.replace(/_/g, " ")} in the game`;
    case "has_boss":
    case "boss_min_phases": {
      if (peace && !spec.bosses.length) return "the game has no boss fight, because you asked for no fighting";
      const b = spec.bosses.find((x) => x.id === c.ref) ?? spec.bosses[spec.bosses.length - 1];
      if (!b) return "the game has no boss fight";
      return c.check === "has_boss" ? `the boss is ${b.name}` : `${b.name} fights in ${count(b.phases.length, "phase")}`;
    }
    case "uses_weapon_kind": {
      if (c.ref === "none") return `the game still has fighting: ${list(fightsIn(spec).slice(0, 3).map((f) => f.words))}`;
      return "you do not get that kind of weapon in the game";
    }
    case "min_enemies": return `the game has ${count(spec.enemies.length, "kind")} of enemy`;
    case "min_npcs": return `the game has ${count(spec.npcs.length, "person")} to meet`.replace("persons", "people");
    case "min_quests": return `the game has ${count(spec.quests.length, quests)}`;
    case "has_objective": {
      const n = objectiveCount(spec, c.ref);
      return n ? `the game's ${quests}s ask you to ${OBJECTIVE_WORDS[c.ref] ?? "do that"} ${times(n)}, not ${c.n}` : `no ${quests} asks you to ${OBJECTIVE_WORDS[c.ref] ?? "do that"}`;
    }
    case "has_choice": return evaluateItem(spec, { ...c, n: 0 }).pass ? "fewer conversations in the game offer a choice" : "no conversation in the game offers a choice";
    case "has_shop": {
      const n = spec.npcs.filter((x) => x.shop.length > 0).length;
      return n ? `the game has ${count(n, "shop")}` : "the game has no shop";
    }
    case "has_upgrades": return evaluateItem(spec, { ...c, n: 0 }).pass ? "the game has fewer upgrades" : "the game has no upgrades";
    case "uses_archetype": return "the game has no enemy of that kind";
    case "has_item_kind": {
      const n = itemKindCount(spec, c.ref);
      return n ? `the game has ${count(n, "item")} of that kind` : "the game has no item of that kind";
    }
    case "min_dialogue_nodes": return "the game has fewer lines to talk through";
    case "has_waves": {
      const { waves } = wavesOf(spec);
      return waves ? `the game has ${count(waves, "wave")} of enemies` : "the game has no waves of enemies";
    }
    case "fact_per_region":
    case "makes_item":
    case "text_per_item":
    case "has_animals":
    case "manual": return "";
  }
}

/** Why, when the build took it away: the playtest could not finish the game with it. */
const WHY_CUT = "because the playtest could not finish the game with it";

/** "You asked for no fighting; the game has none: the boss Rumble and one fight in a mission were taken out, the Shepherd's Crook no longer hurts, and ..." */
function peaceNote(authored: Spec, spec: Spec, fights: ReturnType<typeof fightsIn>): string {
  const parts: string[] = [];
  const bosses = [...new Set(fights.filter((f) => f.kind === "boss" || f.kind === "win").map((f) => f.id))].map((id) => authored.bosses.find((b) => b.id === id)?.name ?? id);
  const others = fights.filter((f) => f.kind === "stage" || f.kind === "beat" || f.kind === "gate").length;
  const quests = spec.open ? "mission" : "quest";
  const out = [...bosses.map((b) => `the boss ${b}`), ...(others ? [`${count(others, "fight")} in ${others === 1 ? `a ${quests} or place` : `${quests}s and places`}`] : [])];
  if (out.length) parts.push(`${list(out)} ${out.length > 1 || others > 1 ? "were" : "was"} taken out`);
  const weapons = fights.filter((f) => f.kind === "weapon").map((f) => authored.weapons.find((w) => w.id === f.id)?.name ?? "");
  const named = weapons.filter((n) => n && !/^(no attack|none|strike|spark)$/i.test(n.trim()));
  if (weapons.length) parts.push(named.length ? `the ${list(named)} no longer ${named.length > 1 ? "hurt" : "hurts"}` : "your attack no longer hurts");
  const allies = fights.filter((f) => f.kind === "companion").map((f) => authored.npcs.find((n) => n.id === f.id)?.name ?? f.id);
  if (allies.length) parts.push(`${list(allies)} no longer ${allies.length > 1 ? "fight" : "fights"} beside you`);
  const won = authored.win.kind === "boss" && spec.win.kind === "quest" ? spec.quests.find((q) => q.id === spec.win.ref) : undefined;
  if (won) parts.push(`the game ends when you finish "${won.title}"`);
  return `You asked for no fighting; the game has none: ${list(parts)}.`;
}

const stepText = (t: string) => t.replace(/[.!\s]+$/, "");

/**
 * The written game's steps of one kind (say "deliver") that the shipped game still has in another kind, at the
 * same thing or place: a delivery to the Lantern Altar that became "use the Lantern Altar". A step the ladder
 * removed is not one of these. At most three, in the story's order.
 */
function convertedSteps(authored: Spec, spec: Spec, kind: string): { was: string; is: string }[] {
  const out: { was: string; is: string }[] = [];
  for (const q of authored.quests) {
    const after = spec.quests.find((x) => x.id === q.id);
    if (!after) continue;
    for (const st of q.stages) {
      if (st.objective.type !== kind) continue;
      const about = [st.objective.to, st.objective.ref].filter(Boolean);
      const same = after.stages.find((a) => a.objective.type !== kind && a.text && about.includes(a.objective.ref) && !q.stages.some((b) => b !== st && b.objective.type === a.objective.type && b.objective.ref === a.objective.ref));
      if (same && st.text) out.push({ was: stepText(st.text), is: stepText(same.text) });
    }
  }
  return out.slice(0, 3);
}

/**
 * One plain sentence per promise of the request the game does not keep, first: "You asked for X; the
 * game has Y, because Z." The peace repair is told too (what was taken out, and how the game now
 * ends). Engine goals and manual entries are not the creator's words and get no line.
 */
export function promiseNotes(authored: Spec, spec: Spec): string[] {
  const out: string[] = [];
  const peace = promisesPeace(spec);
  const was = new Map(evaluateChecklist(authored).map((r) => [r.id, r.pass]));
  const before = fightsIn(authored);
  if (peace && before.length && !fightsIn(spec).length) out.push(peaceNote(authored, spec, before));
  for (const { item } of unmet(spec)) {
    if (engineGoal(item)) continue;
    const kept = was.get(item.id);
    const what = item.check === "uses_weapon_kind" && item.ref === "none" ? "no fighting" : quoteOf(item);
    // A step that changed kind is still in the game: say what it is now, never that nothing asks for it
    // (issue #48, round C: "no quest asks you to deliver something" while the game still had the player
    // collect the three lanterns and use the altar they were to be brought to).
    const now = item.check === "has_objective" && kept ? convertedSteps(authored, spec, item.ref) : [];
    if (now.length) {
      const one = now.length === 1;
      out.push(`You asked for ${what}; the game keeps ${one ? "that step" : "those steps"} in another form: ${list(now.map((c) => `"${c.was}" is now "${c.is}"`))}, because the playtest could not finish the game the first way.`);
      continue;
    }
    const rest = instead(spec, item, peace);
    if (!rest) continue;
    const why = kept && !(peace && (item.check === "has_boss" || item.check === "boss_min_phases")) ? `, ${WHY_CUT}` : "";
    out.push(`You asked for ${what}; ${rest}${why}.`);
  }
  return out;
}

/**
 * The game as written, minus what the no-fighting promise takes out. What the ladder may not
 * lose (stages/core.ts) and what the creator is told was "cut to make the game playable"
 * (stages/changes.ts) are measured from here, so a fight that peace removed is never counted
 * as part of the request's core or blamed on playability. A game that promised nothing: itself.
 */
export function peaceBase(authored: Spec): Spec {
  return promisedNoFighting(authored) ? peaceFix(false).apply(authored).spec : authored;
}

export function artSpec<T extends { checklist?: unknown[] }>(preview: Spec, brief: T, axes: { combat?: string }, rebuild: (brief: T) => Spec): Spec {
  const promised = withSheetPromises({ brief }, axes).brief;
  const peace = ((promised.checklist ?? []) as { check?: string; ref?: string }[]).some((c) => c.check === "uses_weapon_kind" && c.ref === "none");
  return peace ? peaceBase(rebuild(promised)) : peaceBase(preview);
}

/** The peace repair rebuilt the main quest: the opening and the ending are rewritten from the final game. */
export function restructured(authored: Spec, spec: Spec): boolean {
  return authored.win.kind === "boss" && spec.win.kind !== "boss" && promisesPeace(spec);
}
