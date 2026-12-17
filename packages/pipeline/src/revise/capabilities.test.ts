/**
 * Requests the engine cannot make are answered by the cheap reading call, before any rewrite (capabilities.ts,
 * GitHub #266): the reader is told what this game cannot have, the words that make it certain are read in code,
 * and a request answered that way, or one that needs a rebuild the job has no time for, makes no rewrite call.
 */
import { describe, expect, it, vi } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { CAPABILITIES, cannotLines, cannotMake } from "./capabilities";
import { keywordTriage, normalise } from "./triage";
import { runRevisionDetailed } from "./run";
import { reviseSetup, settle, triageOut } from "./testkit";

vi.setConfig({ testTimeout: 120_000 });

const ember = settle(FIXTURES.side_emberwake!);
const salt = FIXTURES.open_saltmarrow!;

describe("the list of what the engine cannot make", () => {
  it("is short, and says to the reader only what is true of the game", () => {
    expect(CAPABILITIES.length).toBeLessThan(15);
    expect(cannotLines(ember).join(" ")).toMatch(/no vehicles/);
    expect(cannotLines(ember).join(" ")).toMatch(/no day-and-night cycle/);
    // An open world has vehicles and a day-and-night clock.
    expect(cannotLines(salt).join(" ")).not.toMatch(/no vehicles|no day-and-night cycle/);
    expect(cannotLines(salt).join(" ")).toMatch(/own kinds/);
  });

  it("refuses by the words only what the game cannot have", () => {
    expect(cannotMake(ember, "Add a car I can drive through the village, so I can drive a car.")?.id).toBe("vehicles");
    expect(cannotMake(ember, "Add a night race with headlights.")?.id).toBe("vehicles");
    expect(cannotMake(ember, "Add a day and night cycle where night falls over the forest.")?.id).toBe("clock");
    expect(cannotMake(salt, "Let me fly a helicopter over the harbour.")?.id).toBe("aircraft");
    // How often weather comes and how long it stays is not a setting (round C); how a place looks in a storm is.
    // Losing by an answer is something the engine has (the `lose` action on a dialogue choice): never refused by
    // words, and the reader's list says so (Pearls in the Snow, GitHub #289).
    expect(cannotMake(ember, "The game is won only by naming the right guest to the owner, and naming the wrong guest loses.")).toBeUndefined();
    const losing = cannotLines(ember).find((l) => /\blost\b/.test(l))!;
    expect(losing).toMatch(/an answer in a conversation ends it/);
    expect(losing).not.toMatch(/\bonly when\b/);
    expect(cannotMake(salt, "Make sandstorms come more often and last longer.")?.id).toBe("weather");
    expect(cannotMake(ember, "Make the storm over the keep look darker.")).toBeUndefined();
    // What the game can have: an open world's night race, a place lit as night, a boss that is a helicopter.
    expect(cannotMake(salt, "Add a night race with headlights.")).toBeUndefined();
    expect(cannotMake(salt, "Let me drive a boat across the bay.")).toBeUndefined();
    expect(cannotMake(ember, "Make the summit a dark night with snow.")).toBeUndefined();
    expect(cannotMake(ember, "Add a helicopter boss to the summit.")).toBeUndefined();
    expect(cannotMake(ember, "Drive the boars out of the Pinewood.")).toBeUndefined();
  });
});

describe("the reader", () => {
  it("is given the list in its prompt", async () => {
    const s = reviseSetup(ember, "Add a sled", triageOut({ supported: false, reason: "No sleds here." }));
    await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock });
    const reader = s.models.requests.find((r) => r.label === "revise_triage")!;
    expect(reader.user).toContain("What this engine cannot make for this game:");
    expect(reader.user).toContain("- This game has no vehicles");
  });

  it("keywords alone (the reading call failed) refuse a car to drive, a day and night cycle and headlights in a game without them", () => {
    for (const req of ["Add a car I can drive and let me drive a car to the summit.", "Add a day/night cycle.", "Add a night race with headlights."]) {
      const k = keywordTriage(ember, req);
      expect(k.supported, req).toBe(false);
      expect(k.reason).toMatch(/no vehicles|Time does not pass/);
    }
    expect(keywordTriage(salt, "Add a night race with headlights.").supported).toBe(true);
  });

  it("a reader that said 'supported' is overruled by the words", () => {
    const t = normalise(triageOut({ areas: ["places", "missions"], adds: true }), ember, "Add a race where I drive a car up to the summit.");
    expect(t.supported).toBe(false);
    expect(t.reason).toMatch(/^This game has no vehicles/);
    expect(t.areas).toEqual([]);
  });
});

describe("the cost of a refusal: only the reader's call", () => {
  const go = async (prompt: string, tri: ReturnType<typeof triageOut>, o: { deadlineMs?: number; spec?: typeof ember; maxKeeps?: number } = {}) => {
    const s = reviseSetup(o.spec ?? ember, prompt, tri, { revise_skeleton_fighters: () => ({}) });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, verify: async () => { throw new Error("no verification may run"); }, storedFails: async () => false, ...(o.deadlineMs ? { deadlineMs: o.deadlineMs } : {}), ...(o.maxKeeps !== undefined ? { maxKeeps: o.maxKeeps } : {}) });
    return { r, calls: s.models.calls };
  };

  it("words the game cannot have, though the reader said supported", async () => {
    const { r, calls } = await go("Let me drive a car to the summit.", triageOut({ areas: ["places"], adds: true }));
    expect(r.output.outcome).toBe("unsupported");
    expect(r.output.reason).toMatch(/no vehicles/);
    expect(r.output.uncounted).toBe(true);
    expect(r.output.worked).toBe(false);
    expect(calls).toEqual(["revise_triage"]);
  });

  it("the reader's own 'not supported'", async () => {
    const { r, calls } = await go("Turn it into a card game.", triageOut({ supported: false, reason: "This engine can't make a card game.", suggestions: ["Add a shop"] }));
    expect(r.output.outcome).toBe("unsupported");
    expect(calls).toEqual(["revise_triage"]);
  });

  it("a request that needs a rebuild on a job with no time for a rewrite and a full verification", async () => {
    const { r, calls } = await go("Add a frost wolf enemy", triageOut({ areas: ["enemies"], adds: true }), { deadlineMs: 60_000 });
    expect(r.output.outcome).toBe("unproven");
    expect(r.output.reason).toMatch(/^There was not enough time left/);
    expect(r.output.uncounted).toBe(true);
    expect(calls).toEqual(["revise_triage"]);
  });

  it("a stored game that does not rebuild as itself", async () => {
    const { r, calls } = await go("Add a frost wolf enemy", triageOut({ areas: ["enemies"], adds: true }), { spec: FIXTURES.side_emberwake!, maxKeeps: 0 });
    expect(r.output.outcome).toBe("unsupported");
    expect(r.output.reason).toMatch(/can't add or remove things in this game/);
    expect(calls).toEqual(["revise_triage"]);
  });
});
