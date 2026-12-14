/**
 * The measurements that need engine code run again on what a game record holds (no model calls):
 * static verification of the game as written, the built world, and the art slots the game needs.
 * Kept apart from `collect` so that stays a pure function of plain data.
 */
import type { GameSpec, PipelineHost } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { decompile } from "@gen/pipeline/compile/decompile";
import { build } from "@gen/pipeline/stages/repair";
import { runVerify } from "@gen/pipeline/adapters/verify";
import { allNeeds } from "@gen/pipeline/assets/offline";
import type { Sections } from "@gen/pipeline/stages/context";
import type { GameRaw } from "./raw";

export interface Measured {
  /**
   * Static verification of the game as written: the stored sections compiled again and checked with
   * playtests off. `basis` says what the sections are: "authored" when no model repair round ran (the
   * exact game the ladder started from), "after model repair" when one did (the pipeline keeps only
   * the repaired sections, so this undercounts what the models first wrote).
   */
  before?: { errors: number; warns: number; codes: string[]; basis: "authored" | "after model repair" };
  /** The game as written, compiled: regions and story missions (finale included) before the ladder cut anything. */
  authored?: { regions: number; storyMissions: number };
  /** The shipped spec's built world (buildWorld on its own seed). */
  world?: { tiles: number; decor: number; decorSlots: number };
  /** Slot keys the shipped spec needs art for (the pipeline's own allNeeds). */
  slotsNeeded?: string[];
}

const story = (s: GameSpec) => s.quests.filter((q) => q.mission?.kind === "story" || q.mission?.kind === "finale").length;

/** The design axes to compile stored sections with: the shipped spec's, with the intake's genre and combat where it has them. */
function axesFor(raw: GameRaw, spec: GameSpec) {
  const axes = { ...decompile(spec).axes } as Record<string, unknown>;
  for (const k of ["genre", "combat"] as const) if (typeof raw.axes?.[k] === "string") axes[k] = raw.axes[k];
  if (spec.meta.mature) axes.mature = true;
  return axes as unknown as ReturnType<typeof decompile>["axes"];
}

export async function staticBefore(raw: GameRaw, env: Record<string, string | undefined>): Promise<Pick<Measured, "before" | "authored">> {
  if (!raw.spec || !raw.sections) return {};
  try {
    const sections = raw.sections as Sections;
    const built = build({ seed: raw.seed, axes: axesFor(raw, raw.spec), host: { env } as PipelineHost }, sections);
    const v = await runVerify(built.spec, { staticOnly: true });
    const open = v.report.issues.filter((i) => !i.fixed && i.severity !== "info");
    return {
      before: {
        errors: open.filter((i) => i.severity === "error").length,
        warns: open.filter((i) => i.severity === "warn").length,
        codes: open.map((i) => i.code),
        basis: (raw.repair?.rounds ?? 0) > 0 ? "after model repair" : "authored",
      },
      authored: { regions: built.spec.regions.length, storyMissions: story(built.spec) },
    };
  } catch {
    return {};
  }
}

export function worldOf(spec: GameSpec): Measured["world"] {
  try {
    const w = buildWorld(spec);
    let tiles = 0;
    let decor = 0;
    const keys = new Set<string>();
    for (const a of Object.values(w.areas)) {
      tiles += a.w * a.h;
      decor += a.decor.length;
      for (const d of a.decor) keys.add(d.key);
    }
    return { tiles, decor, decorSlots: keys.size };
  } catch {
    return undefined;
  }
}

export function slotsNeeded(spec: GameSpec): string[] | undefined {
  try {
    return [...new Set(allNeeds(spec).needs.map((n) => n.key))];
  } catch {
    return undefined;
  }
}

/** Everything `collect` needs beyond the record. World and slots only for a game that shipped. */
export async function measure(raw: GameRaw, env: Record<string, string | undefined>): Promise<Measured> {
  const m: Measured = await staticBefore(raw, env);
  if (raw.ok && raw.spec) {
    const w = worldOf(raw.spec);
    if (w) m.world = w;
    const s = slotsNeeded(raw.spec);
    if (s) m.slotsNeeded = s;
  }
  return m;
}
