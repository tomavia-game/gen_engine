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

export const SPEND_FLOOR = FLOOR;

export const stateImagesOn = (env: Record<string, string | undefined>) => env.PIPELINE_STATE_IMAGES === "1";

const manifestOf = (lib: AssetManifest, r: ResolvedAssets): AssetManifest => ({ ...lib, assets: [...lib.assets, ...Object.values(r.assets).filter((a) => a.id.startsWith("gen:") || a.id.startsWith("ref:"))] });

const failedSprites = (run: Run) => {
  const sprite = run.meter.calls.filter((c) => c.kind === "image" && c.label.startsWith("sprite:"));
  const ok = new Set(sprite.filter((c) => c.ok).map((c) => c.label));
  return new Set(sprite.filter((c) => !c.ok && !ok.has(c.label)).map((c) => c.label.slice("sprite:".length)));
};

function baseInput(run: Run, job: AssetJob): BaseInput {
  const v = job.planView();
  const failed = failedSprites(run);
  const off = run.host.env.PIPELINE_NO_IMAGES === "1" || !!run.drawn;
  const late = run.notes.some((n) => n.startsWith("custom sprites skipped"));
  const noImageWhy = off ? "images are switched off for this job"
    : late ? "custom sprites were skipped: behind schedule"
    : !v.canGenerate ? "the game's image allowance was used up (count or spend cap)"
    : "the asset stage did not ask for one";
  const noImageOutcome = off ? "images_off" as const : late ? "deadline" as const : !v.canGenerate ? (job.noImageOutcome?.().outcome as "allowance" | "dollar_cap" | undefined) ?? "allowance" : "not_asked" as const;
  return { fits: v.fits, failed, noImageWhy, noImageOutcome, ...(v.outcomes ? { outcomes: v.outcomes } : {}) };
}

function neverAgain(run: Run, job: AssetJob): Set<string> {
  const out = failedSprites(run);
  for (const [k, o] of job.planView().outcomes ?? []) if (o.outcome === "failed" || o.outcome === "rejected") out.add(k);
  return out;
}

export interface PlanActs {
  stateImages: VisualStateImage[];
  spent: string[];
}

export function startStateImages(run: Run, job: AssetJob, preview: GameSpec): ReadyImages {
  const ready: ReadyImages = new Map();
  if (!stateImagesOn(run.host.env)) return ready;
  const started = job.earlyPass().then(async () => {
    let v = job.planView();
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
  ready.set("", started.then(() => undefined, () => undefined));
  return ready;
}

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
      const portraits = entitySlots(bundle.spec).filter((n) => n.sameAs);
      for (const [key, g] of made) {
        bundle.assets.slots[key] = g.slot;
        bundle.assets.assets[g.asset.id] = g.asset;
        for (const p of portraits) if (p.sameAs === key) bundle.assets.slots[p.key] = { asset: g.slot.asset, url: g.slot.url };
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

export function planReport(run: Run, job: AssetJob, bundle: GameBundle, acts: PlanActs, issues: Issue[]): { visuals: VisualCoverage; issues: Issue[] } {
  const manifest = manifestOf(job.planView().manifest, bundle.assets);
  const base: BaseResult = baseCoverage(bundle.spec, bundle.assets, manifest, baseInput(run, job));
  const visuals = planVisuals(bundle.spec, bundle.assets, manifest, { env: run.host.env, base, stateImages: acts.stateImages });
  warnUnjudged(run, job);
  const standIn = standInLine(base);
  if (standIn) run.notes.push(standIn);
  return { visuals, issues: reconcileVisualIssues(issues, visuals) };
}

export function standInLine(base: BaseResult): string | undefined {
  const hero = base.all.find((x) => x.slot === "player");
  if (!hero || hero.how !== "wrong_kind") return undefined;
  return `the hero is a stand-in: ${hero.why ?? "its picture is not what the look says"}`;
}

export function warnUnjudged(run: Run, job: Pick<AssetJob, "planView">, warn: (line: string) => void = console.warn): string | undefined {
  const causes = [...(job.planView().outcomes?.values() ?? [])].filter((o) => o.outcome === "generated" && o.judged === "not_judged").map((o) => o.cause ?? "error");
  const line = unjudgedLine(causes);
  if (!line) return undefined;
  warn(line);
  run.notes.push(line);
  return line;
}
