/**
 * Acting on the visual plan, inside a pipeline run (two call sites in run.ts: `actOnPlan` right after the asset
 * stage finishes, `planReport` after the visual check).
 *
 * With PIPELINE_STATE_IMAGES=1 the plan spends what is left of the game's image allowance, in this order:
 *   1. base sprites for the most prominent slots that are `wrong_kind`, `poor` or unresolved and that one image
 *      can stand for (base.ts `generatable`: not vehicles): the hero, the final boss, other bosses, named
 *      characters, signature enemies, animals and people; never items, weapons or projectiles (icons the
 *      library covers well enough, and the allowance is small). The early pass already made sprites, by default, for
 *      the hero, bosses and three signature enemies whose pick is poor or the wrong kind (assets/spend.ts); this
 *      adds the named characters, people and animals it never considers.
 *   2. the state images the rule in stateImages.ts earns.
 * The state images of sprites the early pass made start as soon as those sprites exist (`startStateImages`,
 * right after `AssetJob.startEarly` in run.ts), so they run alongside the fill stages instead of after the
 * whole job: at the end a regional job has less than the 60 s an image needs (the first real job reported
 * every earned state `deadline`). Steps 1 and 2 both run there, on the preview spec's picks, in that order;
 * `actOnPlan` repeats step 1 for slots new in the final spec and makes poses still missing, if time allows.
 * Without the switch nothing here calls a model: the plan only reports what it would make (`how: "off"`), so
 * the default path's images, prompts and spec are unchanged.
 */
import type { AssetManifest, GameBundle, GameSpec, ResolvedAssets, VisualCoverage, VisualStateImage } from "@gen/spec";
import type { AssetJob } from "../assets/resolve";
import { applyToSpec } from "../assets/resolve";
import { entitySlots, personScale } from "../assets/slots";
import type { Run } from "../stages/context";
import { baseCoverage, generatable, type BaseInput, type BaseResult } from "./base";
import { planVisuals, reconcileVisualIssues } from "./plan";
import { earnedStateImages, editImage, makeStateImages, readyKey, takeFor, type ReadyImages } from "./stateImages";
import type { Issue } from "@gen/spec";

/** The least prominence (base.ts) a slot needs for the plan to spend an image on it: people, animals and everything above. */
export const SPEND_FLOOR = 20;

export const stateImagesOn = (env: Record<string, string | undefined>) => env.PIPELINE_STATE_IMAGES === "1";

/** The manifest the plan classes a bundle against: the library, plus the bundle's own entries (generated sprites). */
const manifestOf = (lib: AssetManifest, r: ResolvedAssets): AssetManifest => ({ ...lib, assets: [...lib.assets, ...Object.values(r.assets).filter((a) => a.id.startsWith("gen:") || a.id.startsWith("ref:"))] });

/**
 * Slots whose sprite image call failed or was refused: never asked for again (no rephrasing, no retry). A failed
 * attempt the router retried with success is booked as its own failed row (router.ts `paidOnFailure`): that slot has a sprite.
 */
const failedSprites = (run: Run) => {
  const sprite = run.meter.calls.filter((c) => c.kind === "image" && c.label.startsWith("sprite:"));
  const ok = new Set(sprite.filter((c) => c.ok).map((c) => c.label));
  return new Set(sprite.filter((c) => !c.ok && !ok.has(c.label)).map((c) => c.label.slice("sprite:".length)));
};

/** What the job knows about images it did not make. */
function baseInput(run: Run, job: AssetJob): BaseInput {
  const v = job.planView();
  const failed = failedSprites(run);
  const noImageWhy = run.host.env.PIPELINE_NO_IMAGES === "1" ? "images are switched off for this job"
    : run.notes.some((n) => n.startsWith("custom sprites skipped")) ? "custom sprites were skipped: behind schedule"
    : !v.canGenerate ? "the game's image allowance was used up (count or spend cap)"
    : "the asset stage did not ask for one";
  return { fits: v.fits, failed, noImageWhy };
}

export interface PlanActs {
  stateImages: VisualStateImage[];
  /** Base slots the plan made sprites for. */
  spent: string[];
}

const prominence = (s: string) => (s === "player" ? 100 : s.startsWith("boss:") ? 80 : s.startsWith("enemy:") ? 50 : 0);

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
    // Never ask again for a sprite whose image call failed or was refused.
    const refused = failedSprites(run);
    // Step 1 first in the allowance: base sprites for wrong-kind and poor slots the early pass matched (finish() keeps them).
    const go = [];
    if (run.deadline.has(60_000)) {
      const pre = asResolved();
      const base = baseCoverage(preview, pre, manifestOf(v.manifest, pre), { fits: v.fits });
      for (const x of base.all.filter((x) => (x.how === "wrong_kind" || x.how === "poor") && v.fits.has(x.slot) && !refused.has(x.slot) && generatable(x.need) && x.prominence >= SPEND_FLOOR)) {
        if (!job.takeImage()) break;
        go.push(x.need);
      }
    }
    if (go.length) run.log(`[visuals] making base sprites for ${go.map((n) => n.key).join(", ")}`);
    const making = go.length ? job.generateNow(preview, go) : Promise.resolve(new Map());
    // Step 2, at the same time: the poses the sprites made so far lack; then those of the new sprites.
    const startPoses = () => {
      v = job.planView();
      const made = asResolved();
      const plan = planVisuals(preview, made, v.manifest);
      for (const e of earnedStateImages(preview, plan, made, v.manifest, prominence)) {
        if (ready.has(readyKey(e)) || takeFor(run, e, { takeImage: () => job.takeImage("edit"), files: v.files })) continue;
        ready.set(readyKey(e), editImage(run, preview, e, v.files.get(e.slot)!, () => job.settleImage("edit")));
      }
    };
    startPoses();
    await making;
    if (go.length) startPoses();
  });
  // Keys are filled once the early pass is done; actOnPlan waits for that through this entry.
  ready.set("", started.then(() => undefined, () => undefined));
  return ready;
}

/** Spend the allowance on wrong-kind and poor base slots, then on earned state images (only with the switch on). */
export async function actOnPlan(run: Run, job: AssetJob, bundle: GameBundle, ready: ReadyImages = new Map()): Promise<PlanActs> {
  await ready.get("");
  const on = stateImagesOn(run.host.env);
  const view = job.planView();
  const lib = view.manifest;
  const spent: string[] = [];
  if (on && run.deadline.has(60_000)) {
    const base = baseCoverage(bundle.spec, bundle.assets, manifestOf(lib, bundle.assets), baseInput(run, job));
    const refused = failedSprites(run);
    const want = base.all.filter((x) => (x.how === "wrong_kind" || x.how === "poor" || x.how === "none") && !refused.has(x.slot) && generatable(x.need) && x.prominence >= SPEND_FLOOR);
    const go = [];
    for (const x of want) {
      if (!job.takeImage()) break;
      go.push(x.need);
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
  const earned = earnedStateImages(bundle.spec, prelim, bundle.assets, lib, prominence);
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
  return { visuals, issues: reconcileVisualIssues(issues, visuals) };
}
