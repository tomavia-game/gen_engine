/**
 * The open-world ladder never plays the same game twice (sky-shepherd job, 2026-12-14: "clean: gate on gale_peaks
 * -> storm_crown removed", then "finale: ... the way in is shut behind the flag storm_crown_open", five times, six
 * full runs, nothing else tried). The loop is reproduced here with its two halves held in place by stand-ins, so
 * that only the ladder's record of the games it played can break it: a check that keeps finding the finale's flag
 * gate unsatisfiable (the verify stand-in), a clean-up that removes that gate (the codeConsistency stand-in) and
 * finale rules that put it back (the settleFinale stand-in, as before the seal was proved). A step that leads back
 * to a game already played is answered with the next rung, and the job fails honestly with open.unproven.
 */
import { describe, expect, it, vi } from "vitest";
import { parseSpec, type GameSpec, type Issue, type VerifyReport } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { decompile } from "../compile/decompile";
import { CostMeter } from "../providers/cost";
import { Deadline, realClock } from "../util/clock";
import type { Run } from "./context";
import type { Models } from "../providers/types";

const FROM = "glass_mile";
const INTO = "nightjar_tower";
const played: string[] = [];

const wayOf = (s: GameSpec) => {
  const ri = s.regions.findIndex((r) => r.id === FROM);
  const ci = s.regions[ri]?.connections.findIndex((c) => c.to === INTO) ?? -1;
  return { ri, ci, c: ci >= 0 ? s.regions[ri]!.connections[ci]! : undefined };
};

vi.mock("../compile/open/seals", async (orig) => {
  const real = await orig<typeof import("../compile/open/seals")>();
  return {
    ...real,
    // The finale rules as they behaved in the job: the flag gate goes back on the way in, every time.
    settleFinale: (s: GameSpec, o: { plain?: boolean } = {}) => {
      const changes = real.settleFinale(s, o);
      const { c } = wayOf(s);
      if (c && !(c.gate?.kind === "flag" && c.gate.ref === "tower_open")) {
        c.gate = { kind: "flag", ref: "tower_open", n: 1 };
        changes.push(`open world: ${INTO}, where the story ends, was open from the start; the way in is shut behind the flag tower_open a story mission sets`);
      }
      return changes;
    },
  };
});

vi.mock("./consistency", async (orig) => {
  const real = await orig<typeof import("./consistency")>();
  return {
    ...real,
    // The clean-up as it behaved in the job: the gate the check calls unsatisfiable is removed.
    codeConsistency: (spec: GameSpec) => {
      const r = real.codeConsistency(spec);
      const s: GameSpec = JSON.parse(JSON.stringify(r.spec));
      const { c } = wayOf(s);
      if (!c?.gate) return r;
      delete c.gate;
      return { spec: parseSpec(s), changes: [...r.changes, `gate on ${FROM} -> ${INTO} removed`] };
    },
  };
});

vi.mock("../adapters/verify", async (orig) => {
  const real = await orig<typeof import("../adapters/verify")>();
  const { specHash } = await import("./repair");
  return {
    ...real,
    runVerify: async (spec: GameSpec, opts: { staticOnly?: boolean } = {}) => {
      const r = await real.runVerify(spec, { staticOnly: true });
      if (opts.staticOnly) return r;
      played.push(specHash(spec));
      const { ri, ci, c } = wayOf(r.spec);
      // The check that kept finding the flag gate unsatisfiable (in the job: the mission setting it never finished).
      const stuck: Issue[] = c?.gate?.kind === "flag"
        ? [{ code: "progress.gate_unsatisfiable", severity: "error", path: `regions[${ri}].connections[${ci}].gate`, message: "The flag gate (tower_open) can never be opened." }]
        : [];
      const report: VerifyReport = { ...r.report, issues: [...r.report.issues, ...stuck], playtests: [] };
      return { spec: r.spec, report };
    },
  };
});

const { verifyAndRepair } = await import("./repair");

const noModels = {
  json: async () => { throw new Error("no models in this test"); },
  vision: async () => { throw new Error("no models in this test"); },
  moderate: async () => { throw new Error("no models in this test"); },
  image: async () => { throw new Error("no models in this test"); },
  routing: () => ({ notes: [] }),
} as unknown as Models;

describe("the open ladder's record of the games it played", () => {
  it("answers a step that leads back to a game already played with another rung, and fails honestly with open.unproven", async () => {
    const spec = parseSpec(OPEN_FIXTURES.open_saltmarrow!);
    const d = decompile(spec);
    const run = {
      host: { env: {} } as Run["host"], models: noModels, meter: new CostMeter(), clock: realClock, deadline: new Deadline(realClock, 1_200_000),
      prompt: "", gameId: "loop", seed: spec.meta.seed, axes: d.axes, preferences: [], log: () => {}, timings: {}, notes: [] as string[],
      progress: async () => {}, open: spec.open!.family,
    } satisfies Run;
    const err = await verifyAndRepair(run, { brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, ...(d.open ? { open: d.open } : {}) })
      .then(() => null, (e: unknown) => e as Error & { detail?: { code?: string; reason?: string; ladder?: { fixes: string[] } } });
    expect(err).not.toBeNull();
    // No game was played twice.
    expect(played.length).toBeGreaterThan(1);
    expect(new Set(played).size).toBe(played.length);
    expect(err!.detail?.code).toBe("open.unproven");
    expect(err!.message).toBe(err!.detail?.reason);
    expect(err!.message).toMatch(/^We could not make .+ playable.*, so we stopped instead of publishing a game that cannot be finished\.$/);
  }, 600_000);
});
