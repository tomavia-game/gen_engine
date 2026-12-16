/**
 * Combining existing visuals: the pipeline's asset job (packages/pipeline/src/assets/resolve.ts) on six
 * fixed games, with the model under test in the small role and images off, scored against a gold set
 * of acceptable library assets per slot.
 *
 * The job runs exactly as in a game (`startEarly` then `finish`): offline picks, one `asset_match`
 * call over each slot's shortlist, the job's own checks on the answer (figure fit, one sprite per
 * named character) and the compile into `ResolvedAssets`. The suite only watches the call and
 * measures what came out.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { PipelineHost } from "@gen/spec";
import { CostMeter } from "@gen/pipeline";
import { AssetJob } from "@gen/pipeline/assets/resolve";
import { resolveAssetsOffline } from "@gen/pipeline/assets/offline";
import { assetMatchSchema } from "@gen/pipeline/authoring/schemas";
import { ASSET_MATCH_SYSTEM } from "@gen/pipeline/prompts/stages";
import { timeProfile } from "@gen/pipeline/providers/router";
import { Deadline, type Clock } from "@gen/pipeline/util/clock";
import type { Run } from "@gen/pipeline/stages/context";
import type { Suite, SuiteItem } from "../../suite";
import { METRICS } from "./metrics";
import { askedSlots, libraryManifest, matchGames, REPO } from "./games";
import { replyCheck, watchLabel } from "./reply";
import { agreement, firstCandidates, goldCoverage, scoreMatch, type AskedLite, type RawPick } from "./score";
import { agreementSentence, bothGold, GOLD_DIR, goldFreshness, loadAgreement, loadGold, loadSecond, staleSentence } from "./labelling";

export { loadGold } from "./labelling";

const LABEL = "asset_match";

const manifestHash = () => createHash("sha256").update(readFileSync(path.join(REPO, "library/manifest.json"))).digest("hex");

function items(): SuiteItem[] {
  const lib = manifestHash();
  const schema = JSON.stringify(assetMatchSchema().json);
  return matchGames().map((g) => ({
    id: g.id,
    label: g.label,
    // What the model sees is a function of the prompt, the schema, the spec and the library; what it is scored against is the gold set.
    input: [ASSET_MATCH_SYSTEM, schema, `library ${lib}`, JSON.stringify(g.spec), readFileSync(path.join(GOLD_DIR, `${g.id}.json`), "utf8"), JSON.stringify(loadSecond(g.id) ?? null)].join("\n"),
  }));
}

const r4 = (n: number) => Math.round(n * 1e4) / 1e4;

// How far the gold set's two labellers agree (gold/agreement.json, written by scripts/gold-second.ts).
const AGREEMENT = loadAgreement();
const LABELLERS = agreementSentence(AGREEMENT);
const pct = (x: number) => `${Math.round(x * 100)}%`;

export const suite: Suite = {
  id: "match",
  title: "Combining existing visuals",
  about: "The asset-matching job a game runs after its spec is written: for each character, enemy, boss, item and weapon slot the model picks one asset from a shortlist of the hand-painted library. Run on six fixed games with images off and scored against a gold set of acceptable assets.",
  subjectKind: "text",
  defaultReps: 3,
  seeds: [],
  items: items(),
  metrics: METRICS,
  limits: [
    "Six games: the four hand-written fixtures and two generated specs copied from stored smoke results.",
    "The gold set was labelled by an agent reading the library's descriptions and tags, not by a person; only ids from each slot's shortlist were accepted, and slots with no acceptable candidate are left out of agreement.",
    "Both labellers are models: the first is an agent of the Claude family and the second is gpt-6.2-astra. A model is not ranked on a column scored against labels its own family wrote: the Claude models are not ranked on \"Gold agreement (first labeller)\" and the OpenAI models are not ranked on \"Second labeller agreement\". \"Both labellers agreement\" (only picks both accept) is the column every model is ranked on and the one the overview shows, with the caveat that each family wrote half of those labels.",
    LABELLERS,
    "The gold set was relabelled on 16 December 2026 after the art library grew (50 of its slots; 201 slots now). The ranked runs shown here were made on 14 December and are scored against the labels of that day (206 slots): no run has been made against the fresh labels yet, so the agreement numbers and the labellers' agreement quoted beside them are not from the same label set.",
    "The model is shown six candidates per slot; the job's own checks (figure fit, one sprite per named character) can overrule a pick, so agreement measures the job with this model, not the model alone.",
    "Three repetitions per game by default; agreement is a share over the labelled slots of each game whose shortlist is still the one they were labelled against (17 to 45 per game when labelled).",
  ],
  // Read once when a run starts: the labellers' agreement, and how many slots the library has made stale since labelling.
  get notes() {
    const stale = staleSentence(goldFreshness());
    return stale ? [LABELLERS, stale] : [LABELLERS];
  },
  concurrency: () => 2,
  async run(ctx, item, rep) {
    const game = matchGames().find((g) => g.id === item.id)!;
    const spec = game.spec;
    const gold = loadGold(item.id);
    const second = loadSecond(item.id);
    const pair = AGREEMENT?.games[item.id];
    const manifest = libraryManifest();
    const byId = new Map(manifest.assets.map((a) => [a.id, a]));
    const meter = new CostMeter();
    const { models, seen } = watchLabel(ctx.models(meter, { json: (req) => firstCandidates(req.user) }), LABEL, ctx.now);
    // Images off: the job makes no title card or custom sprite, so only the library is matched.
    const env = { ...ctx.env, PIPELINE_NO_IMAGES: "1" };
    const host: PipelineHost = {
      env, cdnBase: "", loadLibrary: async () => manifest,
      putAsset: async () => {
        throw new Error("the match suite generates no images");
      },
      progress: async () => {}, requestShots: async () => null,
    };
    const clock: Clock = { now: ctx.now, sleep: (ms) => new Promise((r) => setTimeout(r, ms)) };
    const run = {
      host, models, meter, clock, deadline: new Deadline(clock, 600_000, timeProfile(env).callScale), prompt: "", gameId: `eval-${item.id}`, seed: spec.meta.seed,
      axes: {}, preferences: [], timings: {}, notes: [] as string[], log: () => {}, progress: async () => {},
    } as unknown as Run;
    const job = new AssetJob(run);
    job.startEarly(spec);
    const { resolved } = await job.finish(spec);

    const asked: AskedLite[] = askedSlots(spec, manifest).map(({ need, candidates }) => ({ key: need.key, kind: need.kind, text: need.text, candidates: candidates.map((c) => c.asset.id) }));
    const baseline = resolveAssetsOffline(spec, manifest, "").slots;
    const modelSeconds = r4(seen.ms / 1000);
    const usd = meter.usd;
    const score = (picks: RawPick[], slots: typeof baseline) => scoreMatch({ asked, picks, slots, baseline, byId, gold });
    const base = score([], baseline).baselineAgreement;
    // Gold agreement of every labeller is scored only over slots whose label is still valid for this library.
    const cov = goldCoverage(gold, asked);
    const staleFlag: Record<string, string> = cov.stale.length ? { stale: `${cov.stale.length} of ${asked.length} slots left out of gold agreement: the art library changed since they were labelled` } : {};
    const common = { slots: asked.length, goldSlots: cov.fresh.length, staleSlots: cov.stale.length, goldCoverage: r4(cov.coverage), modelSeconds, dollars: Math.round(usd * 1e6) / 1e6, ...(base === undefined ? {} : { baselineAgreement: r4(base) }) };
    if (seen.req) await ctx.saveRaw(`${item.id}-${rep}.request.txt`, seen.req.user);
    if (!seen.req) return { ok: false, usd, metrics: { ...common, validIds: 0, schemaValid: 0 }, error: `the asset job did not ask the model: ${run.notes.join("; ") || "no slot had a choice"}` };
    if (seen.error || seen.reply === undefined) {
      // The job kept its offline picks: for this suite that is the model failing, not the harness.
      return { ok: false, usd, metrics: { ...common, validIds: 0, schemaValid: 0 }, flags: { fallback: "offline picks", ...staleFlag }, error: `model failed, offline picks used: ${seen.error ?? "no reply"}` };
    }
    await ctx.saveRaw(`${item.id}-${rep}.reply.json`, JSON.stringify(seen.reply, null, 1));
    const check = replyCheck(meter, LABEL, seen.reply, assetMatchSchema().json);
    const picks: RawPick[] = ((seen.reply as { picks?: RawPick[] }).picks ?? []).filter((p) => p && typeof p.slot === "string").map((p) => ({ slot: p.slot, asset: String(p.asset ?? "") }));
    const s = score(picks, resolved.slots);
    const sentKeys = [...seen.req.user.matchAll(/^## ([^:\s]+(?::[^:\s]+)*): /gm)].map((m) => m[1]!);
    const flags: Record<string, string> = {};
    if (pair) flags.labellers = `the two labellers share an acceptable asset on ${pct(pair.overlap)} of ${pair.slots} slots, kappa ${pair.kappa.toFixed(2)}`;
    Object.assign(flags, staleFlag);
    const againstSecond = second ? agreement(resolved.slots, second, cov.fresh) : undefined;
    const both = second ? agreement(resolved.slots, bothGold(gold, second), cov.fresh) : undefined;
    if (sentKeys.join(",") !== asked.map((a) => a.key).join(",")) flags.asked = `the job sent ${sentKeys.length} slots, the suite scored ${asked.length}`;
    const excerpt = asked.slice(0, 8).map((a) => {
      const id = resolved.slots[a.key]?.asset ?? "";
      const g = cov.fresh.includes(a) ? gold.slots[a.key]?.ok ?? [] : [];
      return `${a.key} -> ${id || "(none)"}${g.length ? (g.includes(id) ? " (gold)" : " (not gold)") : ""}`;
    }).join("\n");
    return {
      ok: true, usd,
      metrics: {
        ...common, validIds: r4(s.validIds), schemaValid: check.schemaValid, tagOverlap: r4(s.tagOverlap),
        duplicateSprites: s.duplicateSprites, eraMismatch: s.eraMismatch, mismatches: s.mismatches, changed: s.changed,
        ...(s.goldAgreement === undefined ? {} : { goldAgreement: r4(s.goldAgreement) }),
        ...(againstSecond === undefined ? {} : { goldAgreementSecond: r4(againstSecond) }),
        ...(both === undefined ? {} : { goldAgreementBoth: r4(both) }),
      },
      ...(Object.keys(flags).length ? { flags } : {}),
      excerpt,
    };
  },
};
