/**
 * "Add a shopkeeper in the first village who sells a stronger claw." on Shellbound version 3 (round D, 17 Dec 2026,
 * GitHub #264) ended "The new version also changed parts of the game you did not ask about". The cause: the
 * published game misses one design goal of its own brief (a checklist line about delivering the lanterns), the
 * build of the edit spent a model repair round on it, and that round changed a step of the main quest. A revision
 * no longer spends a model round on a goal nobody asked about. The stored bundle, the real verification, fake models.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameBundle } from "@gen/spec";
import { changesOf } from "./cover";
import { factLines } from "./asked";
import { runRevisionDetailed } from "./run";
import { reviseSetup, triageOut, type EditAnswer } from "./testkit";

const bundle = JSON.parse(readFileSync(path.join(__dirname, "../../../../docs/study/2026-12-16/data/tide-knight/bundle-v3.json"), "utf8")) as GameBundle;
const stored = parseSpec(bundle.spec);
const REQUEST = "Add a shopkeeper in the first village who sells a stronger claw.";

type Rec = Record<string, unknown>;
/** What the rewrite of the live edit did, kept small: a new shopkeeper in the village who sells what Pip sells. */
const edits: Record<string, EditAnswer> = {
  revise_skeleton_people: (cur) => {
    const pip = (cur.npcs as Rec[]).find((n) => n.id === "pip")!;
    return { ...cur, npcs: [...(cur.npcs as Rec[]), { ...pip, id: "marn", name: "Marn", role: "clawsmith and shopkeeper" }] };
  },
};

describe("a shopkeeper added to a published game that misses a design goal of its own", () => {
  it("is published without a model repair round, and the main quest keeps every step", async () => {
    const s = reviseSetup(stored, REQUEST, triageOut({ areas: ["items"], adds: true, concerns: ["tidewhistle_village", "pip"] }), edits, { balance: bundle.balance ?? {} });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, storedFails: async () => false });
    expect(s.models.calls.filter((c) => c.startsWith("repair"))).toEqual([]);
    expect(r.output.reason).toBeUndefined();
    expect(r.output.outcome).toBe("published");
    const after = r.output.bundle!.spec;
    expect(after.npcs.some((n) => n.id === "marn" && (n.shop ?? []).length > 0)).toBe(true);
    const quest = (x: typeof stored) => x.quests.find((q) => q.id === "light_the_whale")!.stages.map((st) => st.objective);
    expect(quest(after)).toEqual(quest(stored));
  }, 600_000);

  it("the check call is told who sells what", () => {
    const after = structuredClone(stored);
    const pip = after.npcs.find((n) => n.id === "pip")!;
    after.npcs.push({ ...structuredClone(pip), id: "marn", name: "Marn" });
    const lines = factLines(stored, after, changesOf(stored, after, { balanceBefore: {}, balanceAfter: {} }), []);
    expect(lines.some((l) => /^Marn \(a new character\) in Tidewhistle Village sells: /.test(l))).toBe(true);
    // A shop that did not change is no fact.
    expect(lines.some((l) => l.startsWith("Pip"))).toBe(false);
  });
});
