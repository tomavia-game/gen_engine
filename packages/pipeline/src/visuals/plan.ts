/**
 * The visual plan (docs/PIPELINE.md, "The visual plan"): every state the game's mechanics can reach, and how
 * each is covered once the asset stage has run.
 *
 *   matched    one of the need's slots is resolved to library art (a class wreck only when the art has
 *              directional frames: the legacy single view is what makes a wrecked car seem to rotate; a frame
 *              state only when the base asset has that frame)
 *   generated  one of its slots holds an image made for this game (asset id `gen:...`)
 *   derived    the runtime's stand-in covers it (`VisualStateDef.standIn`)
 *   missing    none of these: a `visual.state_uncovered` issue
 *
 * No model call, no prompt, nothing in the spec changes: it reads the spec and the resolved assets and costs
 * a few milliseconds. Generating state images is a hook only (`stateImageCandidates`), off unless
 * PIPELINE_STATE_IMAGES=1, and even then it only lists what it would make: no image model is called yet.
 */
import type { Asset, AssetManifest, GameSpec, Issue, ResolvedAssets, VisualCoverage, VisualStateDef } from "@gen/spec";
import { VISUAL_STATES } from "@gen/spec";
import { CODES, visualIssuePath } from "@gen/verify";
import { isDirectionalWreck } from "../assets/states";
import { reachableStates, type VisualNeed } from "./reach";

export type Coverage = VisualCoverage["items"][number];

/** How one need is covered, and by which slot. */
export function classify(need: VisualNeed, assets: ResolvedAssets, byId: Map<string, Asset>, rows: Map<string, VisualStateDef>): Coverage {
  const item = (how: Coverage["how"], s?: string): Coverage => ({ state: need.state, subject: need.subject, how, ...(s ? { slot: s } : {}) });
  for (const key of need.slots) {
    const r = assets.slots[key];
    if (!r?.asset) continue;
    if (r.asset.startsWith("gen:")) return item("generated", key);
    const a = byId.get(r.asset) ?? assets.assets[r.asset];
    if (key.startsWith("vehicle:_wreck_")) {
      if (isDirectionalWreck(a)) return item("matched", key);
      continue;
    }
    if (!key.includes("#") && !key.startsWith("fx:")) {
      // A base slot covers a frame state only when its art has the frame.
      if (need.frame && a?.frames[need.frame]?.length) return item("matched", key);
      continue;
    }
    return item("matched", key);
  }
  return item(rows.get(need.state)?.standIn ? "derived" : "missing");
}

export interface PlanOptions {
  /** The host's environment (PIPELINE_STATE_IMAGES). */
  env?: Record<string, string | undefined>;
  /** The state table; a test passes one with a row lacking its stand-in. */
  table?: readonly VisualStateDef[];
}

/** The game's visual coverage against its resolved assets. */
export function planVisuals(spec: GameSpec, assets: ResolvedAssets, manifest: AssetManifest, opts: PlanOptions = {}): VisualCoverage {
  const t0 = performance.now();
  const rows = new Map((opts.table ?? VISUAL_STATES).map((r) => [r.id, r]));
  const byId = new Map(manifest.assets.map((a) => [a.id, a]));
  const items = reachableStates(spec).map((n) => classify(n, assets, byId, rows));
  const count = (how: Coverage["how"]) => items.filter((i) => i.how === how).length;
  return {
    reachable: items.length, matched: count("matched"), derived: count("derived"), generated: count("generated"), missing: count("missing"),
    items, ms: Math.round((performance.now() - t0) * 100) / 100,
  };
}

/**
 * The hook for state images: the needs worth an image made for this game, most seen first, within `cap`.
 * Empty unless PIPELINE_STATE_IMAGES=1. Nothing calls an image model with it yet: generation stays off until
 * its cost and look are measured (docs/feedback/streams/b-visuals.md, decision 5).
 */
export function stateImageCandidates(spec: GameSpec, coverage: VisualCoverage, env: Record<string, string | undefined>, cap: number): VisualNeed[] {
  if (env.PIPELINE_STATE_IMAGES !== "1" || cap <= 0) return [];
  const open = new Set(coverage.items.filter((i) => i.how === "derived" || i.how === "missing").map((i) => `${i.state}|${i.subject}`));
  // Only states with a slot of their own can take an image; statuses and blasts drawn in code cannot.
  return reachableStates(spec).filter((n) => open.has(`${n.state}|${n.subject}`) && n.slots.some((s) => s.includes("#"))).slice(0, cap);
}

/**
 * The report's `visual.state_uncovered` issues brought in line with the plan: the static check cannot see art,
 * so an issue for a state the bundle's art covers is dropped, and a missing state the static check did not
 * report is added.
 */
export function reconcileVisualIssues(issues: Issue[], coverage: VisualCoverage): Issue[] {
  const missing = new Map(coverage.items.filter((i) => i.how === "missing").map((i) => [visualIssuePath(i), i]));
  const kept = issues.filter((i) => i.code !== "visual.state_uncovered" || missing.has(i.path));
  const have = new Set(kept.filter((i) => i.code === "visual.state_uncovered").map((i) => i.path));
  for (const [path, i] of missing) {
    if (have.has(path)) continue;
    kept.push({
      code: "visual.state_uncovered", severity: CODES["visual.state_uncovered"].severity, path,
      message: `Nothing draws the state ${i.state} of ${i.subject === "*" ? "this game" : i.subject}: it has no runtime stand-in and no art.`,
    });
  }
  return kept;
}
