/**
 * A dry run's stand-in for a generated game: a reference fixture plays the generated spec, art is
 * resolved for it by the pipeline's real offline search, and the pipeline's report and debug are
 * a fixed fake. Every spec- and world-derived number is then computed by the same code a real run
 * uses, so the dry run tests the measurements, not just the plumbing. No model is called.
 */
import type { GameSpec, PipelineOutput, VerifyReport } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import type { PipelineDebug } from "@gen/pipeline";
import type { CallRecord } from "@gen/pipeline/providers/cost";
import { decompile } from "@gen/pipeline/compile/decompile";
import { resolveAssetsOffline } from "@gen/pipeline/assets/offline";
import { LIBRARY_BASE, loadManifest } from "./host";
import { SEED, type GamePrompt } from "./prompts";
import { rawFromOutput, type GameRaw } from "./raw";

const usage = (tokensIn: number, tokensOut: number) => ({ tokensIn, tokensOut, cachedIn: 0, cacheWrite: 0, images: 0 });

/** A fixed set of calls with one slip, one failed call that is retried and one truncated reply. Free: a dry run spends nothing. */
export const DRY_CALLS: CallRecord[] = [
  { label: "intake", model: "dry:small", kind: "text", usage: usage(1200, 300), usd: 0, ms: 2000, ok: true, stop: "end_turn" },
  { label: "brief", model: "dry:top", kind: "text", usage: usage(6000, 2500), usd: 0, ms: 30000, ok: true, stop: "end_turn" },
  { label: "skeleton_world", model: "dry:mid", kind: "text", usage: usage(9000, 0), usd: 0, ms: 40000, ok: false, note: "Unexpected token } in JSON at position 812" },
  { label: "skeleton_world", model: "dry:mid", kind: "text", usage: usage(9000, 4000), usd: 0, ms: 38000, ok: true, stop: "end_turn" },
  { label: "narrative", model: "dry:mid", kind: "text", usage: usage(7000, 8000), usd: 0, ms: 45000, ok: true, stop: "max_tokens" },
];

export const DRY_NOTES = [
  'dry:mid: tables reply did not match the "tables" schema (2 problems: /shops/0/items: required; /loot: expected array); asked again with them listed',
  "comprehension: pass",
];

export async function dryRaw(p: GamePrompt, repo: string): Promise<GameRaw> {
  const fixture = FIXTURES[p.fixture]!;
  const spec: GameSpec = { ...fixture, meta: { ...fixture.meta, seed: SEED } };
  const { axes: _axes, ...sections } = decompile(spec);
  const assets = resolveAssetsOffline(spec, await loadManifest(repo), LIBRARY_BASE);
  const report: VerifyReport = {
    ok: true,
    issues: [
      { code: "text.wordy", severity: "warn", path: "quests[0].stages[0].text", message: "dry" },
      { code: "playtest.softlock", severity: "error", path: "regions[0]", message: "dry", fixed: true },
      { code: "pipeline.note", severity: "info", path: "", message: "dry" },
    ],
    playtests: [],
    balance: {},
    checklist: [{ id: "has_boss", pass: true, note: "" }, { id: "min_npcs", pass: true, note: "" }, { id: "has_shop", pass: false, note: "" }],
    ms: 0,
  };
  // The creator's change line, as the pipeline writes it both in output.changes and as a "changed: " note.
  const change = spec.regions.length > 1 ? `the way into ${spec.regions[1]!.name} no longer needs a key` : "nothing";
  const output: PipelineOutput = { bundle: { spec, assets, balance: {} }, report, cost: { usd: 0, tokensIn: 0, tokensOut: 0, images: 0 }, changes: [change] };
  const debug = {
    timings: {}, routing: { notes: [] }, breakdown: {}, visual: { skipped: "dry run" }, worldSlots: "worldgen",
    notes: [
      "rules stage failed; code defaults used",
      `changed: ${change}`,
      "visual check skipped: no screenshots",
    ],
    sections,
    totalMs: 150_000,
    repair: {
      rounds: 0,
      degraded: ["side quest dry_errand: its reward item was never placed; removed"],
      compileRepairs: ["text template: quests[0].stages[1].text: stage line from its objective"],
      ladder: {
        path: "simplified", fullRuns: 3, seeds: [9153], fixes: ["seed: another world seed (9153)", "trim: the side quest dry_trial was cut"],
        codes: ["playtest.softlock", "text.wordy"],
        runs: [
          "first: 12.0s, playtests softlock/won, fail: playtest.softlock The mid-skill bot got stuck at x 4 | world.jump_too_far A jump of 7 tiles",
          "seed: 11.0s, playtests softlock, fail: playtest.softlock stuck again",
          "trim: 10.0s, playtests won/won, pass",
        ],
        steps: ["trim"], cut: ["the side quest dry_trial was cut", "2 chests in dry_cellar were left out"], authoredRegions: spec.regions.length,
      },
    },
    text: { issuesBefore: ["text.no_verb quests[1].stages[0].text", "text.wordy quests[2].stages[1].text", "text.no_verb quests[3].stages[0].text"], issuesAfter: ["text.wordy quests[2].stages[1].text"], comprehension: [{ label: "first", pass: false }, { label: "after_repair", pass: true }], rewritten: 2, fallback: false },
  } as unknown as PipelineDebug;
  return rawFromOutput(
    { prompt: p.prompt, answers: p.answers, seed: SEED, seconds: 0, usd: 0, calls: DRY_CALLS, meterNotes: DRY_NOTES },
    output,
    debug,
  );
}
