/**
 * What was asked against what was made (asked.ts; study 2026-12-14-b issues #200 and #207, the lead's rule T3).
 * Straw Sentinel version 1: "Make it nine waves, with the Harvest Moon Stag only in the last one." on the section
 * path, with fake models whose edit answers make nine waves and write the two misleading lines of the live edit
 * (Pip's "The Stag only comes after the last wave." and the Stag Hill banner "Wave 9: the Autumn Moon Stag waits"),
 * and a fake `revise_check` answer that marks the Stag part not done. Fog and Rye: "Rename the rival gang boss to
 * Silas Crane and make him talk more before the last fight." on the direct path.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { collectText } from "@gen/verify";
import { build, type RepairResult } from "../stages/repair";
import { pathForKey } from "../text/keys";
import { runRevisionDetailed } from "./run";
import { askedAgainstMade, byCode, cleanParts, namesThing, notDoneLine, restoreNamedText, wordsSaid, type AskPart } from "./asked";
import { keywordTriage, normalise } from "./triage";
import { offeredLines, reviseSetup, runFor, triageOut, type EditAnswer } from "./testkit";
import { changesOf } from "./cover";
import type { CheckBossFight } from "./confirm";

const study = path.join(__dirname, "../../../../docs/study/2026-12-14-b/data");
const load = (slug: string, f: string) => JSON.parse(readFileSync(path.join(study, slug, f), "utf8")) as { spec: unknown; balance?: Record<string, number> };
const v1: GameSpec = parseSpec(load("pumpkin-watch", "bundle.json").spec);
const fogFile = load("cannery-row", "bundle.json");
const fog: GameSpec = parseSpec(fogFile.spec);
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const unmeasured: CheckBossFight = (spec) => ({ measured: false, pass: false, difficulty: spec.meta.difficulty, profile: "average" });

/** Verification replaced: the game as built, with one won playtest and no repair (bundles.test.ts). */
const passes = async (run: Parameters<typeof build>[0], sections: Parameters<typeof build>[1]): Promise<RepairResult> => {
  const out = build(run, sections).spec;
  return {
    spec: out, sections, rounds: 0, degraded: [], compileRepairs: [], changes: [],
    report: { ok: true, issues: [], playtests: [{ seed: 1, outcome: "won", seconds: 60, kills: 0, damageTaken: 0, questsDone: out.quests.map((x) => x.id), regionsVisited: out.regions.map((r) => r.id), bossFights: {} } as never], balance: {}, checklist: [], ms: 0 },
    ladder: { path: "first", fullRuns: 1, seeds: [], fixes: [], codes: new Set(), runs: [], steps: [], cut: [], authoredRegions: out.regions.length },
  } as unknown as RepairResult;
};

/* ------------------------------------------------------------ Straw Sentinel */

const STAG = "Make it nine waves, with the Harvest Moon Stag only in the last one.";
const PARTS = [
  { ask: "Make it nine waves", kind: "other", ref: "pumpkin_patch" },
  { ask: "the Harvest Moon Stag only in the last one", kind: "move", ref: "harvest_moon_stag" },
] as const;
const stagTriage = () => triageOut({ areas: ["places", "enemies", "text", "missions"], concerns: ["pumpkin_patch", "harvest_moon_stag", "pip", "stag_hill"], parts: PARTS.map((p) => ({ ...p })) });

const pipDialogue = v1.dialogues.findIndex((d) => d.id === v1.npcs.find((n) => n.id === "pip")!.dialogue);
const PIP_PUBLISHED = v1.dialogues[pipDialogue]!.nodes[1]!.text;
const PIP_WRITTEN = "Survive 9 waves, then head on to Stag Hill. The Stag only comes after the last wave. I will wait here. Very bravely.";
const BANNER_PUBLISHED = v1.regions.find((r) => r.id === "stag_hill")!.intro;
const BANNER_WRITTEN = "Stag Hill: Wave 9: the Autumn Moon Stag waits in the stone circle.";

type Rec = Record<string, unknown>;
const list = (cur: Rec, k: string) => (cur[k] as Rec[] | undefined) ?? [];

/** The live edit's answers: nine waves, the first step's count, and the two misleading lines. `waves: false` makes no wave change. */
function stagEdits(o: { waves?: boolean } = {}): Record<string, EditAnswer> {
  const waves = o.waves !== false;
  return {
    revise_encounters: (cur) => ({ bosses: [], regions: waves ? list(cur, "regions").filter((r) => r.region === "pumpkin_patch").map((r) => ({ ...r, waveCount: 9 })) : [] }),
    revise_skeleton_logic: (cur) => ({
      quests: waves ? list(cur, "quests").filter((q) => q.id === "guard_the_field").map((q) => ({ ...q, stages: (q.stages as Rec[]).map((st, i) => (i === 0 ? { ...st, text: "Survive 9 waves in the Pumpkin Patch", objective: { ...(st.objective as Rec), n: 9 } } : st)) })) : [],
      objects: [], win: cur.win,
    }),
    revise_skeleton_regions: (cur) => ({ regions: list(cur, "regions").filter((r) => r.id === "stag_hill").map((r) => ({ ...r, intro: BANNER_WRITTEN })), start: cur.start }),
    revise_narrative: (cur) => ({
      dialogues: list(cur, "dialogues").filter((d) => d.id === v1.dialogues[pipDialogue]!.id).map((d) => ({ ...d, nodes: (d.nodes as Rec[]).map((n, i) => (i === 1 ? { ...n, text: PIP_WRITTEN } : n)) })),
    }),
  };
}

const stagNotDone = { revise_check: () => ({ verdicts: [{ part: 2, verdict: "not_done", reason: "The Stag still waits on Stag Hill after the waves" }] }) };

async function stagRun(edits: Record<string, EditAnswer>, fail: string[] = []) {
  const s = reviseSetup(v1, STAG, stagTriage(), edits, { fail, balance: load("pumpkin-watch", "bundle.json").balance ?? {} });
  const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, verify: passes as never, check: unmeasured, storedFails: async () => false });
  return { ...r, calls: s.models.calls };
}

const pipLine = (spec: GameSpec) => spec.dialogues.find((d) => d.id === v1.dialogues[pipDialogue]!.id)!.nodes[1]!.text;
const banner = (spec: GameSpec) => spec.regions.find((r) => r.id === "stag_hill")!.intro;

describe("Straw Sentinel: nine waves, with the Stag only in the last one (issue #200)", () => {
  it("is published with the Stag's \"Not done:\" line first, the waves line, and the published wording of the lines that name the Stag", async () => {
    const r = await stagRun({ ...stagEdits(), ...stagNotDone });
    expect(r.debug.path).toBe("sections");
    expect(r.output.outcome).toBe("published");
    expect(r.output.uncounted).toBeUndefined();
    const changes = r.output.changes;
    expect(changes[0]).toBe("Not done: the Harvest Moon Stag only in the last one: the Stag still waits on Stag Hill after the waves.");
    expect(changes.filter((l) => l.startsWith("Not done:"))).toHaveLength(1);
    expect(changes.slice(1).join("\n")).toMatch(/9 waves|nine waves|waves/);
    const spec = r.output.bundle!.spec;
    expect(spec.regions.find((x) => x.id === "pumpkin_patch")!.waves!.count).toBe(9);
    // The lines the edit wrote that name the Stag are back to their published wording.
    expect(pipLine(spec)).toBe(PIP_PUBLISHED);
    expect(banner(spec)).toBe(BANNER_PUBLISHED);
    expect(JSON.stringify(spec)).not.toContain("The Stag only comes after the last wave");
    // The waves part was decided by code; only the Stag part went to the one check call.
    expect(r.calls.filter((c) => c === "revise_check")).toHaveLength(1);
  }, 240_000);

  it("the check call alone saying that nothing was made of a game that changed refuses nothing and writes no line", async () => {
    // Both parts left to the model (kind "other", no count for code to read), the game did change, the model says no.
    const s = reviseSetup(v1, STAG, triageOut({ areas: ["places", "enemies", "text", "missions"], concerns: ["pumpkin_patch", "stag_hill"], parts: [{ ask: "make the patch feel busier", kind: "other", ref: "" }, { ask: "make the hill feel emptier", kind: "other", ref: "" }] }),
      { ...stagEdits(), revise_check: () => ({ verdicts: [{ part: 1, verdict: "not_done", reason: "no facts show it" }, { part: 2, verdict: "not_done", reason: "no facts show it" }] }) },
      { balance: load("pumpkin-watch", "bundle.json").balance ?? {} });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, verify: passes as never, check: unmeasured, storedFails: async () => false });
    expect(s.models.calls).toContain("revise_check");
    expect(r.output.outcome).toBe("published");
    expect(r.output.changes.filter((l) => l.startsWith("Not done:"))).toEqual([]);
    expect(r.output.reason ?? "").not.toMatch(/no facts/);
  }, 240_000);

  it("a verdict whose reason speaks of the checker's own inputs is no verdict", async () => {
    const r = await stagRun({ ...stagEdits(), revise_check: () => ({ verdicts: [{ part: 2, verdict: "not_done", reason: "the facts don't show that the Stag moved" }] }) });
    expect(r.output.outcome).toBe("published");
    expect(r.output.changes.filter((l) => l.startsWith("Not done:"))).toEqual([]);
  }, 240_000);

  it("ends unsupported and uncounted when no part of the request was made", async () => {
    const r = await stagRun({ ...stagEdits({ waves: false }), ...stagNotDone });
    expect(r.output.outcome).toBe("unsupported");
    expect(r.output.uncounted).toBe(true);
    expect(r.output.bundle).toBeUndefined();
    expect(r.output.reason).toBe("We could not make that change: Pumpkin Patch still has eight waves; the Stag still waits on Stag Hill after the waves. Nothing was changed.");
  }, 240_000);

  it("with the check call failing, the edit is published as before: no part is marked and no line is put back", async () => {
    const r = await stagRun(stagEdits(), ["revise_check"]);
    expect(r.calls).toContain("revise_check");
    expect(r.output.outcome).toBe("published");
    expect(r.output.changes.some((l) => l.startsWith("Not done:"))).toBe(false);
    expect(pipLine(r.output.bundle!.spec)).toBe(PIP_WRITTEN);
    expect(r.debug.notes.join("\n")).toMatch(/check of the request's parts failed/);
  }, 240_000);
});

/* ------------------------------------------------------------------ Fog and Rye */

const CRANE = "Rename the rival gang boss to Silas Crane and make him talk more before the last fight.";
const craneTriage = () => triageOut({
  areas: ["text"], rename: true, renames: [{ from: "the rival gang boss", to: "Silas Crane" }], concerns: ["silas_crane"],
  parts: [{ ask: "Rename the rival gang boss to Silas Crane", kind: "text", ref: "silas_crane" }, { ask: "make him talk more before the last fight", kind: "text", ref: "silas_crane" }],
});
const bossIntro = fog.bosses.find((b) => b.id === "silas_crane")!.intro;
/** A text answer that writes `lines` (by spec path) into the offered lines at those paths (truth.test.ts). */
const writeLines = (spec: GameSpec, lines: Record<string, string>): EditAnswer => (_cur, req) => ({
  rewrites: offeredLines(req).flatMap((l) => {
    const p = pathForKey(spec, l.key);
    return p && lines[p] !== undefined ? [{ key: l.key, text: lines[p]! }] : [];
  }),
});
const introPath = `bosses[${fog.bosses.findIndex((b) => b.id === "silas_crane")}].intro`;

async function craneRun(intro: string, check?: EditAnswer) {
  const s = reviseSetup(fog, CRANE, craneTriage(), { revise_text: writeLines(fog, { [introPath]: intro }), ...(check ? { revise_check: check as EditAnswer } : {}) } as Record<string, EditAnswer>, { balance: fogFile.balance ?? {} });
  const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: unmeasured });
  return { ...r, calls: s.models.calls };
}

describe("Fog and Rye: the name he has, and \"talk more\" (issue #207)", () => {
  it("the reader keeps the rename to his own name as already named", () => {
    const t = normalise(craneTriage(), fog, CRANE);
    expect(t.alreadyNamed).toEqual(["Silas Crane"]);
    expect(t.parts).toHaveLength(2);
  });

  it("a rewrite that adds no words: \"talk more\" is not done by code, nothing was made, and the already-named sentence is said once", async () => {
    // The same number of words, other wording.
    const same = bossIntro.split(" ").reverse().join(" ");
    expect(same.split(/\s+/).length).toBe(bossIntro.split(/\s+/).length);
    const r = await craneRun(same);
    expect(r.debug.path).toBe("direct");
    expect(r.calls).not.toContain("revise_check");
    expect(r.output.outcome).toBe("unsupported");
    expect(r.output.uncounted).toBe(true);
    expect(r.output.reason).toMatch(/^We could not make that change: Silas Crane says no more than before\. Nothing was changed\./);
    expect(r.output.reason!.match(/already has that name/g)).toHaveLength(1);
    expect(r.output.reason).not.toMatch(/Not done: Rename/);
  }, 240_000);

  it("a few words more (46 to 51 in the live edit): published, with one \"Not done:\" line for talking more and none for the rename", async () => {
    const r = await craneRun(`${bossIntro} Now you pay me back.`);
    expect(r.output.outcome).toBe("published");
    const changes = r.output.changes;
    expect(changes[0]).toBe("Not done: make him talk more before the last fight: Silas Crane says only a few words more than before.");
    expect(changes).toContain("Silas Crane already has that name, so nothing needed renaming.");
    expect(changes.filter((l) => l.startsWith("Not done:"))).toHaveLength(1);
    expect(changes.join("\n")).not.toMatch(/Not done: Rename/);
  }, 240_000);
});

/* ------------------------------------------------------------------------ units */

describe("the parts and the code's verdicts", () => {
  it("the reader's parts are cleaned: empties and repeats dropped, kinds and refs checked, at most six", () => {
    const raw = [
      { ask: "  ", kind: "text", ref: "" },
      { ask: "Make it nine waves", kind: "count", ref: "Pumpkin Patch" },
      { ask: "make it nine waves", kind: "other", ref: "" },
      ...Array.from({ length: 8 }, (_, i) => ({ ask: `part ${i}`, kind: "add", ref: "no_such_thing" })),
    ];
    const parts = cleanParts(v1, raw);
    expect(parts).toHaveLength(6);
    expect(parts[0]).toEqual({ ask: "Make it nine waves", kind: "other", ref: "pumpkin_patch" });
    expect(parts[1]).toEqual({ ask: "part 0", kind: "add", ref: "" });
  });

  it("the keyword reading gives one part: the whole request", () => {
    expect(keywordTriage(v1, STAG).parts).toEqual([{ ask: STAG, kind: "other", ref: "" }]);
  });

  it("a line names the Stag by its name or its last word, not through Stag Hill", () => {
    const others = ["Stag Hill", "Pumpkin Patch"];
    expect(namesThing("The Stag only comes after the last wave.", "Autumn Moon Stag", others)).toBe(true);
    expect(namesThing("Stag Hill: Wave 9: the Autumn Moon Stag waits.", "Autumn Moon Stag", others)).toBe(true);
    expect(namesThing("Hold the Pumpkin Patch, then head on to Stag Hill.", "Autumn Moon Stag", others)).toBe(false);
  });

  it("a line with no published counterpart is left; one with a published counterpart goes back", () => {
    const after = clone(v1);
    after.regions.find((r) => r.id === "stag_hill")!.intro = BANNER_WRITTEN;
    after.dialogues[pipDialogue]!.nodes.push({ ...after.dialogues[pipDialogue]!.nodes[1]!, id: "new_node", text: "The Stag comes last." } as never);
    const back = restoreNamedText(v1, after, ["harvest_moon_stag"]);
    expect(back).toEqual(["regions{stag_hill}.intro"]);
    expect(after.regions.find((r) => r.id === "stag_hill")!.intro).toBe(BANNER_PUBLISHED);
    expect(after.dialogues[pipDialogue]!.nodes.some((n) => n.text === "The Stag comes last.")).toBe(true);
  });

  it("difficulty, additions, removals and counts are decided by code, with the direction", () => {
    const harder = clone(v1);
    const stag = harder.bosses.find((b) => b.id === "harvest_moon_stag")!;
    stag.toughness = Math.min(5, stag.toughness + 1);
    const facts = (after: GameSpec, tri = keywordTriage(v1, "x")) => ({ before: v1, after, tri, changes: changesOf(v1, after) });
    const part = (ask: string, kind: AskPart["kind"], ref = ""): AskPart => ({ ask, kind, ref });
    expect(byCode(part("make the Stag harder", "difficulty", "harvest_moon_stag"), facts(harder))?.verdict).toBe("done");
    expect(byCode(part("make the Stag easier", "difficulty", "harvest_moon_stag"), facts(harder))).toEqual({ verdict: "not_done", reason: "Autumn Moon Stag ended up harder, not easier" });
    expect(byCode(part("make the Stag easier", "difficulty", "harvest_moon_stag"), facts(v1))).toEqual({ verdict: "not_done", reason: "nothing about how hard Autumn Moon Stag is changed" });
    expect(byCode(part("add a scarecrow friend", "add"), facts(v1))).toEqual({ verdict: "not_done", reason: "nothing new was added to the game" });
    expect(byCode(part("remove Pip", "remove", "pip"), facts(v1))).toEqual({ verdict: "not_done", reason: "Pip is still in the game" });
    expect(byCode(part("Make it nine waves", "other"), facts(v1))).toEqual({ verdict: "not_done", reason: "Pumpkin Patch still has eight waves" });
    // A count with a second ask joined to it is left to the model.
    expect(byCode(part("nine waves with the Stag in the last", "other"), facts(v1))).toBeUndefined();
  });

  it("the model check is skipped when code decided every part", async () => {
    const after = clone(v1);
    after.regions.find((r) => r.id === "pumpkin_patch")!.waves!.count = 9;
    after.npcs = after.npcs.filter((n) => n.id !== "pip");
    const s = reviseSetup(v1, "Nine waves and remove Pip", null);
    const tri = { ...keywordTriage(v1, "Nine waves and remove Pip"), parts: [{ ask: "nine waves", kind: "other" as const, ref: "" }, { ask: "remove Pip", kind: "remove" as const, ref: "pip" }] };
    const made = await askedAgainstMade(runFor(s), tri, "Nine waves and remove Pip", v1, after);
    expect(made.asked).toBe(false);
    expect(s.models.calls).not.toContain("revise_check");
    expect(made.verdicts.map((v) => [v.verdict, v.by])).toEqual([["done", "code"], ["done", "code"]]);
    expect(made.lines).toEqual([]);
    expect(made.none).toBeUndefined();
  });

  it("words said count a character's dialogue and a boss's own lines", () => {
    expect(wordsSaid(fog, "silas_crane")).toBeGreaterThan(20);
    const more = clone(fog);
    more.bosses.find((b) => b.id === "silas_crane")!.intro += " One more.";
    expect(wordsSaid(more, "silas_crane")).toBe(wordsSaid(fog, "silas_crane") + 2);
    expect(collectText(fog).length).toBeGreaterThan(0);
  });

  it("the line reads in the creator's words with the reason", () => {
    expect(notDoneLine("the Stag only in the last one.", "the Stag still waits on Stag Hill.")).toBe("Not done: the Stag only in the last one: the Stag still waits on Stag Hill.");
  });
});
