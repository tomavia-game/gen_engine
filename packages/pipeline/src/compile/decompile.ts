import type { FeelSpec, GameSpec, Gate, HudSpec, TextStyle } from "@gen/spec";
import { factLines, isFactRule, isReadRule, promisesFacts, promisesReading } from "@gen/verify";
import { readingTexts } from "./reading";
import { defaultAxes, type Axes } from "../authoring/axes";
import type { OpenSections } from "../authoring/open";
import type { BarkOut, BriefOut, EncountersOut, NarrativeOut, SkeletonOut, TablesOut } from "../authoring/schemas";
import { ideaOf, type IdeaSection } from "./idea/index";
import { priceTier } from "./open/closure";
import { decompileOpen } from "./open/decompile";

const OPEN_GENRE = { city: "city_sandbox", survival: "survival_sandbox", both: "city_sandbox", core: "open_adventure" } as const;

const g = (x?: Gate) => (x ? { kind: x.kind, ref: x.ref, n: x.n } : { kind: "none", ref: "", n: 0 });

export function decompile(spec: GameSpec): {
  axes: Axes; brief: BriefOut; skeleton: SkeletonOut; narrative: NarrativeOut; encounters: EncountersOut; tables: TablesOut;
  open?: OpenSections;
  sim: number;
  runs: number;
  feel: FeelSpec | null;
  hud: HudSpec | null;
  text: TextStyle | null;
  idea?: IdeaSection;
} {
  const open = decompileOpen(spec);
  const axes: Axes = {
    ...defaultAxes(spec.meta.view, { ...writtenAxes(spec, open?.family), difficulty: spec.meta.difficulty }),
    ...(open?.family === "both" ? { secondaryGenre: "survival_sandbox" as const } : {}),
    tone: spec.meta.tone,
    ...(spec.lose.death === "permadeath" ? { permadeath: true } : {}),
    ...(open && spec.meta.camera ? { camera: spec.meta.camera } : {}),
  };
  const brief: BriefOut = {
    title: spec.meta.title, tagline: spec.meta.tagline, tone: spec.meta.tone, minutes: spec.meta.minutes, difficulty: spec.meta.difficulty,
    story: spec.meta.synopsis, fantasy: spec.brief.fantasy, loop: spec.brief.loop, twist: spec.brief.twist, twistMechanics: "",
    player: { name: spec.player.name, concept: "", lookTags: spec.player.look.tags, startAbilities: spec.player.abilities, laterAbilities: [] },
    weapons: spec.weapons.map((w) => ({ name: w.name, kind: w.kind, role: w.id === spec.player.primary ? "primary" : "secondary" })),
    items: spec.items.map((i) => ({ name: i.name, kind: i.kind, purpose: i.desc })),
    cast: spec.npcs.map((n) => ({ name: n.name, role: n.role, concept: n.bible.personality, region: n.region })),
    regions: spec.regions.map((r) => ({ name: r.name, biome: r.biome, layout: r.layout, difficulty: r.difficulty, purpose: "", gateIn: "", landmarks: r.landmarks.map((l) => l.name) })),
    enemies: spec.enemies.map((e) => ({ name: e.name, archetype: e.archetype, concept: e.look.tags, region: "" })),
    bosses: spec.bosses.map((b) => ({ name: b.name, title: b.title, concept: b.look.tags, phases: [], region: spec.regions.find((r) => r.boss === b.id)?.id ?? "" })),
    progression: "", beats: [], choice: "",
    checklist: spec.brief.checklist.filter((c) => !c.id.startsWith("c_engaging_")).map((c) => ({ text: c.text, check: c.check, ref: c.ref, n: c.n })),
    designNotes: [], titleCard: spec.meta.synopsis,
  };
  const skeleton: SkeletonOut = {
    player: {
      name: spec.player.name, lookTags: spec.player.look.tags, hp: spec.player.hp, speed: spec.player.speed, jump: spec.player.jump,
      aim: spec.player.aim, abilities: spec.player.abilities, primary: spec.player.primary, secondary: spec.player.secondary,
      special: spec.player.special, startItems: spec.player.items,
    },
    weapons: spec.weapons.map((w) => ({ ...w, lookTags: w.look?.tags ?? "", look: undefined } as unknown as SkeletonOut["weapons"][number])),
    enemies: spec.enemies.map((e) => ({ id: e.id, name: e.name, archetype: e.archetype, lookTags: e.look.tags, toughness: e.toughness, speed: e.speed, power: e.power, aggression: e.aggression, element: e.element, flying: e.flying, minion: e.minion, drops: e.drops })),
    bosses: spec.bosses.map((b) => ({ id: b.id, name: b.name, title: b.title, lookTags: b.look.tags, toughness: b.toughness, movement: b.movement, flying: b.flying, scale: b.look.scale ?? 1.2 })),
    npcs: spec.npcs.map((n) => ({
      id: n.id, name: n.name, role: n.role, lookTags: n.look.tags, personality: n.bible.personality, voice: n.bible.voice, wants: n.bible.wants, region: n.region, at: n.at,
      shop: open ? n.shop.map((x) => ({ item: x.item, price: priceTier(x.price) })) : n.shop,
    })),
    items: spec.items.map((i) => ({ id: i.id, name: i.name, kind: i.kind, lookTags: i.look.tags, ref: i.ref, n: i.n })),
    upgrades: spec.upgrades.map((u) => ({ ...u })),
    objects: spec.objects.map((o) => ({ id: o.id, type: o.type, name: o.name, lookTags: o.look?.tags ?? "", region: o.region, at: o.at, gate: g(o.gate), item: o.item, flag: o.flag, text: o.text, hidden: o.hidden })),
    regions: spec.regions.map((r) => ({
      id: r.id, name: r.name, biome: r.biome, layout: r.layout, size: r.size, difficulty: r.difficulty, lighting: r.lighting, weather: r.weather,
      beats: r.beats, boss: r.boss, landmarks: r.landmarks, connections: r.connections.map((c) => ({ to: c.to, gate: g(c.gate) })), intro: r.intro,
    })),
    start: spec.start,
    quests: spec.quests.filter((q) => !q.mission).map((q) => ({ ...q })),
    rules: spec.rules.filter((r) => !isFactRule(spec, r) && !isReadRule(spec, r)).map((r) => ({ ...r })),
    ...(promisesFacts(spec) ? { facts: [...factLines(spec)].map(([region, fact]) => ({ region, fact })) } : {}),
    ...(promisesReading(spec) && !open ? { readings: readingTexts(spec) } : {}),
    progression: spec.progression,
    win: { kind: spec.win.kind, ref: spec.win.ref, n: spec.win.n },
    lose: { death: spec.lose.death, timeLimit: spec.lose.timeLimit },
  };
  const narrative: NarrativeOut = {
    dialogues: spec.dialogues.filter((d) => !spec.rules.some((r) => r.id === d.id && isReadRule(spec, r))).map((d) => ({ id: d.id, npc: spec.npcs.find((n) => n.dialogue === d.id)?.id ?? "", starts: d.starts, nodes: d.nodes })),
    ...(spec.npcs.some((n) => n.barks?.length) ? { barks: spec.npcs.flatMap((n) => (n.barks ?? []).map((b) => barkOut(n.id, b))) } : {}),
  };
  const encounters: EncountersOut = {
    bosses: spec.bosses.map((b) => ({ boss: b.id, intro: b.intro, defeat: b.defeat, drops: b.drops, phases: b.phases })),
    regions: spec.regions.map((r) => ({
      region: r.id,
      enemies: open ? r.enemies.map((m) => ({ enemy: m.enemy, weight: m.weight, when: m.when ?? "any" })) : r.enemies,
      waveCount: r.waves?.count ?? 0, waveSeconds: r.waves?.seconds ?? 0,
    })),
    behaviors: spec.behaviors.map((b) => ({
      id: b.id,
      enemy: spec.enemies.find((e) => e.behavior === b.id)?.id ?? "",
      states: b.states.map((s) => ({
        id: s.id, enter: s.enter.map((x) => ({ ...x })), tick: s.tick.map((x) => ({ ...x })), every: s.every,
        transitions: s.transitions.map((t) => ({ to: t.to, when: t.when, n: t.n, ref: t.ref })),
      })),
    })),
  };
  const tables: TablesOut = {
    goal: spec.text.goal, tagline: spec.meta.tagline, synopsis: spec.meta.synopsis, intro: spec.text.intro,
    items: spec.items.map((i) => ({ id: i.id, desc: i.desc })), winText: spec.win.text, loseText: spec.lose.text,
    look: { treatment: spec.look.treatment, uiTheme: spec.look.uiTheme, sfxKit: spec.look.sfxKit, health: spec.look.health, music: spec.look.music },
    regions: spec.regions.map((r) => ({ region: r.id, palette: r.palette })),
  };
  const idea = ideaOf(spec);
  return {
    axes, brief, skeleton, narrative, encounters, tables, ...(open ? { open } : {}), ...(idea ? { idea } : {}),
    sim: spec.meta.sim ?? 1, runs: spec.meta.runs ?? 0, feel: spec.feel ?? null, hud: spec.meta.hud ?? null, text: spec.meta.text ?? null,
  };
}

function writtenAxes(spec: GameSpec, family?: keyof typeof OPEN_GENRE): { genre: string; combat: string; structure?: string } {
  if (family) return { genre: OPEN_GENRE[family], combat: "mixed", structure: "open_world" };
  const side = spec.meta.view === "side";
  const checks = new Set(spec.brief.checklist.map((c) => c.check));
  const combat = hasAttack(spec) && checks.has("min_enemies") ? "mixed" : "none";
  const bossless = combat !== "none" && !checks.has("has_boss") && !checks.has("boss_min_phases");
  const genre = bossless ? (side ? "precision_platformer" : "cozy_exploration") : side ? "action_platformer" : "top_down_adventure";
  return { genre, combat, ...(side && spec.regions.some((r) => r.layout === "side_hub") ? { structure: "connected" } : {}) };
}

function hasAttack(spec: GameSpec): boolean {
  const primary = spec.weapons.find((w) => w.id === spec.player.primary);
  return primary ? primary.kind !== "none" : spec.weapons.some((w) => w.kind !== "none");
}

function barkOut(npc: string, b: NonNullable<GameSpec["npcs"][number]["barks"]>[number]): BarkOut {
  const c = b.if[0];
  if (!c) return { npc, text: b.text, when: "always", ref: "" };
  if (c.test === "flag") return { npc, text: b.text, when: c.op === "not" ? "not_flag" : "flag", ref: c.ref };
  if (c.test === "act") return { npc, text: b.text, when: "act", ref: String(c.op === "gt" ? c.n + 1 : c.n) };
  if (c.test === "night") return { npc, text: b.text, when: c.op === "not" ? "day" : "night", ref: "" };
  return { npc, text: b.text, when: c.op === "active" ? "quest_active" : c.op === "inactive" ? "quest_waiting" : "quest_done", ref: c.ref };
}
