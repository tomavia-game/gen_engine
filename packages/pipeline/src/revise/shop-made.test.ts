/**
 * What the published shopkeeper edit of Shellbound held (version 4, round D's confirming run; GitHub #289), replayed
 * from version 3 with the rewrite the live models gave, part by part: the people part named the new shopkeeper
 * "Barnaby", the dialogue part wrote his talk for "dune_clawsmith", the item's line said to buy the claw "at Pip's
 * Stall", and a weapon was added that nothing gives. The stored bundles; fake models; verification replaced.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameBundle, type GameSpec } from "@gen/spec";
import { build, type RepairResult } from "../stages/repair";
import { attachOrphans } from "../compile/orphans";
import { compile } from "../compile/compile";
import { decompile } from "../compile/decompile";
import { byCode, newGoods } from "./asked";
import { changesOf } from "./cover";
import { retuneLines, runRevisionDetailed } from "./run";
import { mendSources } from "./truth";
import { reviseSetup, triageOut, type EditAnswer } from "./testkit";

const dir = path.join(__dirname, "../../../../docs/study/2026-12-16/data/tide-knight");
const load = (f: string) => JSON.parse(readFileSync(path.join(dir, f), "utf8")) as GameBundle;
const v3b = load("bundle-v3.json");
const v3 = parseSpec(v3b.spec);
const v4 = parseSpec(load("bundle-v4.json").spec);
const REQUEST = "Add a shopkeeper in the first village who sells a stronger claw.";
const PITCH = "I sell the Sharp Claw. It makes your Claw Pinch hit harder. Pay in Sea Glass at my stall in Tidewhistle Village.";

type Rec = Record<string, unknown>;
const list = (cur: Rec, k: string) => (cur[k] as Rec[] | undefined) ?? [];
const edits: Record<string, EditAnswer> = {
  revise_skeleton_people: (cur) => ({
    ...cur,
    npcs: [...list(cur, "npcs"), { id: "barnaby", name: "Barnaby", role: "claw smith and shopkeeper", lookTags: "stout grey hermit crab elder, leather apron", personality: "Gruff and kind.", voice: "Short, steady sentences.", wants: "Sea Glass for his forge, and to see a small knight win with a claw he made.", region: "tidewhistle_village", at: "the_far_lighthouse_view", shop: [{ item: "sharp_claw_item", price: 25 }, { item: "kelp_cake", price: 5 }] }],
    items: [...list(cur, "items"), { id: "sharp_claw_item", name: "Sharp Claw", kind: "upgrade", lookTags: "polished silver crab claw", ref: "sharp_claw", n: 0 }],
  }),
  revise_skeleton_fighters: (cur) => ({ ...cur, weapons: [...list(cur, "weapons"), { id: "strong_claw", name: "Strong Claw", kind: "melee_swing", lookTags: "big red crab claw swing", damage: 4, speed: 3, range: 3, knockback: 3, element: "none", count: 3, spread: 0, pierce: 0, bounce: 0, homing: false, arc: false }] }),
  revise_narrative: (cur) => ({
    ...cur,
    dialogues: [...list(cur, "dialogues"), { id: "dune_clawsmith_talk", npc: "dune_clawsmith", starts: [{ node: "first", if: [{ test: "flag", ref: "met_dune_clawsmith", op: "not", n: 0 }] }, { node: "repeat", if: [] }], nodes: [
      { id: "first", who: "dune_clawsmith", text: PITCH, emote: "happy", next: "end", choices: [], do: [{ do: "set_flag", ref: "met_dune_clawsmith", n: 0, at: "", text: "" }] },
      { id: "repeat", who: "dune_clawsmith", text: "The Sharp Claw makes your Claw Pinch hit harder. Pay in Sea Glass.", emote: "neutral", next: "end", choices: [], do: [] },
    ] }],
  }),
  revise_tables: (cur) => ({ ...cur, items: [...list(cur, "items"), { id: "sharp_claw_item", desc: "Makes your Claw Pinch hit harder. Buy it at Pip's Stall in Tidewhistle Village for Sea Glass." }] }),
};

type B = Parameters<typeof build>;
/** Verification replaced: the game as built, one won playtest, and the Tangle Eel measured softer than published. */
const passes = async (run: B[0], sections: B[1]): Promise<RepairResult> => {
  const out = build(run, sections).spec;
  return {
    spec: out, sections, rounds: 0, degraded: [], compileRepairs: [], changes: [],
    report: { ok: true, issues: [], playtests: [{ seed: 1, outcome: "won", seconds: 60, kills: 0, damageTaken: 0, questsDone: out.quests.map((x) => x.id), regionsVisited: out.regions.map((r) => r.id), bossFights: {} } as never], balance: { ...(v3b.balance ?? {}), "tangle_eel.damage": 0.77 }, checklist: [], ms: 0 },
    ladder: { path: "first", fullRuns: 1, seeds: [], fixes: [], codes: new Set(), runs: [], steps: [], cut: [], authoredRegions: out.regions.length },
  } as unknown as RepairResult;
};

describe("the published version 4 holds the faults", () => {
  it("a rule for nobody, a weapon nothing gives, and a line that names the wrong place to buy", () => {
    expect(v4.rules.some((r) => r.id === "auto_dune_clawsmith_talk_first" && r.on === "timer")).toBe(true);
    expect(v4.npcs.some((n) => n.id === "dune_clawsmith")).toBe(false);
    expect(JSON.stringify({ ...v4, weapons: [] })).not.toContain('"strong_claw"');
    expect(v4.items.find((i) => i.id === "sharp_claw_item")!.desc).toContain("Pip's Stall");
    expect(v4.npcs.find((n) => n.id === "pip")!.shop.some((g) => g.item === "sharp_claw_item")).toBe(false);
  });
});

describe("each fault at its cause", () => {
  it("a greeting nobody can open makes no timer rule; a narrator's check that sets a flag the game reads still does", () => {
    const spec = structuredClone(v4) as GameSpec;
    spec.rules = spec.rules.filter((r) => r.id !== "auto_dune_clawsmith_talk_first");
    const before = spec.rules.length;
    attachOrphans(spec, () => {});
    expect(spec.rules.length).toBe(before);
    // The same conversation, with its flag read by a rule elsewhere: a check the game needs, so it still happens.
    spec.rules.push({ id: "reads_it", on: "flag_set", ref: "met_dune_clawsmith", n: 0, if: [], once: true, do: [{ do: "toast", ref: "", n: 0, at: "", text: "Noted." }] } as never);
    attachOrphans(spec, () => {});
    expect(spec.rules.some((r) => r.on === "timer" && r.id.startsWith("auto_dune_clawsmith_talk"))).toBe(true);
  });

  it("the item's line takes the true seller, with no model call", () => {
    const m = mendSources(v3, v4);
    const desc = m.spec.items.find((i) => i.id === "sharp_claw_item")!.desc;
    expect(desc).not.toContain("Pip");
    expect(desc).toContain("Barnaby");
    expect(desc).toContain("Makes your Claw Pinch hit harder.");
    expect(m.lines).toHaveLength(1);
    // A line of the published game is never touched here.
    expect(mendSources(v4, v4).lines).toEqual([]);
  });

  it("a shopkeeper who sells an upgrade that raises damage sells a stronger claw: decided by code", () => {
    expect(newGoods(v3, v4).map((g) => `${g.seller}:${g.item}`)).toEqual(["Barnaby:sharp_claw_item", "Barnaby:kelp_cake"]);
    const f = { before: v3, after: v4, tri: triageOut({}) as never, changes: changesOf(v3, v4, { balanceBefore: {}, balanceAfter: {} }) };
    expect(byCode({ ask: "The shopkeeper sells a stronger claw", kind: "add", ref: "" }, f as never)).toEqual({ verdict: "done", reason: "" });
    // Kelp cakes alone would not be a stronger claw, and that is said precisely.
    const cakes = structuredClone(v4) as GameSpec;
    cakes.npcs.find((n) => n.id === "barnaby")!.shop = [{ item: "kelp_cake", price: 5 }];
    expect(byCode({ ask: "The shopkeeper sells a stronger claw", kind: "add", ref: "" }, { ...f, after: cakes } as never)).toEqual({ verdict: "partly", reason: "Barnaby sells Kelp Cake, and none of it makes an attack stronger" });
    // Nothing new to buy at all.
    expect(byCode({ ask: "Add a shop that sells a stronger claw", kind: "add", ref: "" }, { ...f, after: v3 } as never)?.verdict).toBe("not_done");
  });

  it("a fight the playtest re-balanced unasked is said as that", () => {
    expect(retuneLines(v4, { "tangle_eel.damage": 1 }, { "tangle_eel.damage": 0.77 })).toEqual(["Our playtest of the new version re-balanced the Tangle Eel, which now hits softer: you did not ask for this, and it keeps the game one our test player can finish."]);
    expect(retuneLines(v4, { "tangle_eel.damage": 1 }, { "tangle_eel.damage": 1 })).toEqual([]);
  });
});

describe("the same rewrite on version 3, with the fixes", () => {
  it("is published with one shopkeeper who speaks his own lines, the true place to buy, no rule for nobody and no unused weapon", async () => {
    const s = reviseSetup(v3, REQUEST, triageOut({ areas: ["items", "text"], adds: true, concerns: ["tidewhistle_village", "pip"], parts: [{ ask: "The shopkeeper sells a stronger claw", kind: "add", ref: "" }] }), edits, { balance: v3b.balance ?? {} });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, storedFails: async () => false, verify: passes as never });
    expect(r.output.reason).toBeUndefined();
    expect(r.output.outcome).toBe("published");
    const after = r.output.bundle!.spec;
    // One shopkeeper, who runs the talk written for him under another name and speaks it himself.
    const barnaby = after.npcs.find((n) => n.id === "barnaby")!;
    const talk = after.dialogues.find((d) => d.id === barnaby.dialogue)!;
    expect(talk.nodes.some((n) => n.text.startsWith("I sell the Sharp Claw"))).toBe(true);
    expect(talk.nodes.every((n) => n.who === "barnaby")).toBe(true);
    expect(after.dialogues.filter((d) => /barnaby|clawsmith/.test(d.id))).toHaveLength(1);
    // No rule on a timer says his lines.
    expect(after.rules.filter((x) => x.on === "timer" && !v3.rules.some((y) => y.id === x.id))).toEqual([]);
    // The weapon nothing gives is not in the game, and not in the list.
    expect(after.weapons.map((w) => w.id)).toEqual(v3.weapons.map((w) => w.id));
    // The line says where the claw is really bought.
    const desc = after.items.find((i) => i.id === "sharp_claw_item")!.desc;
    expect(desc).not.toContain("Pip");
    expect(desc).toContain("Barnaby");
    const changes = r.output.changes;
    expect(changes.filter((l) => l.startsWith("Not done:"))).toEqual([]);
    expect(changes.join("\n")).not.toMatch(/Strong Claw|fires on timer|damage lower/);
    expect(changes).toContain("Our playtest of the new version re-balanced the Tangle Eel, which now hits softer: you did not ask for this, and it keeps the game one our test player can finish.");
    expect(changes).toContain("Added a character: Barnaby.");
    expect(s.models.calls).not.toContain("revise_check");
  }, 240_000);

  it("a shopkeeper nobody wrote a line for says what he sells, not a note about what he wants", async () => {
    const s = reviseSetup(v3, REQUEST, triageOut({ areas: ["items"], adds: true, concerns: ["tidewhistle_village", "pip"] }), edits, { balance: v3b.balance ?? {} });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, storedFails: async () => false, verify: passes as never });
    expect(r.output.outcome).toBe("published");
    const after = r.output.bundle!.spec;
    const talk = after.dialogues.find((d) => d.id === after.npcs.find((n) => n.id === "barnaby")!.dialogue)!;
    expect(talk.nodes.map((n) => n.text)).toEqual(["I sell Sharp Claw and Kelp Cake."]);
  }, 240_000);
});

/** A stored game rebuilt with one more character nobody wrote a line for, and what else a test adds to its sections. */
const withFisher = (spec: GameSpec, more: (d: ReturnType<typeof decompile>) => void = () => {}) => {
  const d = decompile(spec);
  const npcs = d.skeleton.npcs as Rec[];
  npcs.push({ ...npcs[0]!, id: "old_fisher", name: "Old Fisher", shop: [] });
  more(d);
  return compile({ seed: spec.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables }).spec;
};

describe("review of the fixes (17 December)", () => {
  it("a narrator's scene that a rule opens stays the narrator's beside one silent character", () => {
    const spec = withFisher(v3, (d) => {
      (d.narrative.dialogues as Rec[]).push({ id: "harbour_scene", npc: "narrator", starts: [{ node: "a", if: [] }], nodes: [{ id: "a", who: "narrator", text: "Boats rock in the harbour. Walk east to the caves.", emote: "neutral", next: "end", choices: [], do: [] }] });
      (d.skeleton.rules as Rec[]).push({ id: "show_harbour", on: "enter_region", ref: v3.regions[0]!.id, n: 0, if: [], once: true, do: [{ do: "start_dialogue", ref: "harbour_scene", n: 0, at: "", text: "" }] });
    });
    expect(spec.npcs.find((n) => n.id === "old_fisher")!.dialogue).not.toBe("harbour_scene");
    expect(spec.dialogues.find((x) => x.id === "harbour_scene")!.nodes.every((n) => n.who === "narrator")).toBe(true);
  });

  it("a stored conversation nobody owns, which a stored rule already plays, is not handed to a character an edit adds", () => {
    const spec = withFisher(v4);
    expect(spec.npcs.find((n) => n.id === "old_fisher")!.dialogue).not.toBe("dune_clawsmith_talk");
    expect(spec.rules.some((r) => r.id === "auto_dune_clawsmith_talk_first")).toBe(true);
  });

  const facts = (after: GameSpec) => ({ before: v3, after, tri: triageOut({}) as never, changes: changesOf(v3, after, { balanceBefore: {}, balanceAfter: {} }) }) as never;
  const cakes = () => { const x = structuredClone(v4) as GameSpec; x.npcs.find((n) => n.id === "barnaby")!.shop = [{ item: "kelp_cake", price: 5 }]; return x; };

  it("a shop verdict checks what was asked for", () => {
    // Healing potions asked, a claw and cakes sold: not done by code.
    expect(byCode({ ask: "Add a shopkeeper who sells healing potions", kind: "add", ref: "" }, facts(v4))?.verdict).not.toBe("done");
    // The thing named and sold: done.
    expect(byCode({ ask: "Add a shopkeeper who sells kelp cake", kind: "add", ref: "" }, facts(cakes()))).toEqual({ verdict: "done", reason: "" });
    // Better armour is not judged by what makes an attack stronger.
    expect(byCode({ ask: "Add a merchant who sells better armour", kind: "add", ref: "" }, facts(cakes()))?.reason ?? "").not.toMatch(/attack/);
    // A place asked for, nothing sold: not "nobody sells anything new".
    const stall = structuredClone(v4) as GameSpec;
    stall.npcs.find((n) => n.id === "barnaby")!.shop = [];
    expect(byCode({ ask: "Add a stall in the square", kind: "add", ref: "" }, facts(stall))?.reason ?? "").not.toBe("nobody sells anything new");
  });

  it("an edit that only reorders items leaves a published line alone", () => {
    const moved = structuredClone(v4) as GameSpec;
    const i = moved.items.findIndex((x) => x.id === "sharp_claw_item");
    moved.items.unshift(...moved.items.splice(i, 1));
    expect(mendSources(v4, moved).lines).toEqual([]);
    // A line the edit did write is still mended, wherever its item stands.
    const fromV3 = structuredClone(moved) as GameSpec;
    expect(mendSources(v3, fromV3).lines).toHaveLength(1);
  });

  it("no re-balance line without a stored number on both sides", () => {
    expect(retuneLines(v4, {}, { "tangle_eel.damage": 0.77 })).toEqual([]);
    expect(retuneLines(v4, { "tangle_eel.damage": 1 }, {})).toEqual([]);
  });
});
