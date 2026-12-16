/**
 * Dials are direct edits (the round's lead's ruling, docs/feedback/streams/e-revise.md "Dials a revision can
 * turn"): the three live requests of study round B on the stored bundles, read by the keywords and as the live
 * reader answered, turn the tiers the spec has, name what it does not have, and never leave the direct path.
 * Then: the suggestions under a refusal never offer what the request was refused for, and a rename to the name
 * a thing already has is said. Full verification of an open world takes minutes, so the edits are tested on
 * triage, apply, diff and the guard; the runs that reach a gate replace verification as bundles.test.ts does.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { build, type RepairResult } from "../stages/repair";
import { applyBalanceOps } from "./balance";
import { confineCheck } from "./confine";
import { diffSpecs } from "./diff";
import { applyRenames, isDirect } from "./direct";
import { keywordTriage, normalise, type Triage } from "./triage";
import { runRevisionDetailed } from "./run";
import { offeredLines, reviseSetup, triageOut } from "./testkit";
import { trueSuggestions } from "./answer";
import type { CheckBossFight } from "./confirm";

const dir = path.join(__dirname, "../../../../docs/study/2026-12-14-b/bundles");
const load = (f: string) => JSON.parse(readFileSync(path.join(dir, f), "utf8")) as { spec: unknown; balance?: Record<string, number> };
const specOf = (f: string): GameSpec => parseSpec(load(f).spec);
const courier = specOf("ringside-couriers.json");
const ice = specOf("ice-shelf.json");
const cannery = specOf("cannery-row.json");

const PATROLS = "Make the security patrols tougher and quicker to notice me.";
const NIGHTS = "Make the nights longer and colder, so a fire and a shelter matter more.";
const GUNMEN = "The fights are too easy for a tough game. Make the gang gunmen and the boss hit harder.";
const NO_NOTICE = "This game has no setting for how quickly enemies notice you.";

/** The edit a reading makes, the change list it gives, and whether the guard lets it through. */
function edit(spec: GameSpec, t: Triage) {
  const after = applyBalanceOps(spec, t.balance).spec;
  return { after, lines: diffSpecs(spec, after), confined: confineCheck(spec, after, t.areas).ok };
}
const tiers = (s: GameSpec, ids: string[]) => Object.fromEntries(s.enemies.filter((e) => ids.includes(e.id)).map((e) => [e.id, [e.toughness, e.power, e.aggression, e.speed]]));

describe("the security patrols tougher and quicker to notice me (city)", () => {
  const law = courier.factions!.find((f) => f.id === "ring_security")!.members;

  it("by keywords: the law's fighters are one step tougher, noticing is named as missing, and it is a direct edit", () => {
    const t = keywordTriage(courier, PATROLS);
    expect(isDirect(t)).toBe(true);
    expect(t.areas).toEqual(["balance"]);
    expect(t.balance).toEqual([{ target: "faction", ref: "ring_security", direction: "harder", steps: 1 }]);
    expect(t.missing).toEqual(["how quickly enemies notice you"]);
    const e = edit(courier, t);
    // Toughness, power and aggression of every member moved one step; speed did not ("quicker" is about noticing).
    for (const id of law) {
      const [a, b] = [courier.enemies.find((x) => x.id === id)!, e.after.enemies.find((x) => x.id === id)!];
      expect(b.speed).toBe(a.speed);
      expect(b.toughness).toBe(Math.min(5, a.toughness + 1));
    }
    // Nothing outside the law moved.
    const others = courier.enemies.filter((x) => !law.includes(x.id)).map((x) => x.id);
    expect(tiers(e.after, others)).toEqual(tiers(courier, others));
    expect(e.lines).toEqual(["4 enemies are harder to fight: the Patrol Drone, the Sec Gunner, the Riot Warden and the Tower Marksman."]);
    expect(e.confined).toBe(true);
  });

  it("as the live reader read it (difficulty and the enemies themselves): balance only, aggression not taken for noticing", () => {
    const out = triageOut({ areas: ["balance", "enemies"], concerns: ["patrol_drone"], balance: [{ target: "enemy", ref: "patrol_drone", direction: "harder", amount: "a_little" }] });
    const t = normalise(out, courier, PATROLS);
    expect(t.areas).toEqual(["balance"]);
    expect(isDirect(t)).toBe(true);
    expect(t.missing).toEqual(["how quickly enemies notice you"]);
    // The model's enemy op is kept, not doubled by the faction the keywords found; "quicker" is not read as speed.
    expect(t.balance).toEqual([{ target: "enemy", ref: "patrol_drone", direction: "harder", steps: 1 }]);
    const e = edit(courier, t);
    expect(e.after.enemies.find((x) => x.id === "patrol_drone")!.speed).toBe(courier.enemies.find((x) => x.id === "patrol_drone")!.speed);
    expect(e.lines).toEqual(["The Patrol Drone is harder to fight."]);
    expect(e.confined).toBe(true);
  });

  it("a model reader that names what is missing in its own words: the same plain line", () => {
    const t = normalise(triageOut({ areas: ["balance"], missing: ["guard perception"], balance: [{ target: "faction", ref: "ring_security", direction: "harder", amount: "a_little" }] }), courier, PATROLS);
    expect(t.missing).toEqual(["how quickly enemies notice you"]);
  });
});

describe("the nights longer and colder (survival)", () => {
  it("by keywords: day length and cold each one tier up, nothing else", () => {
    const t = keywordTriage(ice, NIGHTS);
    expect(isDirect(t)).toBe(true);
    expect(t.balance).toEqual([
      { target: "world", ref: "day_length", direction: "harder", steps: 1 },
      { target: "world", ref: "cold", direction: "harder", steps: 1 },
    ]);
    expect(t.missing).toEqual([]);
    const e = edit(ice, t);
    expect(e.after.open!.clock.dayLength).toBe(ice.open!.clock.dayLength + 1);
    expect(e.after.open!.needs!.warmth).toBe(ice.open!.needs!.warmth + 1);
    expect(e.after.open!.needs!.hunger).toBe(ice.open!.needs!.hunger);
    expect(e.after.enemies).toEqual(ice.enemies);
    expect(e.lines).toEqual(["Days and nights are longer now.", "The cold drains you faster now."]);
    expect(e.confined).toBe(true);
  });

  it("as the live reader answered (not supported): the dials the game has are turned on the direct path", () => {
    const out = triageOut({ supported: false, reason: "This engine can't change how long nights are.", suggestions: ["Make the game easier or harder."] });
    const t = normalise(out, ice, NIGHTS);
    expect(t.supported).toBe(true);
    expect(isDirect(t)).toBe(true);
    expect(t.balance.map((o) => o.ref).sort()).toEqual(["cold", "day_length"]);
  });

  it("as a reader with the dials answers it, with the enemies area listed too: still balance only", () => {
    const out = triageOut({ areas: ["balance", "enemies"], dials: [{ dial: "day_length", direction: "up", amount: "a_little" }, { dial: "cold", direction: "up", amount: "a_little" }] });
    const t = normalise(out, ice, NIGHTS);
    expect(t.areas).toEqual(["balance"]);
    expect(t.balance).toHaveLength(2);
  });

  it("a dial the game has switched off is named, never switched on", () => {
    const t = keywordTriage(courier, "Make me get hungry faster.");
    expect(t.balance).toEqual([]);
    expect(t.missing).toEqual(["how quickly you get hungry"]);
    expect(t.areas).toEqual([]);
  });
});

describe("the gang gunmen and the boss hit harder (city)", () => {
  const gang = cannery.factions!.find((f) => f.id === "crane_gang")!.members;

  it("by keywords: the gang's power tier and the boss, both harder (\"too easy\" asks for harder)", () => {
    const t = keywordTriage(cannery, GUNMEN);
    expect(isDirect(t)).toBe(true);
    expect(t.balance).toEqual([
      { target: "faction", ref: "crane_gang", direction: "harder", steps: 1, aspect: "power" },
      { target: "boss", ref: "", direction: "harder", steps: 1 },
    ]);
    const e = edit(cannery, t);
    for (const id of gang) {
      const [a, b] = [cannery.enemies.find((x) => x.id === id)!, e.after.enemies.find((x) => x.id === id)!];
      expect([b.power, b.toughness, b.aggression, b.speed]).toEqual([Math.min(5, a.power + 1), a.toughness, a.aggression, a.speed]);
    }
    expect(e.after.bosses[0]!.toughness).toBe(cannery.bosses[0]!.toughness + 1);
    expect(e.lines).toContain("Silas Crane is harder to beat.");
    expect(e.lines).toContain("4 enemies hit harder now: the Crane Torpedo, the Crane Bruiser, the Bottle Boy and the Cannery Guard.");
    // The police are not the gang.
    expect(e.lines.join(" ")).not.toMatch(/Patrolman|Riot Cop/);
    expect(e.confined).toBe(true);
  });

  it("as the live reader read it (the enemies area, no difficulty operation): the words' reading, on the direct path", () => {
    const t = normalise(triageOut({ areas: ["enemies"], concerns: ["silas_crane"] }), cannery, GUNMEN);
    expect(isDirect(t)).toBe(true);
    expect(t.areas).toEqual(["balance"]);
    expect(t.balance.map((o) => `${o.target}:${o.ref}:${o.direction}`)).toEqual(["faction:crane_gang:harder", "boss::harder"]);
  });

  it("as a reader with enemy ops for the gang's members: kept as they are, balance only", () => {
    const out = triageOut({ areas: ["balance", "enemies"], concerns: ["crane_torpedo", "silas_crane"], balance: [{ target: "enemy", ref: "crane_torpedo", direction: "harder", amount: "a_little", aspect: "power" }, { target: "boss", ref: "silas_crane", direction: "harder", amount: "a_little" }] });
    const t = normalise(out, cannery, GUNMEN);
    expect(t.areas).toEqual(["balance"]);
    expect(t.balance).toEqual([{ target: "enemy", ref: "crane_torpedo", direction: "harder", steps: 1, aspect: "power" }, { target: "boss", ref: "silas_crane", direction: "harder", steps: 1 }]);
    expect(edit(cannery, t).lines).toContain("The Crane Torpedo hits harder now.");
  });

  it("a request that also adds something is not cut down to difficulty", () => {
    const t = normalise(triageOut({ areas: ["balance", "enemies"], adds: true, balance: [{ target: "faction", ref: "crane_gang", direction: "harder", amount: "a_little" }] }), cannery, "Add a gang sniper and make the gang hit harder.");
    expect(t.areas).toContain("enemies");
  });
});

/* ---------------------------------------------------------------- suggestions */

const unmeasured: CheckBossFight = (spec) => ({ measured: false, pass: false, difficulty: spec.meta.difficulty, profile: "average" });
const passes = async (run: Parameters<typeof build>[0], sections: Parameters<typeof build>[1]): Promise<RepairResult> => {
  const out = build(run, sections).spec;
  return {
    spec: out, sections, rounds: 0, degraded: [], compileRepairs: [], changes: [],
    report: { ok: true, issues: [], playtests: [], balance: {}, checklist: [], ms: 0 },
    ladder: { path: "first", fullRuns: 1, seeds: [], fixes: [], codes: new Set(), runs: [], steps: [], cut: [], authoredRegions: out.regions.length },
  } as unknown as RepairResult;
};
async function closed(spec: GameSpec, file: string, prompt: string, tri: ReturnType<typeof triageOut>) {
  const s = reviseSetup(spec, prompt, tri, {}, { balance: load(file).balance ?? {} });
  return runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, verify: passes as never, check: unmeasured, storedFails: async () => false, maxKeeps: 0 });
}

describe("the suggestions under a refusal are true for the request", () => {
  it("a refused addition never suggests adding", async () => {
    const r = await closed(courier, "ringside-couriers.json", "Add a mission where I burn the rival gang's liquor stash at their depot.", triageOut({ areas: ["missions"], adds: true }));
    expect(r.output.outcome).toBe("unsupported");
    expect(r.output.reason).toMatch(/can't add or remove things in this game yet/);
    expect(r.output.suggestions!.length).toBeGreaterThan(0);
    expect(r.output.suggestions!.join(" ")).not.toMatch(/\b(add|remove)\b/i);
  }, 240_000);

  it("a request with a difficulty part never ends with \"easier or harder\", and is told what the game has no setting for", async () => {
    const r = await closed(courier, "ringside-couriers.json", "Add a rooftop sniper and make the guards notice me quicker.", triageOut({ areas: ["enemies", "balance"], adds: true }));
    expect(r.output.outcome).toBe("unsupported");
    expect(r.output.suggestions!.length).toBeGreaterThan(0);
    expect(r.output.suggestions!.join(" ")).not.toMatch(/easier|harder|\badd\b/i);
    expect(r.output.reason).toContain(NO_NOTICE);
  }, 240_000);

  it("a request for a setting alone is answered plainly and not sent anywhere", async () => {
    const s = reviseSetup(courier, "Make the guards notice me quicker.", triageOut({ areas: ["enemies"] }));
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, maxKeeps: 0 });
    expect(r.output.outcome).toBe("unsupported");
    expect(r.output.reason).toBe(`${NO_NOTICE} Your game is unchanged.`);
    expect(r.output.suggestions!.join(" ")).not.toMatch(/easier|harder/i);
    expect(r.debug.path).toBeUndefined();
  });

  it("strikes each asked kind, and offers nothing rather than a stock list", () => {
    const t = { areas: ["balance", "text"] as Triage["areas"], adds: false, balance: [], missing: [] };
    expect(trueSuggestions(["Make the game or a boss easier or harder.", "Change a name or a line of dialogue."], t)).toEqual([]);
    expect(trueSuggestions(["Make the game or a boss easier or harder.", "Change how a character or a place looks."], t)).toEqual(["Change how a character or a place looks."]);
  });
});

/* ------------------------------------------------------------------- renames */

describe("a rename is said in its own line", () => {
  const RENAME = "Rename the rival gang boss to Silas Crane and make him talk more before the last fight.";

  it("reads a rename to the name the boss already has", () => {
    expect(keywordTriage(cannery, RENAME).alreadyNamed).toEqual(["Silas Crane"]);
    expect(normalise(triageOut({ areas: ["text"], rename: true, renames: [{ from: "rival gang boss", to: "Silas Crane" }], concerns: ["silas_crane"] }), cannery, RENAME).alreadyNamed).toEqual(["Silas Crane"]);
    // Another character renamed to a name in use is a real rename, not this.
    expect(keywordTriage(cannery, "Rename Ma Dolan to Silas Crane").alreadyNamed).toEqual([]);
  });

  it("the live request on the stored game: \"nothing needed renaming\" first, then what he says", async () => {
    const tri = triageOut({ areas: ["text"], rename: true, renames: [{ from: "rival gang boss", to: "Silas Crane" }], concerns: ["silas_crane"] });
    const s = reviseSetup(cannery, RENAME, tri, {
      revise_text: (_cur, req) => {
        const l = offeredLines(req).find((x) => /silas_crane/.test(x.key) && /dialogues|barks/.test(x.key)) ?? offeredLines(req).find((x) => /silas_crane/.test(x.key))!;
        return { rewrites: [{ key: l.key, text: `${l.text.replace(/[.!?]+$/, "")}. You should have stayed away from my docks.` }], renames: [] };
      },
    }, { balance: load("cannery-row.json").balance ?? {} });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: unmeasured });
    expect(r.output.outcome).toBe("published");
    expect(r.output.changes[0]).toBe("Silas Crane already has that name, so nothing needed renaming.");
    expect(r.output.changes.length).toBeGreaterThan(1);
  }, 240_000);

  it("a real rename comes before any line about what the character says", () => {
    const ma = cannery.npcs.find((n) => n.id === "ma_dolan")!;
    const r = applyRenames(cannery, [[ma.name, "Ma Kettle"]]);
    const d = r.spec.dialogues.find((x) => x.id === ma.dialogue)!;
    d.nodes[0]!.text = `${d.nodes[0]!.text} Keep your head down.`;
    const lines = diffSpecs(cannery, r.spec);
    const i = lines.indexOf('"Ma Dolan" is now called "Ma Kettle".');
    expect(i).toBeGreaterThanOrEqual(0);
    expect(i).toBeLessThan(lines.indexOf("Rewrote what Ma Kettle says."));
  });

  it("a request only to give a thing the name it has changes nothing and says why", async () => {
    const s = reviseSetup(cannery, "Rename the rival gang boss to Silas Crane.", triageOut({ areas: ["text"], rename: true, renames: [{ from: "rival gang boss", to: "Silas Crane" }] }));
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: unmeasured });
    expect(r.output.outcome).toBe("unchanged");
    expect(r.output.reason).toContain("Silas Crane already has that name, so nothing needed renaming.");
  }, 240_000);
});

describe("which way a dial turns is in the creator's words (the replay of the live request)", () => {
  it("\"nights longer\" turns the day length up even when the reader answered down", () => {
    const out = triageOut({ areas: ["balance"] });
    (out as unknown as { dials: unknown[] }).dials = [{ dial: "day_length", direction: "down", amount: "a_little" }, { dial: "cold", direction: "up", amount: "a_little" }];
    const t = normalise(out, ice, "Make the nights longer and colder, so a fire and a shelter matter more.");
    const day = t.balance.find((o) => o.target === "world" && o.ref === "day_length")!;
    expect(day.direction).toBe("harder");
    const after = applyBalanceOps(ice, t.balance).spec;
    expect(after.open!.clock.dayLength).toBe(ice.open!.clock.dayLength + 1);
    const lines = diffSpecs(ice, after);
    expect(lines).toContain("Days and nights are longer now.");
    expect(lines).not.toContain("Days and nights are shorter now.");
  });
});
