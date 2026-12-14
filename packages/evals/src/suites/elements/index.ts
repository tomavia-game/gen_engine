/**
 * Combining gameplay elements: `scripts/elements.ts pick` as a suite. The pipeline's own encounters
 * request with elements on (system, the element shortlist as context, user, schema, as stages/fill.ts
 * sends it) is answered by the model under test, compiled with the game's stored sections, and the
 * game is verified with playtests. A control game (the same answer with the library picks removed)
 * tells a failure the picks caused from one the rest of the answer caused.
 *
 * Reimplemented from the script, which exports nothing: the game list (fixtures through decompile,
 * stored games from files), the request and the compile call, a few lines each.
 */
import type { GameSpec, VerifyReport } from "@gen/spec";
import { CostMeter } from "@gen/pipeline";
import { encountersSchema, type BriefOut, type EncountersOut } from "@gen/pipeline/authoring/schemas";
import { compile, type CompileResult } from "@gen/pipeline/compile/compile";
import { isLibraryBehavior } from "@gen/pipeline/compile/elements";
import { encountersElements } from "@gen/pipeline/elements/prompt";
import { encountersSystem, encountersUser } from "@gen/pipeline/prompts/stages";
import { timeProfile } from "@gen/pipeline/providers/router";
import { idPlan } from "@gen/pipeline/stages/design";
import { behaviorElementById } from "@gen/design";
import type { Suite } from "../../suite";
import { replyCheck } from "../match/reply";
import { METRICS } from "./metrics";
import { elementsGames, type ElementsGame } from "./games";
import { enemyFor, isPick, scorePicks, withoutPicks } from "./score";

const LABEL = "encounters";
/** The compile seed scripts/elements.ts uses. */
const SEED = 7;

export type VerifyFn = (spec: GameSpec) => Promise<{ spec: GameSpec; report: VerifyReport }>;

/** The request exactly as the pipeline sends it with elements on. */
export function request(g: ElementsGame) {
  const brief = g.sections.brief as BriefOut;
  const context = encountersElements(g.axes, brief);
  return {
    system: encountersSystem(g.axes.view, false),
    context,
    user: encountersUser(JSON.stringify(brief), idPlan(brief)),
    offered: [...context.matchAll(/^- ([a-z0-9_]+) \(/gm)].map((m) => m[1]!),
  };
}

/** The fake model of a dry run: the game's own encounters plus one valid pick, the first offered element that fits one of its enemies. */
export function dryReply(g: ElementsGame): EncountersOut {
  const base = g.dryEncounters;
  const plain = compile({ seed: SEED, axes: g.axes, ...g.sections, encounters: base, elements: true }).spec;
  for (const id of request(g).offered) {
    const el = behaviorElementById(id);
    const host = el && plain.enemies.find((e) => el.archetypes.includes(e.archetype));
    if (el && host) return { ...base, behaviors: [{ id, enemy: host.id, states: [] }] };
  }
  return base;
}

const failed = (report: VerifyReport) => report.issues.filter((x) => x.severity === "error" && !x.fixed).map((x) => x.code);

export function makeSuite(deps: { verify: VerifyFn }): Suite {
  return {
    id: "elements",
    title: "Combining gameplay elements",
    about: "The encounters request a game sends with the gameplay-element library on: the model sees six proven enemy behaviours that suit the game and may put one or two on its enemies. Its answer is compiled with the game's other sections and the game is played by the verifier's bots.",
    subjectKind: "text",
    defaultReps: 3,
    seeds: [SEED],
    items: elementsGames().map((g) => {
      const r = request(g);
      return { id: g.id, label: g.label, input: [r.system, r.context, r.user, JSON.stringify(encountersSchema(false).json)].join("\n") };
    }),
    metrics: METRICS,
    limits: [
      "Four games (two hand-written fixtures and two stored generated games) with three repetitions each by default.",
      "Verification plays whole games with bots and has causes of failure other than the elements; the control game (the same answer without its picks) separates them, and only a failure the control does not share counts as unproven.",
      "The stored games' axes are rebuilt from their specs (the stored results keep only the chosen options), so the element shortlist may differ slightly from the one the original run saw.",
      "Both stored games are top view: of the stored regional games whose own encounters were tried, only two top-view ones verify without the pipeline's repair pass, which this suite does not run.",
      "Picking no element is allowed by the prompt; those repetitions report no pick shares.",
    ],
    concurrency: () => 1,
    async run(ctx, item, rep) {
      const g = elementsGames().find((x) => x.id === item.id)!;
      const r = request(g);
      const meter = new CostMeter();
      const models = ctx.models(meter, { json: () => dryReply(g) });
      const schema = encountersSchema(false).json;
      const t0 = ctx.now();
      let reply: EncountersOut | undefined;
      let error: string | undefined;
      try {
        reply = await models.json<EncountersOut>({
          role: "mid", label: LABEL, system: r.system, ...(r.context ? { context: r.context } : {}), user: r.user,
          schema, schemaName: "encounters", effort: "low", maxTokens: 12_000, timeoutMs: Math.round(240_000 * timeProfile(ctx.env).callScale),
        });
      } catch (err) {
        error = String((err as Error)?.message ?? err).slice(0, 400);
      }
      const genSeconds = Math.round((ctx.now() - t0) / 10) / 100;
      const usd = meter.usd;
      const common = { genSeconds, dollars: Math.round(usd * 1e6) / 1e6, offered: r.offered.length };
      if (error || !reply || typeof reply !== "object") {
        return { ok: false, usd, metrics: { ...common, schemaValid: 0, validPicks: 0, verified: 0 }, error: `model failed: ${error ?? "no reply"}` };
      }
      await ctx.saveRaw(`${item.id}-${rep}.encounters.json`, JSON.stringify(reply, null, 1));
      const check = replyCheck(meter, LABEL, reply, schema);
      let picked: CompileResult;
      let control: CompileResult;
      try {
        picked = compile({ seed: SEED, axes: g.axes, ...g.sections, encounters: reply, elements: true });
        control = compile({ seed: SEED, axes: g.axes, ...g.sections, encounters: withoutPicks(reply), elements: true });
      } catch (err) {
        return { ok: false, usd, metrics: { ...common, schemaValid: check.schemaValid, validPicks: 0, verified: 0 }, error: `compile failed on the reply: ${String((err as Error)?.message ?? err).slice(0, 300)}` };
      }
      const s = scorePicks(reply, picked.spec, control.spec, g.axes.view);
      const v = await deps.verify(picked.spec);
      const verified = v.report.ok ? 1 : 0;
      // The control differs only when a pick survived compile; otherwise it is the same game.
      const cv = s.kept ? ((await deps.verify(control.spec)).report.ok ? 1 : 0) : verified;
      const proven = verified ? v.spec.behaviors.filter(isLibraryBehavior).length : 0;
      const picks = (reply.behaviors ?? []).filter(isPick);
      const excerpt = [
        `offered: ${r.offered.join(", ")}`,
        ...picks.map((p) => `picked ${p.id} on ${p.enemy}${enemyFor(p.enemy, control.spec.enemies) ? ` (${enemyFor(p.enemy, control.spec.enemies)!.archetype})` : " (no such enemy)"}`),
        `verified: ${verified ? "yes" : "no"}; control: ${cv ? "yes" : "no"}`,
      ].join("\n");
      const dropped = picked.repairs.filter((x) => /^behaviour /.test(x));
      const tallies: Record<string, Record<string, number>> = {};
      for (const code of failed(v.report)) (tallies.verifyErrors ??= {})[code] = (tallies.verifyErrors[code] ?? 0) + 1;
      for (const d of dropped) {
        const why = d.replace(/^behaviour [^:]+: /, "").replace(/"[^"]*"/g, "…").replace(/\b[a-z0-9]+(_[a-z0-9]+)+\b/g, "…");
        (tallies.dropped ??= {})[why] = (tallies.dropped[why] ?? 0) + 1;
      }
      return {
        ok: true, usd,
        metrics: {
          ...common, schemaValid: check.schemaValid, picks: s.picks, customBehaviors: s.customBehaviors,
          ...(s.validPicks === undefined ? {} : { validPicks: s.validPicks, archetypeFit: s.archetypeFit!, picksKept: s.picksKept! }),
          verified, controlVerified: cv, unproven: !verified && cv ? 1 : 0, picksProven: proven,
        },
        flags: { verify: verified ? "passed" : "failed", control: cv ? "passed" : "failed", playtests: v.report.playtests.map((p) => p.outcome).join(",") || "none" },
        ...(Object.keys(tallies).length ? { tallies } : {}),
        excerpt,
      };
    },
  };
}

/** The suite with the product's verifier (playtests included). Loaded lazily: the verifier pulls in the sim and the bots. */
export const suite: Suite = makeSuite({
  verify: async (spec) => (await import("@gen/pipeline/adapters/verify")).runVerify(spec),
});
