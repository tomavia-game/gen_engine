/**
 * A game published before the build learned that the place a story ends in must be locked
 * (open.finale_open, study round A finding 5) is verified again whenever its creator revises it.
 * The defect was in the game before the edit: the revision must not be refused for it. This takes a
 * stored generated game with that defect through what the revise job runs after its edit
 * (verifyAndRepair, then acceptRevision and diffSpecs), with models that always fail, so only code
 * repairs can act: the way in is locked behind the key the story hands out, the game is proven by
 * the bots, the revision is accepted, and the lock is named in what changed.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { staticCheck } from "@gen/verify";
import { decompile } from "../compile/decompile";
import { CostMeter } from "../providers/cost";
import type { Models } from "../providers/types";
import { acceptRevision } from "../revise/accept";
import { diffSpecs } from "../revise/diff";
import { Deadline, realClock } from "../util/clock"; // the deadline is far away on purpose: this test must not depend on how fast the machine is
import type { Run } from "./context";
import { verifyAndRepair } from "./repair";

const noModels = {
  json: async () => { throw new Error("no models in this test"); },
  vision: async () => { throw new Error("no models in this test"); },
  moderate: async () => { throw new Error("no models in this test"); },
  image: async () => { throw new Error("no models in this test"); },
  routing: () => ({ notes: [] }),
} as unknown as Models;

describe("a stored open world whose final place stood open, verified again as a revision does", () => {
  it("is repaired by code, proven, accepted, and the lock is named", async () => {
    const file = fileURLToPath(new URL("../../smoke-results/flesh-c/make_minecraft.json", import.meta.url));
    const j = JSON.parse(readFileSync(file, "utf8"));
    const before = parseSpec(j.spec ?? j.bundle?.spec ?? j);
    expect(staticCheck(before).issues.some((i) => i.code === "open.finale_open")).toBe(true);
    const d = decompile(before);
    const run = {
      host: { env: {} } as unknown as Run["host"], models: noModels, meter: new CostMeter(), clock: realClock, deadline: new Deadline(realClock, 3_600_000),
      prompt: "", gameId: "published-open", seed: before.meta.seed, axes: d.axes, preferences: [], log: () => {}, timings: {}, notes: [] as string[],
      progress: async () => {}, open: before.open!.family,
    } satisfies Run;
    const rr = await verifyAndRepair(run, { brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, ...(d.open ? { open: d.open } : {}) });
    const den = rr.spec.regions.flatMap((r) => r.connections.filter((c) => c.to === "moonmaws_den" && r.id !== "moonmaws_den"));
    expect(den.map((c) => c.gate)).toEqual([{ kind: "key", ref: "sun_cube", n: 1 }]);
    expect(rr.report.issues.filter((i) => i.severity === "error" && /^open\.(finale_open|key_opens_nothing|win_not_finale)$/.test(i.code))).toEqual([]);
    // Every story mission and the finale the game had are still there.
    const story = (s: typeof before) => s.quests.filter((q) => q.mission && (q.mission.kind === "story" || q.mission.kind === "finale")).map((q) => q.id);
    expect(story(rr.spec)).toEqual(story(before));
    const verdict = acceptRevision({ before, written: before, after: rr.spec, report: rr.report, ladder: rr.ladder, areas: [] });
    expect(verdict, JSON.stringify(verdict)).toMatchObject({ ok: true });
    expect(diffSpecs(before, rr.spec).some((l) => /is locked now: you need /.test(l))).toBe(true);
  }, 600_000);
});
