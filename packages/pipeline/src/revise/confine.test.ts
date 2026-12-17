/** A revision changes only what its areas cover (confine.ts), and run.ts does not publish one that does not. */
import { describe, expect, it, vi } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import { areasOfPath, confineCheck, diffById } from "./confine";
import { runRevisionDetailed } from "./run";
import { reviseSetup, settle, triageOut } from "./testkit";
import { build, type RepairResult } from "../stages/repair";

vi.setConfig({ testTimeout: 240_000 });

const ember = FIXTURES.side_emberwake!;
const edit = (f: (s: GameSpec) => void): GameSpec => {
  const s = structuredClone(ember);
  f(s);
  return s;
};

describe("confineCheck", () => {
  it("matches table entries by id, so removing one does not make the rest differ", () => {
    const after = edit((s) => s.quests.splice(0, 1));
    expect(diffById(ember, after).map((d) => d.path)).toEqual([`quests{${ember.quests[0]!.id}}`]);
  });

  it("maps paths to areas", () => {
    expect(areasOfPath("bosses{x}.toughness")).toEqual(expect.arrayContaining(["balance", "enemies"]));
    expect(areasOfPath("npcs{x}.name")).toContain("text");
    expect(areasOfPath("regions{x}.palette")).toContain("look");
    expect(areasOfPath("regions{x}.layout")).toEqual(["places"]);
    expect(areasOfPath("enemies{x}.look.asset")).toBe("any");
  });

  it("a character the edit changed brings its own conversation along; an untouched character's talk does not (GitHub #264)", () => {
    const keeper = ember.npcs.find((n) => n.dialogue && ember.dialogues.some((d) => d.id === n.dialogue && d.nodes.length > 0))!;
    const grow = (s: GameSpec, talk: string) => {
      const d = s.dialogues.find((x) => x.id === talk)!;
      d.nodes.push({ ...structuredClone(d.nodes[0]!), id: "new_goods", text: "I have something new for you." });
    };
    // The keeper sells one more thing and says so: items is the area, the new node of the keeper's talk follows.
    const sold = edit((s) => {
      const n = s.npcs.find((x) => x.id === keeper.id)!;
      n.shop = [...(n.shop ?? []), { item: s.items[0]!.id, price: 5 }];
      grow(s, keeper.dialogue);
    });
    expect(confineCheck(ember, sold, ["items"]).outside.map((o) => o.path).filter((p) => p.startsWith("dialogues"))).toEqual([]);
    // The same new node with the character's record untouched is outside.
    const stray = edit((s) => grow(s, keeper.dialogue));
    expect(confineCheck(ember, stray, ["items"]).outside.some((o) => o.path.startsWith(`dialogues{${keeper.dialogue}}`))).toBe(true);
  });

  it("refuses a change outside the areas, allows what follows from a touched thing", () => {
    // A text revision that also re-laid a region: outside.
    const relaid = edit((s) => { s.regions[0]!.layout = s.regions[0]!.layout === "side_linear" ? "side_vertical" : "side_linear"; s.text.goal = "New goal."; });
    const c = confineCheck(ember, relaid, ["text"]);
    expect(c.ok).toBe(false);
    expect(c.outside.map((o) => o.path)).toEqual([`regions{${ember.regions[0]!.id}}.layout`]);
    // An enemy added and put in a region's mix: the mix change follows from the new enemy.
    const added = edit((s) => {
      s.enemies.push({ ...s.enemies[0]!, id: "frost_wolf", name: "Frost Wolf" });
      s.regions[0]!.enemies.push({ enemy: "frost_wolf", weight: 1 });
    });
    expect(confineCheck(ember, added, ["enemies"]).ok).toBe(true);
    // A rename: a quest's stage line that says the new name follows from it (missions are not touched).
    const npc = ember.npcs[0]!;
    const renamed = edit((s) => {
      s.npcs[0]!.name = "Granny Wren";
      s.quests[0]!.stages[0]!.text = `Talk to Granny Wren`;
    });
    expect(confineCheck(ember, renamed, ["text"]).ok).toBe(true);
    void npc;
  });
});

describe("run.ts does not publish a change outside the request", () => {
  it("a repair that also changes a quest's steps, on an enemies request: unproven, game unchanged", async () => {
    const spec = settle(ember);
    const s = reviseSetup(spec, "Add a frost wolf enemy", triageOut({ areas: ["enemies"], adds: true }), {
      revise_skeleton_fighters: () => ({ enemies: [{ id: "frost_wolf", name: "Frost Wolf", archetype: "charger", lookTags: "grey wolf", toughness: 2, speed: 3, power: 2, aggression: 3, element: "ice", flying: false, minion: "", drops: [] }] }),
    });
    // Verification whose "repair" also rewrote what a quest asks for.
    const verify = async (run: Parameters<typeof build>[0], sections: Parameters<typeof build>[1]): Promise<RepairResult> => {
      const out = build(run, sections).spec;
      const q = out.quests.find((x) => x.stages.some((st) => st.objective.n > 0))!;
      const st = q.stages.find((x) => x.objective.n > 0)!;
      st.objective = { ...st.objective, n: st.objective.n + 1 };
      return {
        spec: out, sections, rounds: 0, degraded: [], compileRepairs: [], changes: [],
        report: { ok: true, issues: [], playtests: [{ seed: 1, outcome: "won", seconds: 60, kills: 0, damageTaken: 0, questsDone: out.quests.map((x) => x.id), regionsVisited: out.regions.map((r) => r.id), bossFights: {} } as never], balance: {}, checklist: [], ms: 0 },
        ladder: { path: "first", fullRuns: 1, seeds: [], fixes: [], codes: [], runs: [], steps: [], cut: [], authoredRegions: out.regions.length },
      };
    };
    const frozen = JSON.stringify(s.input.bundle);
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, verify: verify as never });
    expect(r.output.outcome).toBe("unproven");
    expect(r.output.reason).toMatch(/did not ask about/);
    expect(r.debug.outside!.some((o) => o.path.startsWith("quests{"))).toBe(true);
    expect(JSON.stringify(s.input.bundle)).toBe(frozen);
  });

  it("when what strayed is the repair ladder's own work on the rebuilt game, the outcome is one that is not counted", async () => {
    const ember = FIXTURES.side_emberwake!;
    const s = reviseSetup(settle(ember), "Add a frost wolf enemy", triageOut({ areas: ["enemies"], adds: true }), {
      revise_skeleton_fighters: () => ({ enemies: [{ id: "frost_wolf", name: "Frost Wolf", archetype: "charger", lookTags: "grey wolf", toughness: 2, speed: 3, power: 2, aggression: 3, element: "ice", flying: false, minion: "", drops: [] }] }),
    });
    // The ladder simplified a quest of the rebuilt game (a rule the engine checks today), which the request never named.
    const verify = async (run: Parameters<typeof build>[0], sections: Parameters<typeof build>[1]): Promise<RepairResult> => {
      const out = build(run, sections).spec;
      const q = out.quests.find((x) => x.stages.some((st) => st.objective.n > 0))!;
      const st = q.stages.find((x) => x.objective.n > 0)!;
      st.objective = { ...st.objective, n: st.objective.n + 1 };
      return {
        spec: out, sections, rounds: 0, degraded: [], compileRepairs: [], changes: [],
        report: { ok: true, issues: [], playtests: [{ seed: 1, outcome: "won", seconds: 60, kills: 0, damageTaken: 0, questsDone: out.quests.map((x) => x.id), regionsVisited: out.regions.map((r) => r.id), bossFights: {} } as never], balance: {}, checklist: [], ms: 1 } as never,
        ladder: { path: "simplified", fullRuns: 2, seeds: [], fixes: [], codes: [], runs: [], steps: ["simplify"], cut: [], authoredRegions: out.regions.length },
      };
    };
    const frozen = JSON.stringify(s.input.bundle);
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, verify: verify as never, storedFails: async () => true });
    expect(r.output.outcome).toBe("unsupported");
    expect(r.output.reason).toMatch(/did not use an edit/);
    expect(r.output.worked).toBe(true);
    expect(r.output.preexisting).toBe(true);
    expect(r.output.bundle).toBeUndefined();
    expect(JSON.stringify(s.input.bundle)).toBe(frozen);
    // The stored game passes today's verification: then it was the change the playtest could not finish, the
    // creator is told so, and the work counts (the study's third live revision).
    const s2 = reviseSetup(settle(ember), "Add a frost wolf enemy", triageOut({ areas: ["enemies"], adds: true }), {
      revise_skeleton_fighters: () => ({ enemies: [{ id: "frost_wolf", name: "Frost Wolf", archetype: "charger", lookTags: "grey wolf", toughness: 2, speed: 3, power: 2, aggression: 3, element: "ice", flying: false, minion: "", drops: [] }] }),
    });
    const r2 = await runRevisionDetailed(s2.input, s2.h.host, { models: s2.models, meter: s2.meter, clock: s2.clock, verify: verify as never, storedFails: async () => false });
    expect(r2.output.outcome).toBe("unproven");
    expect(r2.output.reason).toMatch(/^Our playtest could not finish the game with that change/);
    expect(r2.output.reason).toMatch(/Your game is unchanged\.$/);
    expect(r2.output.preexisting).toBeUndefined();
    expect(r2.output.bundle).toBeUndefined();
  });
});
