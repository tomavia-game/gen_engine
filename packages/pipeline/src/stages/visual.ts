/**
 * Stage 7: visual check. The host asks the client to render the draft bundle
 * and return screenshots; the small vision model judges them against a short
 * rubric, and simple fixes (palette, lighting, rematch) are applied in code.
 * One round at most; skipped when the host returns null or time is short.
 */
import { LIGHTING, type AssetManifest, type GameBundle } from "@gen/spec";
import { PALETTE_IDS } from "@gen/design";
import { visualSchema, type VisualOut } from "../authoring/schemas";
import { VISUAL_SYSTEM } from "../prompts/stages";
import { judgedRematch } from "../visuals/rematch";
import type { ImageInput } from "../providers/types";
import { isIn } from "../compile/view";
import { timed, type Run } from "./context";
import { withTimeout } from "../util/retry";

export interface VisualResult {
  verdict?: VisualOut;
  applied: string[];
  skipped?: string;
}

export function parseDataUrl(dataUrl: string): ImageInput | null {
  const m = /^data:(image\/[a-z+]+);base64,(.+)$/i.exec(dataUrl);
  return m ? { mediaType: m[1]!.toLowerCase(), base64: m[2]! } : null;
}

/** How long the stage waits for the host's screenshots, given the time left in the run. */
export function visualWaitMs(remainingMs: number): number {
  return Math.max(5_000, Math.min(100_000, remainingMs - 15_000));
}

export async function visualCheck(run: Run, bundle: GameBundle): Promise<VisualResult> {
  if (!run.deadline.has(25_000)) return { applied: [], skipped: "behind schedule" };
  let shots;
  try {
    // Up to 100 s: the server waits 25 s, or up to 90 s once the client said it started (SHOTS_LIMITS).
    shots = await withTimeout(run.host.requestShots(bundle), visualWaitMs(run.deadline.remaining()), "requestShots");
  } catch {
    return { applied: [], skipped: "client did not answer in time" };
  }
  if (!shots?.length) return { applied: [], skipped: "no screenshots" };
  const images = shots.slice(0, 3).map((s) => parseDataUrl(s.dataUrl)).filter((x): x is ImageInput => !!x);
  if (!images.length) return { applied: [], skipped: "screenshots unreadable" };
  const spec = bundle.spec;
  const user = [
    `Game: ${spec.meta.title}. Treatment ${spec.look.treatment}.`,
    `Shots: ${shots.slice(0, 3).map((s) => s.label).join(", ")}.`,
    `Regions: ${spec.regions.map((r) => `${r.id} (palette ${r.palette}, lighting ${r.lighting})`).join("; ")}.`,
    `Palettes you may use: ${PALETTE_IDS.join(", ")}.`,
    `Slot keys with alternates: ${Object.entries(bundle.assets.slots).filter(([, s]) => s.alts?.length).map(([k]) => k).slice(0, 40).join(", ") || "none"}.`,
    // The hero must be what the prompt asked for (issue #7): a cat hero drawn as a person is a wrong match.
    // Streets, buildings and rooms fit the game's setting (issue #27): old-town cobbles in a neon game, a hospital bed in a bar.
    `Setting: ${spec.meta.tagline} (${spec.meta.tone}). If streets, buildings or furniture belong to another era or kind of place than that, count it under cohesive and suggest rematch for the prop or terrain slot that looks wrong.`,
    `The hero (slot key player) should look like: ${spec.player.look.tags}. If the player character in the shots is another kind of creature or person than that (a person instead of a cat, a woman instead of a man), count it under cohesive and suggest rematch for player.`,
  ].join("\n");
  let verdict: VisualOut;
  try {
    verdict = await timed(run, "visual", () =>
      run.models.vision<VisualOut>({
        role: "small", label: "visual", system: VISUAL_SYSTEM, user, images, schema: visualSchema().json, schemaName: "visual",
        effort: "low", maxTokens: 3000, timeoutMs: run.deadline.callTimeout(30_000),
      }),
    );
  } catch (err) {
    return { applied: [], skipped: `vision model failed: ${String((err as Error).message).slice(0, 120)}` };
  }
  // The library, for judging a rematch (visuals/rematch.ts); without it the bundle's own asset entries are used.
  const library = await run.host.loadLibrary().catch(() => undefined);
  return { verdict, applied: applyVisualFixes(bundle, verdict, library) };
}

/**
 * Apply up to three fixes in place on the bundle. A rematch is judged first (visuals/rematch.ts): the slot moves
 * only to an alternate the plan rates at least as well, and the spec's look refs follow.
 */
export function applyVisualFixes(bundle: GameBundle, v: VisualOut, library?: AssetManifest): string[] {
  const applied: string[] = [];
  for (const f of (v.fixes ?? []).slice(0, 3)) {
    const region = bundle.spec.regions.find((r) => r.id === f.target);
    if (f.kind === "palette" && region && PALETTE_IDS.includes(f.value) && region.palette !== f.value) {
      region.palette = f.value;
      applied.push(`palette of ${region.id} -> ${f.value}`);
    } else if (f.kind === "lighting" && region && isIn(LIGHTING, f.value) && region.lighting !== f.value) {
      region.lighting = f.value as typeof region.lighting;
      applied.push(`lighting of ${region.id} -> ${f.value}`);
    } else if (f.kind === "rematch") {
      const r = judgedRematch(bundle, f.target, library);
      if (r.swapped) applied.push(`rematched ${f.target}`);
      else if (r.refused) applied.push(`kept ${f.target}: ${r.refused}`);
    }
  }
  return applied;
}

