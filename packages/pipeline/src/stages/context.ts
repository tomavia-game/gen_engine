import type {
  EngineCrash, FeelSpec, GameFingerprint, GameSpec, HudSpec, Lesson, MatureTheme, OpenFamily, PipelineHost, ReferenceCheckSummary, ReferencePack, Reveal, StageId, StageStatus, TextStyle,
} from "@gen/spec";
import type { Axes } from "../authoring/axes";
import type { OpenSections } from "../authoring/open";
import type { StoryOut } from "../authoring/story";
import type { BriefOut, EncountersOut, NarrativeOut, SkeletonOut, TablesOut } from "../authoring/schemas";
import type { CostMeter } from "../providers/cost";
import type { Models } from "../providers/types";
import type { Clock, Deadline } from "../util/clock";
import type { ReadyVocab } from "@gen/verify";
import type { IdeaSection } from "../compile/idea/index";
import type { OpenPlan } from "@gen/design";
import type { Concept } from "../idea/concept";

export interface Sections {
  brief: BriefOut;
  skeleton: SkeletonOut;
  narrative: NarrativeOut | null;
  encounters: EncountersOut | null;
  tables: TablesOut | null;
  textFixes?: Record<string, string>;
  keep?: { path: string; stored?: unknown; rebuilt?: unknown; at?: number }[];
  guard?: boolean;
  revision?: boolean | { weapons: string[] };
  open?: OpenSections;
  sim?: number;
  runs?: number;
  feel?: FeelSpec | null;
  hud?: HudSpec | null;
  text?: TextStyle | null;
  idea?: IdeaSection;
}

export interface Run {
  host: PipelineHost;
  models: Models;
  meter: CostMeter;
  clock: Clock;
  deadline: Deadline;
  prompt: string;
  gameId: string;
  seed: number;
  axes: Axes;
  concept?: Concept;
  world?: OpenPlan;
  drawn?: boolean;
  ready?: ReadyVocab;
  recent?: GameFingerprint[];
  preferences: string[];
  textMode?: "fix" | "measure";
  open?: OpenFamily;
  creatorNotes?: string;
  lessons?: Lesson[];
  story?: StoryOut | null;
  premise?: string;
  references?: ReferencePack | null;
  referenceCheck?: ReferenceCheckSummary;
  takenNames?: string[];
  themes?: MatureTheme[];
  log: (line: string) => void;
  timings: Record<string, number>;
  notes: string[];
  progress(stage: StageId, status: StageStatus["status"], pct: number, extra?: { note?: string; reveal?: Partial<Reveal> }): Promise<void>;
  stageStatus?: Map<StageId, StageStatus["status"]>;
  crashes?: EngineCrash[];
}

export async function timed<T>(run: Run, label: string, fn: () => Promise<T>): Promise<T> {
  const t0 = run.clock.now();
  try {
    return await fn();
  } finally {
    run.timings[label] = (run.timings[label] ?? 0) + (run.clock.now() - t0);
  }
}

export function digest(spec: GameSpec): string {
  const d = {
    view: spec.meta.view,
    player: { name: spec.player.name, abilities: spec.player.abilities, weapons: [spec.player.primary, spec.player.secondary, spec.player.special].filter(Boolean) },
    regions: spec.regions.map((r) => ({
      id: r.id, name: r.name, biome: r.biome, layout: r.layout, difficulty: r.difficulty, lighting: r.lighting,
      beats: r.beats.map((b) => (b.ref ? `${b.beat}:${b.ref}` : b.beat)).join(", "),
      boss: r.boss || undefined, landmarks: r.landmarks.map((l) => l.id),
      connections: r.connections.map((c) => (c.gate ? `${c.to} (needs ${c.gate.kind} ${c.gate.ref})` : c.to)),
    })),
    npcs: spec.npcs.map((n) => ({ id: n.id, name: n.name, role: n.role, region: n.region, personality: n.bible.personality, voice: n.bible.voice, wants: n.bible.wants, shop: n.shop.map((s) => s.item) })),
    items: spec.items.map((i) => ({ id: i.id, name: i.name, kind: i.kind, ref: i.ref || undefined })),
    weapons: spec.weapons.map((w) => ({ id: w.id, name: w.name, kind: w.kind })),
    enemies: spec.enemies.map((e) => ({ id: e.id, name: e.name, archetype: e.archetype, toughness: e.toughness, flying: e.flying || undefined })),
    bosses: spec.bosses.map((b) => ({ id: b.id, name: b.name, title: b.title, toughness: b.toughness, movement: b.movement, look: b.look.tags })),
    objects: spec.objects.map((o) => ({ id: o.id, type: o.type, region: o.region, flag: o.flag || undefined, item: o.item || undefined })),
    quests: spec.quests.map((q) => ({ id: q.id, title: q.title, main: q.main, auto: q.auto, stages: q.stages.map((s) => `${s.objective.type} ${s.objective.ref}${s.objective.to ? ` to ${s.objective.to}` : ""}`) })),
    rules: spec.rules.map((r) => `${r.id}: on ${r.on} ${r.ref} -> ${r.do.map((a) => `${a.do} ${a.ref}`.trim()).join(", ")}`),
    upgrades: spec.upgrades.map((u) => u.id),
    win: spec.win,
    ...(spec.signature ? { signature: { name: spec.signature.name, power: spec.signature.power, substance: spec.signature.substance, use: spec.signature.use, price: spec.signature.price, twists: spec.signature.twists, finale: spec.signature.finale } } : {}),
    ...(spec.shape && spec.shape.kind !== "journey" ? { shape: spec.shape } : {}),
    ...(spec.scars ? { lastingChanges: spec.scars } : {}),
    ...(spec.endings ? { endings: spec.endings.map((e) => ({ id: e.id, title: e.title, if: e.if })) } : {}),
    ...(spec.npcs.some((n) => n.memory) ? { remember: spec.npcs.filter((n) => n.memory).map((n) => ({ npc: n.id, minds: n.memory!.minds, leaves: n.memory!.leaves })) } : {}),
    ...(spec.open
      ? {
          open: { family: spec.open.family, home: spec.open.home, startVehicle: spec.open.startVehicle || undefined, law: spec.open.wanted.faction || undefined, layout: spec.open.layout === "islands" ? "islands" : undefined },
          vehicles: (spec.vehicles ?? []).map((v) => ({ id: v.id, name: v.name, kind: v.kind })),
          factions: (spec.factions ?? []).map((f) => ({ id: f.id, name: f.name, kind: f.kind, turf: f.turf })),
          blocks: (spec.blocks ?? []).map((b) => ({ id: b.id, name: b.name, kind: b.kind, drops: b.drops.map((x) => x.item) })),
          recipes: (spec.recipes ?? []).map((r) => `${r.id}: ${r.inputs.map((x) => `${x.n} ${x.item}`).join(" + ")} -> ${r.item}${r.station ? ` at ${r.station}` : ""}`),
          missions: spec.quests.filter((q) => q.mission).map((q) => ({ id: q.id, kind: q.mission!.kind, giver: q.mission!.giver || q.mission!.at, requires: q.mission!.requires.map((g) => g.ref) })),
          places: spec.regions.flatMap((r) => r.landmarks.filter((l) => l.poi).map((l) => `${l.id} (${l.poi}, ${r.id})`)),
        }
      : {}),
  };
  return JSON.stringify(d);
}
