import { SIGNATURE_FLOOR, type BuiltWorld, type GameSpec, type Issue, type Site, type SignatureProof } from "@gen/spec";
import type { VerifyStage } from "../../pipeline";
import { dyn, issue, timed, worldFor } from "../shared";
import type { SiteRunner } from "./run";
import { passableWithout } from "./without";

export const HARD_TRIES = 6;

const requiredSites = (world: BuiltWorld): { area: string; site: Site }[] =>
  Object.entries(world.areas).flatMap(([area, a]) => (a.sites ?? []).filter((s) => s.required).map((site) => ({ area, site })));

export function proofOf(spec: GameSpec, world: BuiltWorld, runner: SiteRunner, seed: number): { proof: SignatureProof; open: string[] } {
  const all = requiredSites(world);
  const passed = [...runner.tries.values()].filter((t) => t.passed && !t.behind);
  const finale = all.filter((x) => x.site.role === "finale");
  const open = all.filter((x) => passableWithout(spec, world, x.area, x.site, seed)).map((x) => `${x.site.kind} (${x.site.id})`);
  const proof: SignatureProof = {
    uses: runner.uses, sites: all.length, passed: passed.length, regions: new Set(passed.map((t) => t.region)).size,
    finale: finale.length > 0 && finale.every((x) => passed.some((t) => t.id === x.site.id)),
    without: all.length === 0 ? "unrun" : open.length ? "passable" : "blocked",
  };
  return { proof, open };
}

export function proofIssues(spec: GameSpec, proof: SignatureProof, open: readonly string[], won: boolean): Issue[] {
  const out: Issue[] = [];
  const name = spec.signature!.name;
  const regions = Math.min(SIGNATURE_FLOOR.regions, spec.regions.length);
  if (open.length) out.push(issue("signature.bypass", "signature", `${open.join(", ")} can be passed without ${name}.`, "This is a generator fault, not a spec problem; report it with the seed."));
  if (!won) return out;
  if (proof.passed < SIGNATURE_FLOOR.sites || proof.regions < regions)
    out.push(issue("signature.floor", "signature", `The playthrough used ${name} at ${proof.passed} places in ${proof.regions} regions; it needs ${SIGNATURE_FLOOR.sites} places in ${regions}.`,
      "Put more regions on the way to the end of the main quest, so that the player passes through them."));
  if (!proof.finale) out.push(issue("signature.finale", "signature.finale", `The game was won without its ${spec.signature!.finale} finale.`));
  return out;
}

export const signatureStage: VerifyStage = {
  name: "signature",
  kind: "dynamic",
  skip: (ctx) => !ctx.spec.signature || !!ctx.spec.open,
  run(ctx) {
    timed(ctx, "signature", () => {
      const d = dyn(ctx);
      const runner = d.main?.bot.sites;
      if (!d.main || !runner) return;
      const { proof, open } = proofOf(ctx.spec, worldFor(ctx, d.main.seed), runner, d.main.seed);
      ctx.report.signature = proof;
      ctx.report.issues.push(...proofIssues(ctx.spec, proof, open, d.main.run.result.outcome === "won"));
    });
  },
};

export function hardSiteIssues(spec: GameSpec, runner: SiteRunner | null): Issue[] {
  if (!runner) return [];
  return [...runner.tries.values()].filter((t) => t.tries >= HARD_TRIES).map((t) =>
    issue("signature.hard", "signature", `The test player needed ${t.tries} tries at ${t.kind} in ${t.region}${t.passed ? "" : " and did not pass it"}${t.note ? `: ${t.note}` : ""}.`,
      `Raise signature.strength, or give ${spec.signature!.name} an easier limit.`));
}
