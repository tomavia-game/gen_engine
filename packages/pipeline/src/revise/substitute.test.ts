/**
 * Two live edits of 2026-12-16.
 * "Give me one more life per run." (a one-life game): the reader answered that the game has no setting for lives and
 * wrote "make the whole game easier" in its place; that was made, published and counted. A substitute is offered,
 * never made unasked.
 * "Make sandstorms come more often and last longer." was rightly turned away, and offered "Change a name or a line of
 * dialogue": the nearest change the engine can make is offered, or nothing.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { build, type RepairResult } from "../stages/repair";
import { runRevisionDetailed } from "./run";
import { normalise } from "./triage";
import { isDirect } from "./direct";
import { reviseSetup, triageOut } from "./testkit";

const dir = path.join(__dirname, "../../../../docs/study/2026-12-16/data");
const load = (slug: string) => JSON.parse(readFileSync(path.join(dir, slug, "bundle.json"), "utf8")) as { spec: unknown; balance?: Record<string, number> };
const fox = load("paper-fox");
const foxSpec: GameSpec = parseSpec(fox.spec);
const oasis = load("oasis-keepers");
const oasisSpec: GameSpec = parseSpec(oasis.spec);
const LIFE = "Give me one more life per run.";
const STORMS = "Make sandstorms come more often and last longer.";
/** The live reader's answer: the missing setting named, and a whole-game easing written in its place. */
const lifeAnswer = () => triageOut({ areas: ["balance"], missing: ["number of lives per run"], balance: [{ target: "game", ref: "", direction: "easier", amount: "a_little" }] } as never);

describe("a substitute for what the game cannot do is offered, not made", () => {
  it("the reader's easing in place of a missing setting is taken out of the edit and kept as an offer", () => {
    const t = normalise(lifeAnswer(), foxSpec, LIFE);
    expect(t.balance).toEqual([]);
    expect(t.areas).toEqual([]);
    expect(t.missing.length).toBe(1);
    expect(t.offers).toEqual(["Make the whole game a little easier."]);
  });

  it("the request ends not supported and not counted, says what the game lacks, and offers the easing", async () => {
    const s = reviseSetup(foxSpec, LIFE, lifeAnswer(), {}, { balance: fox.balance ?? {} });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock });
    expect(r.output.outcome).toBe("unsupported");
    expect(r.output.uncounted).toBe(true);
    expect(r.output.bundle).toBeUndefined();
    expect(r.output.reason).toMatch(/^This game has no setting for .*lives/);
    expect(r.output.suggestions).toEqual(["Make the whole game a little easier."]);
    // Nothing was built or played for it.
    expect(r.output.worked).toBe(false);
  });

  it("where the creator's own words ask for difficulty, it is made as before", () => {
    const t = normalise(triageOut({ areas: ["balance"], missing: ["number of lives per run"], balance: [{ target: "game", ref: "", direction: "easier", amount: "a_little" }] } as never), foxSpec, "Give me one more life per run and make the game easier.");
    expect(t.balance.length).toBe(1);
    expect(t.offers).toBeUndefined();
  });
});

describe("a request that is turned away is offered the nearest change, or nothing", () => {
  it("sandstorms: not supported, with no stock suggestion about names or looks", async () => {
    const s = reviseSetup(oasisSpec, STORMS, triageOut({ areas: [], missing: ["how often sandstorms come", "how long sandstorms last"] } as never), {}, { balance: oasis.balance ?? {} });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock });
    expect(r.output.outcome).toBe("unsupported");
    expect(r.output.uncounted).toBe(true);
    expect(r.output.reason).toMatch(/no setting for/);
    for (const x of r.output.suggestions ?? []) expect(x).not.toMatch(/name or a line of dialogue|how a character or a place looks/i);
  });

  it("the same when the reader itself says it cannot be done and suggests nothing", async () => {
    const s = reviseSetup(oasisSpec, STORMS, triageOut({ supported: false, reason: "This engine has no weather to change.", suggestions: [] }), {}, { balance: oasis.balance ?? {} });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock });
    expect(r.output.outcome).toBe("unsupported");
    for (const x of r.output.suggestions ?? []) expect(x).not.toMatch(/name or a line of dialogue|how a character or a place looks/i);
  });
});

describe("a gate of the published game is never cut by an edit that did not ask for it", () => {
  // The live edit: "Add a friendly paper crane merchant between rooms who sells healing." was read as a change to
  // items and places; the repair ladder then opened the first room's gate, and the request's "places" let it through.
  const from = foxSpec.regions.find((r) => r.connections.some((c) => c.gate))!;
  const way = from.connections.find((c) => c.gate)!;
  const gated = foxSpec.regions.find((r) => r.id === way.to)!;
  const gatePath = `regions{${from.id}}.connections{${way.to}}.gate`;
  const MERCHANT = "Add a friendly paper crane merchant between rooms who sells healing.";
  /** Verification replaced: the rebuilt game passes after the ladder opened the gate of `gated`. */
  const opens = async (run: Parameters<typeof build>[0], sections: Parameters<typeof build>[1]): Promise<RepairResult> => {
    const out = build(run, sections).spec;
    delete (out.regions.find((r) => r.id === from.id)!.connections.find((c) => c.to === way.to) as { gate?: unknown }).gate;
    return {
      spec: out, sections, rounds: 0, degraded: [], compileRepairs: [], changes: [],
      report: { ok: true, issues: [], playtests: [{ seed: 1, outcome: "won", seconds: 60, kills: 0, damageTaken: 0, questsDone: out.quests.map((x) => x.id), regionsVisited: out.regions.map((x) => x.id), bossFights: {} } as never], balance: {}, checklist: [], ms: 0 },
      ladder: { path: "simplified", fullRuns: 2, seeds: [], fixes: [], codes: new Set(), runs: ["first: the playtest got stuck"], steps: ["open"], cut: [`gate opened in ${gated.id}`], authoredRegions: out.regions.length },
    } as unknown as RepairResult;
  };
  // The rewrite adds one thing, so there is an edit to publish.
  const adds = { revise_skeleton_fighters: () => ({ enemies: [{ id: "paper_moth", name: "Paper Moth", archetype: "charger", lookTags: "small folded moth", toughness: 1, speed: 2, power: 1, aggression: 2, element: "none", flying: true, minion: "", drops: [] }] }) };
  const go = (prompt: string) => {
    const s = reviseSetup(foxSpec, prompt, triageOut({ areas: ["enemies", "items", "places"], adds: true }), adds as never, { balance: fox.balance ?? {} });
    return runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, verify: opens as never, storedFails: async () => false });
  };

  it("the stored game has a gated room", () => {
    expect(gated).toBeTruthy();
  });

  it("the edit is not published, and the creator reads that the playtest could not finish the game with the change", async () => {
    const r = await go(MERCHANT);
    expect(r.debug.outside!.some((o) => o.path === gatePath)).toBe(true);
    expect(r.output.outcome).toBe("unproven");
    expect(r.output.reason).toMatch(/^Our playtest could not finish the game with that change/);
    expect(r.output.bundle).toBeUndefined();
    expect(r.output.uncounted).toBe(true);
  }, 240_000);

  it("a request that asks for the way to be opened may open it", async () => {
    const r = await go(`Add a merchant and open the way to ${gated.name} from the start.`);
    expect((r.debug.outside ?? []).some((o) => o.path === gatePath)).toBe(false);
  }, 240_000);
});

describe("how a place looks is a look edit", () => {
  it("\"Make the caves darker and more mysterious.\" leaves the place alone and takes the path that edits the stored game", () => {
    const tide = parseSpec(load("tide-knight").spec);
    const t = normalise(triageOut({ areas: ["places", "look"], adds: true, concerns: ["echo_caves"] }), tide, "Make the caves darker and more mysterious.");
    expect(t.areas).toEqual(["look"]);
    expect(t.adds).toBe(false);
    expect(isDirect(t)).toBe(true);
    // A request that also adds something to the place is still a change to the place.
    expect(normalise(triageOut({ areas: ["places", "look"], adds: true, concerns: ["echo_caves"] }), tide, "Make the caves darker and add a hidden room.").areas).toContain("places");
  });
});
