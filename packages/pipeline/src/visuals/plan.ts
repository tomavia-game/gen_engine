/**
 * The visual plan (docs/PIPELINE.md, "The visual plan"): every state the game's mechanics can reach, and how
 * each is covered once the asset stage has run; with the base art of every entity slot (base.ts) and the
 * state images the rule in stateImages.ts earns.
 *
 *   matched    one of the need's slots is resolved to library art (a class wreck only when the art has
 *              directional frames: the legacy single view is what makes a wrecked car seem to rotate; a frame
 *              state only when the base asset has that frame)
 *   generated  one of its slots holds an image made for this game (asset id `gen:...`): a `<base>#<state>` slot,
 *              or a base asset that carries the state's frame because a state image was made for it
 *   derived    the runtime's stand-in covers it (`VisualStateDef.standIn`), and for a stand-in drawn from the
 *              base sprite (`char`, `tint`, `frame`) there is a base sprite to draw it from
 *   missing    none of these: a `visual.state_uncovered` issue. With the real table this happens when the
 *              thing's own art is unresolved (the runtime draws a placeholder shape, so a charred wreck, a
 *              tint or a pose has nothing to be drawn from), or when a row lacks a stand-in.
 *
 * Classing makes no model call. Acting on the plan (act.ts) does, only with PIPELINE_STATE_IMAGES=1.
 */
import type { Asset, AssetManifest, GameSpec, Issue, ResolvedAssets, VisualBaseCoverage, VisualCoverage, VisualStateDef, VisualStateImage } from "@gen/spec";
import { DRAWN_FX, VISUAL_STATES, drawnFx, isOpenWorld, slot } from "@gen/spec";
import { CODES, visualIssuePath } from "@gen/verify";
import { isDirectionalWreck } from "../assets/states";
import { reachableStates, type VisualNeed } from "./reach";
import { stateSubjectName } from "./names";

export type Coverage = VisualCoverage["items"][number];

/** Stand-ins the runtime draws from the thing's own sprite: with no sprite there is nothing to draw them from. */
const FROM_BASE = new Set(["char", "tint", "frame"]);

/** The base slots a need's stand-in would be drawn from: its plain slots, its `#state` slots' bases, and the subject's own slot. */
export function baseSlotsOf(need: VisualNeed): string[] {
  const out = new Set<string>();
  for (const k of need.slots) {
    if (k.startsWith("fx:") || k.startsWith("vehicle:_wreck_")) continue;
    out.add(k.split("#")[0]!);
  }
  const family = need.state.split(".")[0];
  if (need.subject !== "*") {
    if (family === "player") out.add(slot.player());
    else if (family === "enemy") out.add(slot.enemy(need.subject));
    else if (family === "boss") out.add(slot.boss(need.subject));
    else if (family === "vehicle") out.add(slot.vehicle(need.subject));
  }
  return [...out];
}

/** How one need is covered, and by which slot. */
export function classify(need: VisualNeed, assets: ResolvedAssets, byId: Map<string, Asset>, rows: Map<string, VisualStateDef>, drawn: ReadonlySet<string> = new Set<string>([...DRAWN_FX.open, ...DRAWN_FX.regional])): Coverage {
  const item = (how: Coverage["how"], s?: string): Coverage => ({ state: need.state, subject: need.subject, how, ...(s ? { slot: s } : {}) });
  for (const key of need.slots) {
    const r = assets.slots[key];
    if (!r?.asset) continue;
    // Art for an effect counts only when this kind of game's renderers draw it (DRAWN_FX); a bundle made
    // before that rule may carry slots nobody draws.
    if (key.startsWith("fx:") && !drawn.has(key.slice(3))) continue;
    const made = r.asset.startsWith("gen:");
    const a = assets.assets[r.asset] ?? byId.get(r.asset);
    if (key.startsWith("vehicle:_wreck_")) {
      if (isDirectionalWreck(a)) return item(made ? "generated" : "matched", key);
      continue;
    }
    if (!key.includes("#") && !key.startsWith("fx:")) {
      // A base slot covers a frame state only when its art has the frame: a sprite made for this game is one
      // still image, so its `gen:` id alone says nothing about its poses.
      if (need.frame && a?.frames[need.frame]?.length) return item(made ? "generated" : "matched", key);
      continue;
    }
    return item(made ? "generated" : "matched", key);
  }
  const row = rows.get(need.state);
  if (!row?.standIn) return item("missing");
  if (FROM_BASE.has(row.standIn) && need.subject !== "*") {
    const bases = baseSlotsOf(need);
    if (bases.length && bases.every((k) => !assets.slots[k]?.asset)) return item("missing", bases[0]);
  }
  return item("derived");
}

export interface PlanOptions {
  /** The host's environment (PIPELINE_STATE_IMAGES). */
  env?: Record<string, string | undefined>;
  /** The state table; a test passes one with a row lacking its stand-in. */
  table?: readonly VisualStateDef[];
  /** The base-art part (base.ts), when the caller has it. */
  base?: VisualBaseCoverage;
  /** The state images the rule earned and what became of them (stateImages.ts). */
  stateImages?: VisualStateImage[];
}

/** The game's visual coverage against its resolved assets. */
export function planVisuals(spec: GameSpec, assets: ResolvedAssets, manifest: AssetManifest, opts: PlanOptions = {}): VisualCoverage {
  const t0 = performance.now();
  const rows = new Map((opts.table ?? VISUAL_STATES).map((r) => [r.id, r]));
  const byId = new Map(manifest.assets.map((a) => [a.id, a]));
  const drawn = new Set<string>(drawnFx(isOpenWorld(spec)));
  const items = reachableStates(spec).map((n) => {
    const c = classify(n, assets, byId, rows, drawn);
    const name = stateSubjectName(spec, c.state, c.subject);
    return name ? { ...c, name } : c;
  });
  const count = (how: Coverage["how"]) => items.filter((i) => i.how === how).length;
  const out: VisualCoverage = {
    reachable: items.length, matched: count("matched"), derived: count("derived"), generated: count("generated"), missing: count("missing"),
    items, ms: Math.round((performance.now() - t0) * 100) / 100,
  };
  if (opts.base) {
    const b = opts.base;
    out.base = { matched: b.matched, poor: b.poor, wrong_kind: b.wrong_kind ?? 0, generated: b.generated, reused: b.reused, none: b.none, items: b.items, ...(b.judged ? { judged: b.judged } : {}), ...(b.made ? { made: b.made } : {}) };
  }
  if (opts.stateImages) out.stateImages = opts.stateImages;
  if (opts.base || opts.stateImages) {
    const unmade = (opts.stateImages ?? []).filter((s) => s.how !== "made").length;
    out.needsNewArt = (opts.base ? opts.base.poor + (opts.base.wrong_kind ?? 0) + opts.base.none : 0) + unmade;
    out.madeNewArt = (opts.base?.generated ?? 0) + (opts.stateImages ?? []).filter((s) => s.how === "made").length;
  }
  return out;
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
      message: i.slot
        ? `Nothing draws the state ${i.state} of ${i.subject}: its art (${i.slot}) is unresolved, so the runtime draws a placeholder shape and has no sprite to draw the state from.`
        : `Nothing draws the state ${i.state} of ${i.subject === "*" ? "this game" : i.subject}: it has no runtime stand-in and no art.`,
      hint: i.slot ? `Give ${i.slot} library art or a sprite made for this game.` : "Give the state a runtime stand-in in VISUAL_STATES and the renderers.",
    });
  }
  return kept;
}
