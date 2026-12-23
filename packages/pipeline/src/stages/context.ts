import type { EngineCrash, GameSpec, Lesson, MatureTheme, OpenFamily, PipelineHost, ReferenceCheckSummary, ReferencePack, Reveal, StageId, StageStatus } from "@gen/spec";
import type { Axes } from "../authoring/axes";
import type { OpenSections } from "../authoring/open";
import type { StoryOut } from "../authoring/story";
import type { BriefOut, EncountersOut, NarrativeOut, SkeletonOut, TablesOut } from "../authoring/schemas";
import type { CostMeter } from "../providers/cost";
import type { Models } from "../providers/types";
import type { Clock, Deadline } from "../util/clock";

/** The authoring sections of one game, as the models wrote them (then canonicalised). */
export interface Sections {
  brief: BriefOut;
  skeleton: SkeletonOut;
  narrative: NarrativeOut | null;
  encounters: EncountersOut | null;
  tables: TablesOut | null;
  /** Rewrites of player-facing strings by stable key (text/keys.ts), applied after compile. */
  textFixes?: Record<string, string>;
  /**
   * Revisions only (revise/keep.ts): values of the stored game that a rebuild from these sections cannot give
   * back (the repair ladder's earlier softenings, for one), put back by build wherever it still gives the value
   * the unedited rebuild gave. Absent for a new game.
   */
  keep?: { path: string; stored?: unknown; rebuilt?: unknown; at?: number }[];
  /**
   * Revisions only (revise/guard.ts): the request asked to lose the game when a guarded thing falls, so every build
   * gives the main quest a defend stage on a pylon and the rule that loses on its fall (compile/guard.ts), and the
   * bots prove the game with them. Absent for a new game.
   */
  guard?: boolean;
  /**
   * Set while a revision of a published game is proved (revise/run.ts). A design goal the brief's checklist misses
   * is then no reason for a model repair round: the creator asked for one change, and a model given the whole game
   * to mend a goal nobody mentioned changed a quest step on Shellbound (GitHub #264). With the published game's
   * weapon ids, every build also leaves out a weapon the edit added that nothing in the game uses (GitHub #289).
   */
  revision?: boolean | { weapons: string[] };
  /** Open-world sections (docs/OPENWORLD.md); absent for every other game. */
  open?: OpenSections;
  /**
   * Revisions only (revise/run.ts sectionsOf): the stored game's simulation version (1 when it has no meta.sim),
   * which every build of the run keeps (compile/sim.ts). Absent for a new game, built with SIM_VERSION.
   */
  sim?: number;
  /** Revisions only: the stored game's run worlds (0 for none), which every build keeps (#220). Absent for a new game. */
  runs?: number;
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
  preferences: string[];
  /**
   * "fix" (default): plain-text checks, comprehension check, one text repair and
   * template rewrites. "measure": run the checks and the comprehension check and
   * record them, but change no text (for before-and-after measurement).
   */
  textMode?: "fix" | "measure";
  /** The open-world family when this game is an open world (docs/OPENWORLD.md); unset for every other game. */
  open?: OpenFamily;
  /** The creator's free-text note (PipelineInput.notes): binding wishes for the brief and the story bible. */
  creatorNotes?: string;
  /**
   * Lessons from real play for this run, read once from PipelineHost.playData and already
   * checked (lessons.ts loadRunLessons). Absent when there are none: the requests are then
   * byte-identical to a run without play data.
   */
  lessons?: Lesson[];
  /** The story bible of an open world (stages/story.ts), once written; later stages write from it. */
  story?: StoryOut | null;
  /**
   * What published games close to this one offer (docs/feedback/streams/f-gallery.md): proven art for
   * the asset stage and proven set-ups for the writing stages. Null or absent when nothing is close
   * enough; then no prompt byte, asset pick or output field changes.
   */
  references?: ReferencePack | null;
  /** What the reference check did (unset for a host that keeps no library): goes to the notes and the build record. */
  referenceCheck?: ReferenceCheckSummary;
  /**
   * Names published games close to this one already took (reference/names.ts, ruling 21), loaded
   * by prepareRun before the brief. Empty or absent: no stage request changes by a byte.
   */
  takenNames?: string[];
  /** Mature themes the creator (18 or older) confirmed; absent otherwise. The text pass keeps confirmed strong language (#95). */
  themes?: MatureTheme[];
  log: (line: string) => void;
  /** Wall-clock ms per stage, for the dev script and reports. */
  timings: Record<string, number>;
  /** Notes worth surfacing in the report (skips, degradations). */
  notes: string[];
  progress(stage: StageId, status: StageStatus["status"], pct: number, extra?: { note?: string; reveal?: Partial<Reveal> }): Promise<void>;
  /** The last status this run reported for each stage (set by progress), so a phase can close what it left running. */
  stageStatus?: Map<StageId, StageStatus["status"]>;
  crashes?: EngineCrash[];
}

/** Time a stage into run.timings. */
export async function timed<T>(run: Run, label: string, fn: () => Promise<T>): Promise<T> {
  const t0 = run.clock.now();
  try {
    return await fn();
  } finally {
    run.timings[label] = (run.timings[label] ?? 0) + (run.clock.now() - t0);
  }
}

/**
 * Compact listing of a compiled spec's ids and essentials, given to the fill
 * stages so they reference only ids that exist.
 */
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
    // Open worlds: the tables later stages may reference, and each mission's giver and order.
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
