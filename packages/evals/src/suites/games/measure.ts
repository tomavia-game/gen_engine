import type { GameSpec, PipelineHost } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { decompile } from "@gen/pipeline/compile/decompile";
import { build } from "@gen/pipeline/stages/repair";
import { runVerify } from "@gen/pipeline/adapters/verify";
import { allNeeds } from "@gen/pipeline/assets/offline";
import type { Sections } from "@gen/pipeline/stages/context";
import type { GameRaw } from "./raw";

export interface Measured {
  before?: { errors: number; warns: number; codes: string[]; basis: "authored" | "after model repair" };
  authored?: { regions: number; storyMissions: number };
  world?: { tiles: number; decor: number; decorSlots: number };
  slotsNeeded?: string[];
}

const story = (s: GameSpec) => s.quests.filter((q) => q.mission?.kind === "story" || q.mission?.kind === "finale").length;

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
