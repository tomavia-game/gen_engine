/**
 * Acting on the visual plan, inside a pipeline run (two call sites in finish.ts: `actOnPlan` right after the
 * asset stage finishes, `planReport` after the visual check; and `startStateImages` in run.ts).
 *
 * Base sprites, on every job (the allowance is the only limit): the early pass (`AssetJob.startEarly`, on the
 * preview spec) already spends the allowance down the one order of assets/onscreen.ts; `actOnPlan` spends what is
 * left down the same order on the final spec, for slots the preview did not have (open-world passers-by and
 * animals, slots new since the preview) and slots whose turn did not come. Each image passes the mechanical
 * checks and the judge of kind (judge.ts) before it is used, and the job records what became of every slot it
 * queued (`planView().outcomes`), which the report gives as each row's `outcome`.
 *
 * Timing: the early pass starts right after the skeleton, so its images (about 23 s each at the median, 32 s at
 * the 90th percentile, all at once) finish while the fill stages run; `actOnPlan` runs at the end and makes images
 * only with 60 s left, else records `deadline`.
 *
 * State images (pose edits) only with PIPELINE_STATE_IMAGES=1: the rule in stateImages.ts earns them; those of
 * sprites the early pass made start as soon as those sprites exist (`startStateImages`), so they run alongside the
 * fill stages instead of after the whole job (at the end a regional job has less than the 60 s an image needs).
 * Without the switch the plan only reports the poses it would make (`how: "off"`).
 */
import type { AssetManifest, GameBundle, GameSpec, ResolvedAssets, VisualCoverage, VisualStateImage } from "@gen/spec";
import type { AssetJob } from "../assets/resolve";
import { applyToSpec } from "../assets/resolve";
import { entitySlots, personScale } from "../assets/slots";
import type { Run } from "../stages/context";
import { baseCoverage, type BaseInput, type BaseResult } from "./base";
import { ineligible, onScreen, spendOrder, SPEND_FLOOR as FLOOR } from "../assets/onscreen";
import { planVisuals, reconcileVisualIssues } from "./plan";
import { earnedStateImages, editImage, makeStateImages, readyKey, takeFor, type ReadyImages } from "./stateImages";
import type { Issue } from "@gen/spec";
import { unjudgedLine } from "./judge";

/** The least on-screen score a slot needs for an image (assets/onscreen.ts, re-exported under its old name here). */
export const SPEND_FLOOR = FLOOR;

export const stateImagesOn = (env: Record<string, string | undefined>) => env.PIPELINE_STATE_IMAGES === "1";

/** The manifest the plan classes a bundle against: the library, plus the bundle's own entries (generated sprites). */
const manifestOf = (lib: AssetManifest, r: ResolvedAssets): AssetManifest => ({ ...lib, assets: [...lib.assets, ...Object.values(r.assets).filter((a) => a.id.startsWith("gen:") || a.id.startsWith("ref:"))] });

/**
 * Slots whose sprite image call failed or was refused: never asked for again here (no rephrasing, no retry). A failed
 * attempt the router retried with success is booked as its own failed row (router.ts `paidOnFailure`): that slot has a sprite.
 */
const failedSprites = (run: Run) => {
  const sprite = run.meter.calls.filter((c) => c.kind === "image" && c.label.startsWith("sprite:"));
  const ok = new Set(sprite.filter((c) => c.ok).map((c) => c.label));
  return new Set(sprite.filter((c) => !c.ok && !ok.has(c.label)).map((c) => c.label.slice("sprite:".length)));
};

/** What the job knows about images it did not make: its record first, then what holds for the whole job. */
function baseInput(run: Run, job: AssetJob): BaseInput {
  const v = job.planView();
  const failed = failedSprites(run);
  const off = run.host.env.PIPELINE_NO_IMAGES === "1";
  const late = run.notes.some((n) => n.startsWith("custom sprites skipped"));
  const noImageWhy = off ? "images are switched off for this job"
    : late ? "custom sprites were skipped: behind schedule"
    : !v.canGenerate ? "the game's image allowance was used up (count or spend cap)"
    : "the asset stage did not ask for one";
  const noImageOutcome = off ? "images_off" as const : late ? "deadline" as const : !v.canGenerate ? (job.noImageOutcome?.().outcome as "allowance" | "dollar_cap" | undefined) ?? "allowance" : "not_asked" as const;
  return { fits: v.fits, failed, noImageWhy, noImageOutcome, ...(v.outcomes ? { outcomes: v.outcomes } : {}) };
}

/** Slots never to ask an image for again: the call failed or was refused, or the image was rejected (dropped once). */
function neverAgain(run: Run, job: AssetJob): Set<string> {
  const out = failedSprites(run);
  for (const [k, o] of job.planView().outcomes ?? []) if (o.outcome === "failed" || o.outcome === "rejected") out.add(k);
  return out;
}

export interface PlanActs {
  stateImages: VisualStateImage[];
  /** Base slots the plan made sprites for. */
  spent: string[];
}


/**
 * Start the state images of the sprites the early pass makes, from the preview spec, in the background. Empty
 * without the switch. `actOnPlan` uses what is still earned on the final spec and makes the rest if time allows.
 */
export function startStateImages(run: Run, job: AssetJob, preview: GameSpec): ReadyImages {
  const ready: ReadyImages = new Map();
  if (!stateImagesOn(run.host.env)) return ready;
  const started = job.earlyPass().then(async () => {
    let v = job.planView();
    // The early picks and sprites, as a bundle would carry them.
    const asResolved = (): ResolvedAssets => {
      const r = { base: "", slots: {}, assets: {} } as unknown as ResolvedAssets;
      for (const [k, s] of v.slots) if (s.asset) r.slots[k] = s;
      for (const [k, g] of v.generated) {
        if (k === "titlecard") continue;
        r.slots[k] = g.slot;
        r.assets[g.asset.id] = g.asset;
      }
      return r;
    };
    // Base sprites are the early pass's (AssetJob.startEarly, the one order of assets/onscreen.ts): it has finished
    // here, so the poses of every sprite it made can start.
    const startPoses = () => {
      v = job.planView();
      const made = asResolved();
      const plan = planVisuals(preview, made, v.manifest);
      for (const e of earnedStateImages(preview, plan, made, v.manifest, (k) => onScreen(preview, k))) {
        if (ready.has(readyKey(e)) || takeFor(run, e, { takeImage: () => job.takeImage("edit"), files: v.files })) continue;
        ready.set(readyKey(e), editImage(run, preview, e, v.files.get(e.slot)!, () => job.settleImage("edit")));
      }
    };
    startPoses();
  });
  // Keys are filled once the early pass is done; actOnPlan waits for that through this entry.
  ready.set("", started.then(() => undefined, () => undefined));
  return ready;
}

/** Spend what is left of the allowance on base slots that need art, in the one order; then (with the switch) on earned state images. */
export async function actOnPlan(run: Run, job: AssetJob, bundle: GameBundle, ready: ReadyImages = new Map()): Promise<PlanActs> {
  await ready.get("");
  await job.earlyPass();
  const on = stateImagesOn(run.host.env);
  const view = job.planView();
  const lib = view.manifest;
  const spent: string[] = [];
  {
    const base = baseCoverage(bundle.spec, bundle.assets, manifestOf(lib, bundle.assets), baseInput(run, job));
    const refused = neverAgain(run, job);
    const want = base.all
      .filter((x): x is typeof x & { how: "wrong_kind" | "poor" | "none" } => (x.how === "wrong_kind" || x.how === "poor" || x.how === "none") && !refused.has(x.slot) && !ineligible(bundle.spec, x.need))
      .sort((a, b) => spendOrder({ key: a.slot, how: a.how, score: a.prominence }, { key: b.slot, how: b.how, score: b.prominence }));
    const go = [];
    const late = !run.deadline.has(60_000);
    for (const x of want) {
      if (late) job.note(x.slot, { outcome: "deadline", why: "behind schedule when the plan's last pass came to it" });
      else if (!job.takeImage()) job.note(x.slot, job.noImageOutcome());
      else go.push(x.need);
    }
    if (go.length) {
      run.log(`[visuals] making base sprites for ${go.map((n) => n.key).join(", ")}`);
      const made = await job.generateNow(bundle.spec, go);
      // Portraits follow their character, as in AssetJob.finish.
      const portraits = entitySlots(bundle.spec).filter((n) => n.sameAs);
      for (const [key, g] of made) {
        bundle.assets.slots[key] = g.slot;
        bundle.assets.assets[g.asset.id] = g.asset;
        for (const p of portraits) if (p.sameAs === key) bundle.assets.slots[p.key] = { asset: g.slot.asset, url: g.slot.url };
        // A named character who is the boss follows it at person scale, and so does its portrait (#62).
        for (const p of portraits) if (p.sameAs === key && key.startsWith("boss:")) {
          const scale = personScale(g.asset.tiles);
          bundle.assets.slots[p.key] = { asset: g.slot.asset, url: g.slot.url, ...(scale !== 1 ? { scale } : {}) };
          for (const q of portraits) if (q.sameAs === p.key) bundle.assets.slots[q.key] = { asset: g.slot.asset, url: g.slot.url };
        }
        spent.push(key);
      }
      if (made.size) bundle.spec = applyToSpec(bundle.spec, bundle.assets);
    }
  }
  const prelim = planVisuals(bundle.spec, bundle.assets, manifestOf(lib, bundle.assets));
  const files = job.planView().files;
  const earned = earnedStateImages(bundle.spec, prelim, bundle.assets, lib, (k) => onScreen(bundle.spec, k));
  const stateImages = await makeStateImages(run, bundle.spec, bundle.assets, earned, { takeImage: () => job.takeImage("edit"), settleImage: () => job.settleImage("edit"), files }, on, ready);
  const used = new Set(earned.map(readyKey));
  const unused = [...ready.keys()].filter((k) => k && !used.has(k));
  if (unused.length) run.log(`[visuals] state images started early but no longer earned on the final spec: ${unused.join(", ")}`);
  if (earned.length) run.log(`[visuals] state images ${on ? "" : "(off) "}${stateImages.map((s) => `${s.state} ${s.subject}: ${s.how}`).join(", ")}`);
  return { stateImages, spent };
}

/** The plan's report on the bundle that ships (after the visual check's rematches), with the issues reconciled. */
export function planReport(run: Run, job: AssetJob, bundle: GameBundle, acts: PlanActs, issues: Issue[]): { visuals: VisualCoverage; issues: Issue[] } {
  const manifest = manifestOf(job.planView().manifest, bundle.assets);
  const base: BaseResult = baseCoverage(bundle.spec, bundle.assets, manifest, baseInput(run, job));
  const visuals = planVisuals(bundle.spec, bundle.assets, manifest, { env: run.host.env, base, stateImages: acts.stateImages });
  warnUnjudged(run, job);
  const standIn = standInLine(base);
  if (standIn) run.notes.push(standIn);
  return { visuals, issues: reconcileVisualIssues(issues, visuals) };
}

/**
 * The hero that ships as a stand-in (#273): the bundle draws the hero with library art that is not what the look
 * says (another trade, another folk, or no art of its trade at all) and no picture was made for it. One line for
 * the job's notes, in the report's own words: what is drawn for what, and why no picture replaced it (the
 * allowance, the spend cap, the clock, a refused image). Undefined when the hero fits or was drawn for the game.
 */
export function standInLine(base: BaseResult): string | undefined {
  const hero = base.all.find((x) => x.slot === "player");
  if (!hero || hero.how !== "wrong_kind") return undefined;
  return `the hero is a stand-in: ${hero.why ?? "its picture is not what the look says"}`;
}

/**
 * Once per job: when it kept generated pictures the judge could not run on, one line with their count and each
 * reason class, to the worker's log (console.warn, which a Lambda keeps, as router.ts `failureLine` does) and the
 * job's notes, so an outage of the vision model is seen within the hour. Returns the line.
 */
export function warnUnjudged(run: Run, job: Pick<AssetJob, "planView">, warn: (line: string) => void = console.warn): string | undefined {
  const causes = [...(job.planView().outcomes?.values() ?? [])].filter((o) => o.outcome === "generated" && o.judged === "not_judged").map((o) => o.cause ?? "error");
  const line = unjudgedLine(causes);
  if (!line) return undefined;
  warn(line);
  run.notes.push(line);
  return line;
}
