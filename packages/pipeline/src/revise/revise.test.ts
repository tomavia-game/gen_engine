/**
 * The revision pipeline on the fixture games with a fake model layer (revise/run.ts).
 * Regional games are verified for real (playtests included); one open world is played
 * for real, the other uses an injected verification to keep the file fast.
 */
import { describe, expect, it, vi } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import { revisionRecord, runRevisionDetailed, sectionsOf } from "./run";
import { reviseSetup, settle, triageOut, type EditAnswer } from "./testkit";
import type { RepairResult } from "../stages/repair";
import { build } from "../stages/repair";
import { PipelineError } from "../errors";
import { ENGINE_FAULT, ENGINE_FAULT_REASON } from "../stages/engine-fault";

vi.setConfig({ testTimeout: 240_000 });

// As published games are: built once (only a game that rebuilds to itself takes the section path).
const ember = settle(FIXTURES.side_emberwake!);
const fox = settle(FIXTURES.top_lanternfox!);
const salt = settle(FIXTURES.open_saltmarrow!);
const vale = settle(FIXTURES.open_sundered_vale!);

async function revise(spec: GameSpec, prompt: string, tri: Parameters<typeof reviseSetup>[2], edits: Record<string, EditAnswer> = {}, o: Parameters<typeof reviseSetup>[4] & { verify?: (run: never, s: never) => Promise<RepairResult> } = {}) {
  const s = reviseSetup(spec, prompt, tri, edits, o);
  const frozen = JSON.stringify(s.input.bundle);
  const t0 = performance.now();
  const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, ...(o.verify ? { verify: o.verify as never } : {}) });
  return { ...r, ...s, frozen, ms: Math.round(performance.now() - t0) };
}

/** Verification that only compiles (no playtests): for paths whose playtests another test covers. */
const staticVerify = async (run: Parameters<typeof build>[0], sections: Parameters<typeof build>[1]): Promise<RepairResult> => {
  const spec = build(run, sections).spec;
  return {
    spec, sections, rounds: 0, degraded: [], compileRepairs: [], changes: [],
    report: { ok: true, issues: [], playtests: [{ seed: 1, outcome: "won", seconds: 60, kills: 0, damageTaken: 0, questsDone: spec.quests.map((q) => q.id), regionsVisited: spec.regions.map((r) => r.id), bossFights: {} } as never], balance: {}, checklist: [], ms: 0 },
    ladder: { path: "first", fullRuns: 1, seeds: [], fixes: [], codes: [], runs: [], steps: [], cut: [], authoredRegions: spec.regions.length },
  };
};

const reviseLabels = (calls: string[]) => calls.filter((c) => c.startsWith("revise_") && c !== "revise_triage");

describe("runRevision on the fixture games", () => {
  it("renames a character in a structural request: names follow everywhere, look tags stay (the text guard)", async () => {
    const r = await revise(ember, "Rename Old Tamsin to Granny Wren and give the boar a new look", triageOut({ areas: ["text", "enemies"], rename: true }), {
      revise_skeleton_people_text: (cur) => ({ npcs: (cur.npcs as { id: string; name: string }[]).filter((n) => n.id === "old_tamsin").map((n) => ({ ...n, name: "Granny Wren", lookTags: "a tall knight" })) }),
      // A text-guarded reply that tries to add a quest stage: ignored.
      revise_skeleton_quests_text: () => ({ quests: [] }),
    });
    expect(r.output.outcome).toBe("published");
    expect(r.debug.path).toBe("sections");
    const spec = r.output.bundle!.spec;
    expect(spec.npcs.find((n) => n.id === "old_tamsin")!.name).toBe("Granny Wren");
    // Look tags are not text: the guard kept them.
    expect(spec.npcs.find((n) => n.id === "old_tamsin")!.look.tags).toBe(ember.npcs.find((n) => n.id === "old_tamsin")!.look.tags);
    expect(JSON.stringify(spec)).not.toMatch(/Old Tamsin/);
    expect(spec.bosses.map((b) => b.id)).toEqual(ember.bosses.map((b) => b.id));
    expect(spec.quests.map((q) => q.stages.length)).toEqual(ember.quests.map((q) => q.stages.length));
    expect(reviseLabels(r.models.calls)).toContain("revise_skeleton_people_text");
    expect(r.output.changes.length).toBeGreaterThan(0);
    // Progress reads as a revision.
    expect(r.h.progress.map((p) => p.note).filter(Boolean)).toEqual(expect.arrayContaining(["Reading your change", "Rewriting the parts you asked about", "Playtesting the new version"]));
    console.log(`rename + enemies (side_emberwake): ${r.ms} ms`);
  });

  it("makes a boss easier in code: no rewrite call, a bias that survives auto-balance, confirmed by a playtest", async () => {
    const r = await revise(fox, "Make The Unread a lot easier", triageOut({ areas: ["balance"], balance: [{ target: "boss", ref: "the_unread", direction: "easier", amount: "a_lot" }] }));
    expect(r.output.outcome).toBe("published");
    expect(r.output.stats!.editCalls).toBe(0);
    expect(reviseLabels(r.models.calls)).toEqual([]);
    const b = r.output.bundle!;
    expect(b.spec.bosses[0]!.toughness).toBe(Math.max(1, fox.bosses[0]!.toughness - 2));
    expect(b.balance["bias.the_unread.hp"]).toBeCloseTo(0.64, 3);
    expect(b.balance["bias.the_unread.damage"]).toBeCloseTo(0.5625, 3);
    expect(b.balance["the_unread.hp"]).toBeDefined();
    expect(r.debug.balance.confirm?.some((l) => /: won/.test(l))).toBe(true);
    expect(r.output.changes.join(" ")).toMatch(/The Unread is easier to beat/);
    console.log(`boss easier (top_lanternfox): ${r.ms} ms`);
  });

  it("adds an enemy to the game and to a region's mix", async () => {
    const r = await revise(ember, "Add a frost wolf enemy to the Pinewood", triageOut({ areas: ["enemies"] }), {
      revise_skeleton_fighters: () => ({ enemies: [{ id: "frost_wolf", name: "Frost Wolf", archetype: "charger", lookTags: "grey wolf with frosted fur", toughness: 2, speed: 3, power: 2, aggression: 3, element: "ice", flying: false, minion: "", drops: [] }] }),
      revise_encounters: (cur) => ({ regions: (cur.regions as { region: string; enemies: { enemy: string; weight: number }[] }[]).filter((x) => x.region === "pinewood").map((x) => ({ ...x, enemies: [...x.enemies, { enemy: "frost_wolf", weight: 1 }] })) }),
    });
    expect(r.output.outcome).toBe("published");
    const spec = r.output.bundle!.spec;
    expect(spec.enemies.map((e) => e.id)).toContain("frost_wolf");
    expect(spec.enemies).toHaveLength(ember.enemies.length + 1);
    expect(spec.regions.find((x) => x.id === "pinewood")!.enemies.map((e) => e.enemy)).toContain("frost_wolf");
    // Everything the request did not touch is kept.
    expect(spec.npcs).toEqual(ember.npcs);
    expect(spec.quests.map((q) => q.id)).toEqual(ember.quests.map((q) => q.id));
    console.log(`enemy added (side_emberwake): ${r.ms} ms`);
  });

  it("removes an item, and what referred to it goes with it", async () => {
    const r = await revise(fox, "Remove the heart buns from the game", triageOut({ areas: ["items"] }), {
      revise_skeleton_people: () => ({ items: [], remove: ["heart_bun"] }),
    });
    expect(r.output.outcome).toBe("published");
    const spec = r.output.bundle!.spec;
    expect(spec.items.map((i) => i.id)).not.toContain("heart_bun");
    expect(JSON.stringify(spec.npcs.map((n) => n.shop))).not.toMatch(/heart_bun/);
    expect(spec.regions.map((x) => x.id)).toEqual(fox.regions.map((x) => x.id));
    console.log(`item removed (top_lanternfox): ${r.ms} ms`);
  });

  it("changes a side quest", async () => {
    const r = await revise(ember, "Old Flames should ask for three shards and be called Bring Back the Embers", triageOut({ areas: ["missions"] }), {
      revise_skeleton_logic: (cur) => ({
        quests: (cur.quests as { id: string; stages: { objective: { n: number } }[] }[]).filter((q) => q.id === "old_flames").map((q) => ({ ...q, title: "Bring Back the Embers", stages: q.stages.map((st) => ({ ...st, text: "Gather 3 ember shards", objective: { ...st.objective, n: 3 } })) })),
        win: cur.win, objects: [],
      }),
    });
    expect(r.output.outcome).toBe("published");
    const q = r.output.bundle!.spec.quests.find((x) => x.id === "old_flames")!;
    expect(q.title).toBe("Bring Back the Embers");
    expect(q.stages[0]!.objective.n).toBe(3);
    console.log(`quest changed (side_emberwake): ${r.ms} ms`);
  });

  it("answers a request the engine cannot do at once, without a rewrite", async () => {
    const r = await revise(ember, "Make it a racing game with online multiplayer", triageOut({ supported: false, reason: "This engine makes single-player adventure games, not racing games.", suggestions: ["Add a race against a rival to the Pinewood."] }));
    expect(r.output.outcome).toBe("unsupported");
    expect(r.output.reason).toMatch(/single-player/);
    expect(r.output.suggestions).toEqual(["Add a race against a rival to the Pinewood."]);
    expect(r.output.stats!.editCalls).toBe(0);
    expect(r.output.worked).toBe(false);
    expect(r.output.bundle).toBeUndefined();
    // When the reading call fails, keywords still answer.
    const k = await revise(ember, "Add online multiplayer", null);
    expect(k.output.outcome).toBe("unsupported");
    expect(k.debug.triage!.by).toBe("keywords");
    expect(k.output.suggestions!.length).toBeGreaterThan(0);
  });

  it("leaves the game untouched when the change cannot be proved playable", async () => {
    // A rewrite the bot then cannot finish: verification reports the game lost (the ladder could not save it).
    const lost = async (run: Parameters<typeof build>[0], sections: Parameters<typeof build>[1]) => {
      const v = await staticVerify(run, sections);
      return { ...v, report: { ...v.report, ok: false, playtests: [{ seed: 1, outcome: "lost" } as never] } };
    };
    const r = await revise(ember, "Make the summit a maze", triageOut({ areas: ["places"] }), { revise_skeleton_regions: (cur) => ({ regions: (cur.regions as { id: string }[]).filter((x) => x.id === "summit").map((x) => ({ ...x, layout: "top_maze" })), start: cur.start }) }, { verify: lost });
    expect(r.output.outcome).toBe("unproven");
    expect(r.output.reason).toMatch(/unchanged/);
    expect(r.output.suggestions!.length).toBeGreaterThan(0);
    expect(r.output.bundle).toBeUndefined();
    expect(JSON.stringify(r.input.bundle)).toBe(r.frozen);
    // The ladder failing outright (a PipelineError from verification) is the same outcome, not a throw.
    const x = await revise(ember, "Add a frost wolf", triageOut({ areas: ["enemies"] }), { revise_skeleton_fighters: () => ({ enemies: [{ ...ember.enemies[0]!, id: "frost_wolf", lookTags: "" }] }) }, { verify: async () => { throw new PipelineError("no"); } });
    expect(x.output.outcome).toBe("unproven");
    expect(JSON.stringify(x.input.bundle)).toBe(x.frozen);
    console.log(`unproven (side_emberwake): ${r.ms} ms`);
  });

  it("a crash of our own test player is not told as the request's fault and costs no second rewrite (#293)", async () => {
    let builds = 0;
    const crash = { stage: "playtest", seed: 1, message: "x is undefined", frames: ["at Bot.run (bot.ts:1:1)"] };
    const verify = async (run: { crashes?: unknown[] }) => {
      builds++;
      run.crashes = [crash];
      const e = new PipelineError(ENGINE_FAULT_REASON);
      e.detail = { code: ENGINE_FAULT, reason: ENGINE_FAULT_REASON, issues: ["playtest.bot_error : crashed"] };
      throw e;
    };
    const x = await revise(ember, "Add a frost wolf", triageOut({ areas: ["enemies"] }), { revise_skeleton_fighters: () => ({ enemies: [{ ...ember.enemies[0]!, id: "frost_wolf", lookTags: "" }] }) }, { verify: verify as never });
    expect(builds).toBe(1);
    expect(x.output.outcome).toBe("unproven");
    expect(x.output.reason).toMatch(/The fault is ours, not your request's\. Your game is unchanged\.$/);
    expect(revisionRecord(x.output, x.debug).crashes).toEqual([crash]);
  });

  it("says so when the reply changes nothing, without verifying", async () => {
    let verified = false;
    const r = await revise(ember, "Make the goal clearer", triageOut({ areas: ["text"] }), {}, { verify: async (a, b) => ((verified = true), staticVerify(a, b)) });
    expect(r.output.outcome).toBe("unchanged");
    expect(r.output.reason).toMatch(/nothing was changed/);
    expect(r.output.stats!.editCalls).toBeGreaterThan(0);
    expect(verified).toBe(false);
  });

  it("keeps an earlier revision's boss bias through a later text revision", async () => {
    const bias = { "the_unread.hp": 1.1, "bias.the_unread.hp": 0.8, "bias.the_unread.damage": 0.75 };
    const r = await revise(fox, "Reword the goal", triageOut({ areas: ["text"] }), { revise_text: () => ({ rewrites: [{ key: "text.goal", text: "Deliver every letter on the Lantern Route and defeat The Unread." }], renames: [] }) }, { balance: bias, earlier: ["Make The Unread easier"] });
    expect(r.output.outcome).toBe("published");
    // A text revision keeps the balance the game shipped with, the bias included.
    expect(r.output.bundle!.balance).toEqual(bias);
    expect(r.output.bundle!.spec.text.goal).toMatch(/^Deliver every letter/);
    // Earlier requests reach the rewrite so it does not undo them.
    expect(r.models.requests.find((q) => q.label === "revise_text")!.user).toMatch(/Make The Unread easier/);
  });

  it("changes a mission of an open world and proves it with the story playtests", async () => {
    const r = await revise(salt, "Call the first mission Keys to the City", triageOut({ areas: ["missions"] }), {
      revise_missions: (cur) => ({ missions: (cur.missions as { id: string }[]).filter((m) => m.id === "m1_wheels").map((m) => ({ ...m, title: "Keys to the City" })) }),
    });
    expect(r.output.outcome).toBe("published");
    const spec = r.output.bundle!.spec;
    expect(spec.quests.find((q) => q.id === "m1_wheels")!.title).toBe("Keys to the City");
    // The other missions are kept, acts included (side missions without an act compile into act 1: a round-trip drift of decompile).
    expect(spec.quests.map((q) => q.id)).toEqual(salt.quests.map((q) => q.id));
    expect(spec.quests.filter((q) => q.mission?.act).map((q) => [q.id, q.mission!.act])).toEqual(expect.arrayContaining(salt.quests.filter((q) => q.mission?.act).map((q) => [q.id, q.mission!.act])));
    expect(spec.quests.filter((q) => q.id !== "m1_wheels").map((q) => [q.title, q.desc, q.stages.length])).toEqual(salt.quests.filter((q) => q.id !== "m1_wheels").map((q) => [q.title, q.desc, q.stages.length]));
    expect(r.output.report!.playtests.length).toBeGreaterThan(0);
    console.log(`mission changed (open_saltmarrow): ${r.ms} ms`);
  });

  it("renames in an open world, and makes the whole game easier", async () => {
    const r = await revise(vale, "Rename Bramble to Thistle", triageOut({ areas: ["text"], rename: true }), {
      revise_skeleton_people_text: (cur) => ({ npcs: (cur.npcs as { id: string }[]).filter((n) => n.id === "bramble").map((n) => ({ ...n, name: "Thistle" })) }),
    }, { verify: staticVerify });
    expect(r.output.outcome).toBe("published");
    expect(r.output.bundle!.spec.npcs.find((n) => n.id === "bramble")!.name).toBe("Thistle");
    expect(JSON.stringify(r.output.bundle!.spec)).not.toMatch(/\bBramble\b/);
    const e = await revise(vale, "Make the game easier", triageOut({ areas: ["balance"], balance: [{ target: "game", ref: "", direction: "easier", amount: "a_little" }] }), {}, { verify: staticVerify });
    expect(e.output.outcome).toBe("published");
    expect(e.output.stats!.editCalls).toBe(0);
    expect(e.output.bundle!.spec.meta.difficulty).toBe("relaxed");
    // The whole game is its difficulty setting, proved by verifying again: no boss gets a bias of its own.
    expect(Object.keys(e.output.bundle!.balance).filter((k) => k.startsWith("bias."))).toEqual([]);
  });
});

void sectionsOf;
