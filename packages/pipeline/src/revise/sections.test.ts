/**
 * The section path (revise/edit.ts) on requests that change structure: removals, the fleshed-out
 * parts of open worlds, failed calls, and how much each call is sent.
 */
import { describe, expect, it, vi } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import { runRevisionDetailed } from "./run";
import { reviseSetup, settle, triageOut, type EditAnswer } from "./testkit";
import { build, type RepairResult } from "../stages/repair";
import { COULD_NOT_FINISH } from "./direct";

vi.setConfig({ testTimeout: 300_000 });

const ember = settle(FIXTURES.side_emberwake!);
const salt = settle(FIXTURES.open_saltmarrow!);
const vale = settle(FIXTURES.open_sundered_vale!);

/** Verification that only compiles (no playtests), for paths whose playtests other tests cover. */
const staticVerify = async (run: Parameters<typeof build>[0], sections: Parameters<typeof build>[1]): Promise<RepairResult> => {
  const spec = build(run, sections).spec;
  return {
    spec, sections, rounds: 0, degraded: [], compileRepairs: [], changes: [],
    report: { ok: true, issues: [], playtests: [{ seed: 1, outcome: "won", seconds: 60, kills: 0, damageTaken: 0, questsDone: spec.quests.map((q) => q.id), regionsVisited: spec.regions.map((r) => r.id), bossFights: {} } as never], balance: {}, checklist: [], ms: 0 },
    ladder: { path: "first", fullRuns: 1, seeds: [], fixes: [], codes: [], runs: [], steps: [], cut: [], authoredRegions: spec.regions.length },
  };
};

async function revise(spec: GameSpec, prompt: string, tri: Parameters<typeof reviseSetup>[2], edits: Record<string, EditAnswer> = {}, o: { verify?: typeof staticVerify; fail?: string[] } = {}) {
  const s = reviseSetup(spec, prompt, tri, edits, { ...(o.fail ? { fail: o.fail } : {}) });
  const frozen = JSON.stringify(s.input.bundle);
  const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, ...(o.verify ? { verify: o.verify as never } : {}) });
  return { ...r, ...s, frozen };
}
const calls = (c: string[]) => c.filter((x) => x.startsWith("revise_") && x !== "revise_triage");

describe("removals (never a broken game)", () => {
  it("removing a region, proved by real verification: published with a line saying so, or unproven with a plain reason", async () => {
    const r = await revise(ember, "Remove the Frozen Stair", triageOut({ areas: ["places"], concerns: ["frozen_stair"] }), {
      revise_skeleton_regions: () => ({ regions: [], start: undefined, remove: ["frozen_stair"] }),
    });
    expect(calls(r.models.calls)).toContain("revise_skeleton_regions");
    if (r.output.outcome === "published") {
      expect(r.output.bundle!.spec.regions.map((x) => x.id)).not.toContain("frozen_stair");
      expect(r.output.changes.join(" ")).toMatch(/Removed .*Frozen Stair/);
    } else {
      expect(r.output.outcome).toBe("unproven");
      expect(r.output.reason).toMatch(/unchanged/);
      // Said as what it is, not as a change elsewhere (the fake repair puts the region back).
      expect(r.output.reason).toMatch(/could not remove The Frozen Stair|could not be finished|would have lost/);
      expect(r.output.bundle).toBeUndefined();
      expect(JSON.stringify(r.input.bundle)).toBe(r.frozen);
    }
    console.log(`remove the Frozen Stair: ${r.output.outcome} ${r.output.reason ?? r.output.changes.join(" | ")} ${JSON.stringify(r.debug.outside)} removed ${JSON.stringify(r.debug.edit?.removed)} ignored ${JSON.stringify(r.debug.edit?.ignored)}`);
  });

  it("a stray removal outside the request's areas is ignored (an enemies edit cannot drop a region or a main quest)", async () => {
    const main = ember.quests.find((q) => q.main)!;
    const r = await revise(ember, "Add a frost wolf enemy", triageOut({ areas: ["enemies"], adds: true }), {
      revise_skeleton_fighters: () => ({ enemies: [{ id: "frost_wolf", name: "Frost Wolf", archetype: "charger", lookTags: "grey wolf", toughness: 2, speed: 3, power: 2, aggression: 3, element: "ice", flying: false, minion: "", drops: [] }], remove: ["summit", main.id] }),
      revise_encounters: () => ({ bosses: [], regions: [], remove: ["frozen_stair"] }),
    }, { verify: staticVerify });
    expect(r.output.outcome).toBe("published");
    expect(r.debug.edit!.ignored.sort()).toEqual(["frozen_stair", main.id, "summit"].sort());
    const spec = r.output.bundle!.spec;
    expect(spec.regions.map((x) => x.id)).toEqual(ember.regions.map((x) => x.id));
    expect(spec.quests.map((q) => q.id)).toContain(main.id);
  });

  it("removing what the game is won by is answered at once, with suggestions and no rewrite", async () => {
    for (const ask of ["Remove the Rime Warden", "Delete Beacon Summit"]) {
      const r = await revise(ember, ask, triageOut({ areas: ["enemies", "places"] }));
      expect(r.output.outcome).toBe("unsupported");
      expect(r.output.reason).toMatch(/needed to win the game/);
      expect(r.output.suggestions!.length).toBeGreaterThan(0);
      expect(calls(r.models.calls)).toEqual([]);
    }
    // A rewrite that drops it anyway (the request did not name it) is answered the same way.
    const r = await revise(ember, "Make the last part shorter", triageOut({ areas: ["places"] }), {
      revise_skeleton_regions: () => ({ regions: [], remove: ["summit"] }),
    }, { verify: staticVerify });
    expect(r.output.outcome).toBe("unsupported");
  });
});

describe("a failed edit call", () => {
  it("ends the revision: half a request is never published", async () => {
    const r = await revise(ember, "Add a frost wolf enemy to the Pinewood", triageOut({ areas: ["enemies"], adds: true, concerns: ["pinewood"] }), {
      revise_skeleton_fighters: () => ({ enemies: [{ id: "frost_wolf", name: "Frost Wolf", archetype: "charger", lookTags: "grey wolf", toughness: 2, speed: 3, power: 2, aggression: 3, element: "ice", flying: false, minion: "", drops: [] }] }),
    }, { verify: staticVerify, fail: ["revise_encounters"] });
    expect(r.output.outcome).toBe("unproven");
    expect(r.output.reason).toBe(COULD_NOT_FINISH);
    expect(r.output.bundle).toBeUndefined();
    expect(JSON.stringify(r.input.bundle)).toBe(r.frozen);
  });

  it("a direct text call that fails ends it the same way", async () => {
    const r = await revise(ember, "Reword the goal", triageOut({ areas: ["text"] }), {}, { fail: ["revise_text"] });
    expect(r.output.outcome).toBe("unproven");
    expect(r.output.reason).toBe(COULD_NOT_FINISH);
  });
});

describe("the fleshed-out parts of open worlds", () => {
  it("open_sundered_vale: adds an animal and changes one (wild: creatures)", async () => {
    const r = await revise(vale, "Add a snow hare to hunt, and make the red deer more common", triageOut({ areas: ["enemies"], adds: true, concerns: ["red_deer"] }), {
      revise_wild: (cur) => ({
        creatures: [
          ...(cur.creatures as { id: string; abundance: number }[]).filter((c) => c.id === "red_deer").map((c) => ({ ...c, abundance: 5 })),
          { id: "snow_hare", name: "Snow Hare", kind: "prey", lookTags: "small white hare", region: "", abundance: 3, hp: 1, drops: [{ item: "raw_venison", n: 1 }], food: "", gives: "", night: false },
        ],
      }),
    }, { verify: staticVerify });
    expect(calls(r.models.calls)).toContain("revise_wild");
    // Only the concerned animal was sent in full; the others as a listing.
    const req = r.models.requests.find((q) => q.label === "revise_wild")!;
    expect(req.user).toMatch(/Other entries of this part/);
    expect(req.user).toMatch(/fox_pup \(Fox Pup\)/);
    expect(r.output.outcome).toBe("published");
    const spec = r.output.bundle!.spec;
    expect(spec.creatures!.map((c) => c.name)).toContain("Snow Hare");
    expect(spec.creatures!.find((c) => c.id === "red_deer")!.abundance).toBeGreaterThan(vale.creatures!.find((c) => c.id === "red_deer")!.abundance);
    expect(spec.creatures!.filter((c) => c.id !== "red_deer" && c.name !== "Snow Hare")).toEqual(vale.creatures!.filter((c) => c.id !== "red_deer"));
    expect(r.output.changes.join(" ")).toMatch(/animal/);
  });

  it("open_saltmarrow: changes a side job (streets: jobs)", async () => {
    const r = await revise(salt, "The Parcel Run should pay more", triageOut({ areas: ["missions"], concerns: ["parcels"] }), {
      revise_streets: (cur) => ({ jobs: (cur.jobs as { id: string; pay: number }[]).filter((j) => j.id === "parcels").map((j) => ({ ...j, pay: 4 })) }),
    }, { verify: staticVerify });
    expect(calls(r.models.calls)).toContain("revise_streets");
    // Only parts that hold the side job or refer to it are sent anything (a mission whose stage is the job).
    expect(calls(r.models.calls).every((c) => ["revise_streets", "revise_missions", "revise_narrative"].includes(c))).toBe(true);
    expect(r.output.outcome).toBe("published");
    const spec = r.output.bundle!.spec;
    expect(spec.jobs!.find((j) => j.id === "parcels")!.pay).toBeGreaterThan(salt.jobs!.find((j) => j.id === "parcels")!.pay);
    expect(spec.jobs!.filter((j) => j.id !== "parcels")).toEqual(salt.jobs!.filter((j) => j.id !== "parcels"));
  });
});
