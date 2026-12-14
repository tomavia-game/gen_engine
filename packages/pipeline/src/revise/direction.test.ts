/**
 * Easier means easier (direction.ts, study 2026-12-14-b issue #206) and a rename to the name a thing already has
 * is said, not reported as done (already.ts, issue #207).
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { parseSpec, type GameSpec } from "@gen/spec";
import { holdDirection, wrongWay } from "./direction";
import { alreadyLines } from "./already";
import { runRevisionDetailed } from "./run";
import { reviseSetup, triageOut } from "./testkit";
import type { CheckBossFight } from "./confirm";
import type { BalanceOp } from "./balance";

const DATA = new URL("../../../../docs/study/2026-12-14-b/data/", import.meta.url).pathname;
const load = (game: string, file: string): { spec: GameSpec; balance: Record<string, number> } => {
  const b = JSON.parse(readFileSync(`${DATA}${game}/${file}`, "utf8"));
  return { spec: parseSpec(b.spec), balance: b.balance ?? {} };
};
const OWL_EASIER: BalanceOp[] = [{ target: "boss", ref: "brass_owl", direction: "easier", steps: 1 }];

/** Every number of the owl: its tiers and its effective multipliers. */
function owlNumbers(spec: GameSpec, balance: Record<string, number>): Record<string, number> {
  const b = spec.bosses.find((x) => x.id === "brass_owl")!;
  const out: Record<string, number> = { toughness: b.toughness, phases: b.phases.length, hp: balance["brass_owl.hp"] ?? 1, damage: balance["brass_owl.damage"] ?? 1 };
  b.phases.forEach((ph, i) => ph.attacks.forEach((a, j) => ((out[`p${i}a${j}.power`] = a.power), (out[`p${i}a${j}.speed`] = a.speed))));
  return out;
}

describe("easier never moves a number of the named thing the other way", () => {
  const v2 = load("clockwork-mouse", "bundle-v2.json");
  const v3 = load("clockwork-mouse", "bundle-v3.json");

  it("catches the stored version 3: the owl's damage multiplier went up", () => {
    const miss = wrongWay(v2.spec, v3.spec, OWL_EASIER, v2.balance, v3.balance);
    expect(miss).toEqual([{ thing: "bosses:brass_owl", name: "Brass Owl", direction: "easier", paths: ["balance.brass_owl.damage"] }]);
    // A multiplier is put back to the stored one, and then nothing is left the wrong way.
    const held = holdDirection(v2.spec, v3.spec, OWL_EASIER, v2.balance, v3.balance);
    expect(held.reason).toBeUndefined();
    expect(held.restored).toEqual(["brass_owl.damage"]);
    expect(held.balance["brass_owl.damage"]).toBe(0.1);
    expect(held.balance["brass_owl.hp"]).toBe(0.8);
  });

  it("a tier moved the wrong way stops the publish with a reason naming the boss", () => {
    const after = structuredClone(v2.spec) as GameSpec;
    after.bosses.find((b) => b.id === "brass_owl")!.toughness += 1;
    const held = holdDirection(v2.spec, after, OWL_EASIER, v2.balance, v2.balance);
    expect(held.reason).toBe("We could not make the Brass Owl easier without making part of the fight harder, so we did not publish it. Your game is unchanged.");
  });

  it("harder holds the other way, and an op on the whole game holds every boss and enemy", () => {
    const harder: BalanceOp[] = [{ target: "boss", ref: "brass_owl", direction: "harder", steps: 1 }];
    expect(wrongWay(v2.spec, v3.spec, harder, v2.balance, v3.balance).map((m) => m.paths.length)).toEqual([10]);
    // "Make the game easier" (the commonest request): the owl's damage multiplier went up between these versions, and that is caught.
    const all = wrongWay(v2.spec, v3.spec, [{ target: "game", ref: "", direction: "easier", steps: 1 }], v2.balance, v3.balance);
    expect(all.flatMap((m) => m.paths)).toContain("balance.brass_owl.damage");
    const held = holdDirection(v2.spec, v3.spec, [{ target: "game", ref: "", direction: "easier", steps: 1 }], v2.balance, v3.balance);
    expect(held.restored).toContain("brass_owl.damage");
    expect(held.balance["brass_owl.damage"]).toBe(v2.balance["brass_owl.damage"]);
  });

  it("'Make the owl boss a bit easier' on version 2: no number of the owl ends up harder than in version 2", async () => {
    const judge: CheckBossFight = (s, id) => ({ measured: true, pass: true, difficulty: s.meta.difficulty, profile: "average", result: { ref: id, tries: 2, wonShare: 1, firstTryShare: 0.5, seconds: 40, hpLostPct: 50, verdict: "ok" } }) as never;
    const s = reviseSetup(v2.spec, "Make the owl boss a bit easier.", triageOut({ areas: ["balance"], balance: [{ target: "boss", ref: "brass_owl", direction: "easier", amount: "a_little" }] }), {}, { balance: v2.balance });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: judge, confirm: async () => ({ won: true, note: "stub" }) as never });
    expect(r.output.outcome).toBe("published");
    const before = owlNumbers(v2.spec, v2.balance);
    const after = owlNumbers(r.output.bundle!.spec, r.output.bundle!.balance);
    for (const k of Object.keys(before)) expect(after[k], k).toBeLessThanOrEqual(before[k]!);
    expect(after.damage).toBeLessThanOrEqual(0.1);
    expect(wrongWay(v2.spec, r.output.bundle!.spec, OWL_EASIER, v2.balance, r.output.bundle!.balance)).toEqual([]);
    expect(r.output.changes.join(" ")).toMatch(/Brass Owl is easier to beat/);
    expect(r.output.changes.join(" ")).not.toMatch(/higher|harder/);
  }, 240_000);
});

describe("a rename to the name a thing already has", () => {
  const cr = load("cannery-row", "bundle.json");
  const request = "Rename the rival gang boss to Silas Crane and make him talk more before the last fight.";

  it("is said on its own line, not reported as a rename", () => {
    expect(alreadyLines(cr.spec, request, [])).toEqual(["Silas Crane already has that name, so nothing needed renaming."]);
  });

  it("is not said when the rename gives the name, or for a name that is new", () => {
    expect(alreadyLines(cr.spec, request, [["Nell", "Silas Crane"]])).toEqual([]);
    expect(alreadyLines(cr.spec, "Rename Silas Crane to Vic Mallory.", [])).toEqual([]);
    expect(alreadyLines(cr.spec, "Make Silas Crane talk more.", [])).toEqual([]);
  });

  it("is the reason when nothing else changed", async () => {
    const s = reviseSetup(cr.spec, "Rename the rival gang boss to Silas Crane.", triageOut({ areas: ["text"], rename: true, renameOnly: true }), {}, { balance: cr.balance });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock });
    expect(r.output.outcome).toBe("unchanged");
    expect(r.output.reason).toBe("Silas Crane already has that name, so nothing needed renaming.");
    expect(r.output.changes).toEqual([]);
  }, 120_000);
});
