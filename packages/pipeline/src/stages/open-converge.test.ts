/**
 * The open-world ladder converges, and every item a mission stage asks for has a source (sky-shepherd job,
 * 2026-12-14: a peaceful "shepherd on sky islands" world failed after six full runs with nothing played; the
 * clean-up removed the finale's gate, the finale rules put it back, five times; the real cause was a stage
 * gathering wool the sheep only give once tamed and a stage asking for more lost lambs than the game puts down).
 *
 * The fixture shape is the job's, on the reference city with new names: a herd animal whose produce a story
 * stage gathers, a stage asking for more strays than it puts down, and the finale's way shut behind something
 * the story never hands out in time.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec, type Issue, type VerifyReport } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { staticCheck } from "@gen/verify";
import { settleFinale } from "../compile/open/seals";
import { settleSources } from "../compile/open/sources";
import { compile } from "../compile/compile";
import { decompile } from "../compile/decompile";
import { namedStages, openFailureReason, OPEN_REASON_MAX, OPEN_UNPROVEN, stageStep, surePath } from "./open-ladder";
import { degrade, endingFix, finaleSealHeld, islandsFix, settleByCode, sourceFix, specHash, TOLD } from "./repair";

const city = (): GameSpec => parseSpec(OPEN_FIXTURES.open_saltmarrow!);
const report = (issues: Issue[]): VerifyReport => ({ ok: false, issues, playtests: [], checklist: [], balance: {} }) as unknown as VerifyReport;
const err = (code: string, path: string, message: string): Issue => ({ code, severity: "error", path, message });
const quest = (s: GameSpec, id: string) => s.quests.find((q) => q.id === id)!;
const errorsOf = (s: GameSpec, code: string) => staticCheck(parseSpec(s)).issues.filter((i) => i.severity === "error" && i.code === code);

/** The city with a herd animal whose produce (fleece) a story stage gathers; nothing mined gives it. */
function fleeceCity(): GameSpec {
  const s = city();
  s.items.push({ id: "cloud_fleece", name: "Cloud Fleece", kind: "material", look: { tags: "soft white fleece" }, desc: "Soft fleece.", ref: "", n: 0 } as GameSpec["items"][number]);
  s.items.push({ id: "clover", name: "Clover", kind: "material", look: { tags: "green clover" }, desc: "Sweet clover.", ref: "", n: 0 } as GameSpec["items"][number]);
  s.creatures = [...(s.creatures ?? []), { id: "cloud_ewe", name: "Cloud Ewe", kind: "herd", look: { tags: "fluffy ewe" }, regions: [], abundance: 3, hp: 1, drops: [], food: "clover", gives: "cloud_fleece", vehicle: "", bite: 0, night: false }];
  quest(s, "m1_wheels").stages.push({ text: "Gather 3 Cloud Fleece", objective: { type: "gather", ref: "cloud_fleece", to: "", n: 3 }, then: [] });
  return parseSpec(s);
}

/** The city with a story stage that asks for 4 strays and puts down 2 (nothing gives a stray again and again). */
function strayCity(): GameSpec {
  const s = city();
  s.items.push({ id: "stray_kid", name: "Stray Kid", kind: "collectible", look: { tags: "small lost goat kid" }, desc: "A lost kid.", ref: "", n: 0 } as GameSpec["items"][number]);
  const lm = s.regions.find((r) => r.layout === "top_open")!.landmarks[0]!.id;
  quest(s, "m2_hot_cargo").stages.push({ text: "Collect 4 Stray Kids", objective: { type: "collect", ref: "stray_kid", to: "", n: 4 }, begin: [{ do: "spawn_item", ref: "stray_kid", n: 2, at: lm, text: "" }], then: [] });
  return parseSpec(s);
}

describe("sources at compile (compile/open/sources.ts)", () => {
  it("a gather of what a herd gives once tamed becomes a collect of a pickup the stage puts down, and the check passes", () => {
    const s = fleeceCity();
    expect(errorsOf(s, "open.stage_invalid").some((i) => /cloud_fleece/.test(i.message))).toBe(true);
    const lines: string[] = [];
    settleSources(s, (m) => lines.push(m));
    const st = quest(s, "m1_wheels").stages.at(-1)!;
    expect(st.objective).toMatchObject({ type: "collect", ref: "cloud_fleece", n: 3 });
    expect(st.begin).toContainEqual(expect.objectContaining({ do: "spawn_item", ref: "cloud_fleece", n: 3 }));
    expect(st.text).toBe("Collect 3 Cloud Fleece");
    expect(lines.join(" ")).toMatch(/Cloud Ewe gives it once a day when tame/);
    expect(errorsOf(s, "open.stage_invalid").filter((i) => /cloud_fleece/.test(i.message))).toEqual([]);
    // Idempotent.
    const again: string[] = [];
    settleSources(s, (m) => again.push(m));
    expect(again).toEqual([]);
  });

  it("compile applies it to the game as written (decompiled and compiled again)", () => {
    const d = decompile(fleeceCity());
    const { spec, repairs } = compile({ seed: 7, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, open: d.open });
    const st = spec.quests.flatMap((q) => q.stages).find((x) => x.objective.ref === "cloud_fleece")!;
    expect(st.objective.type).toBe("collect");
    expect(repairs.join(" ")).toMatch(/nothing mined gives cloud_fleece/);
    expect(errorsOf(spec, "open.stage_invalid").filter((i) => /cloud_fleece/.test(i.message))).toEqual([]);
  });

  it("a gather of what a hunted animal drops becomes a collect, except in a game that promised no fighting", () => {
    const s = fleeceCity();
    s.creatures!.find((c) => c.id === "cloud_ewe")!.kind = "prey";
    s.creatures!.find((c) => c.id === "cloud_ewe")!.drops = [{ item: "cloud_fleece", n: 1 }];
    s.creatures!.find((c) => c.id === "cloud_ewe")!.gives = "";
    const hunt = JSON.parse(JSON.stringify(s)) as GameSpec;
    settleSources(hunt, () => {});
    expect(quest(hunt, "m1_wheels").stages.at(-1)!.begin ?? []).toEqual([]);
    expect(quest(hunt, "m1_wheels").stages.at(-1)!.objective.type).toBe("collect");
    const peace = JSON.parse(JSON.stringify(s)) as GameSpec;
    peace.brief.checklist.push({ id: "c_peace", check: "uses_weapon_kind", ref: "none", n: 0, text: "No fighting." } as GameSpec["brief"]["checklist"][number]);
    settleSources(peace, () => {});
    expect(quest(peace, "m1_wheels").stages.at(-1)!.begin).toContainEqual(expect.objectContaining({ do: "spawn_item", ref: "cloud_fleece" }));
  });

  it("a collect that puts down fewer than it asks puts down as many as it asks; sourceFix does the same on a stored spec", () => {
    const s = strayCity();
    const r = sourceFix.apply(s);
    const st = quest(r.spec, "m2_hot_cargo").stages.at(-1)!;
    expect(st.begin).toContainEqual(expect.objectContaining({ do: "spawn_item", ref: "stray_kid", n: 4 }));
    expect(st.objective.n).toBe(4);
    expect(r.changes.join(" ")).toMatch(/asked for 4 stray_kid and put down 2/);
  });

  it("a hand-over of an item nothing gives gets a pickup where the mission is offered", () => {
    const s = city();
    s.items.push({ id: "brass_bell", name: "Brass Bell", kind: "quest", look: { tags: "bell" }, desc: "A bell.", ref: "", n: 0 } as GameSpec["items"][number]);
    const q = quest(s, "m1_wheels");
    q.stages.push({ text: "Bring the Brass Bell to Rook", objective: { type: "deliver", ref: "brass_bell", to: "rook_tamsin", n: 1 }, then: [] });
    settleSources(s, () => {});
    expect(q.stages.at(-1)!.begin).toContainEqual(expect.objectContaining({ do: "spawn_item", ref: "brass_bell", n: 1 }));
  });
});

describe("the finale's seal holds (compile/open/seals.ts)", () => {
  /** The tower's way in ungated, and a pass a story mission collects from a chest inside the tower. */
  function passCity(): GameSpec {
    const s = city();
    for (const r of s.regions) for (const c of r.connections) if (c.to === "nightjar_tower") delete c.gate;
    s.items.push({ id: "tower_pass", name: "Tower Pass", kind: "key", look: { tags: "keycard" }, desc: "Opens the tower.", ref: "", n: 0 } as GameSpec["items"][number]);
    s.objects.push({ id: "pass_chest", type: "chest", name: "Pass Chest", look: { tags: "safe" }, region: "nightjar_tower", at: "queen_office", item: "tower_pass", flag: "", text: "", hidden: false } as GameSpec["objects"][number]);
    quest(s, "m5b_ledger").stages.push({ text: "Collect the Tower Pass", objective: { type: "collect", ref: "tower_pass", to: "", n: 1 }, then: [] });
    return parseSpec(s);
  }
  it("a key whose only source is behind the way it would shut is not chosen: the seal is the mission before the finale", () => {
    const s = passCity();
    const changes = settleFinale(s);
    const way = s.regions.find((r) => r.id === "glass_mile")!.connections.find((c) => c.to === "nightjar_tower")!;
    expect(way.gate).toEqual({ kind: "quest", ref: "m5b_ledger", n: 1 });
    expect(changes.join(" ")).toMatch(/key tower_pass could never be had before the way in/);
  });
});

describe("the clean-up keeps the finale's seal (stages/repair.ts degrade)", () => {
  it("an unsatisfiable seal on the finale's way becomes the plain seal; a plain one stays", () => {
    const s = city();
    const ri = s.regions.findIndex((r) => r.id === "glass_mile");
    const ci = s.regions[ri]!.connections.findIndex((c) => c.to === "nightjar_tower");
    s.regions[ri]!.connections[ci]!.gate = { kind: "flag", ref: "never_set_flag", n: 1 };
    const path = `regions[${ri}].connections[${ci}].gate`;
    const d = degrade(s, report([err("progress.gate_unsatisfiable", path, "The flag gate can never be opened.")]));
    expect(d.spec.regions[ri]!.connections[ci]!.gate).toEqual({ kind: "quest", ref: "m5b_ledger", n: 1 });
    expect(d.removed.join(" ")).toMatch(/where the story ends/);
    const again = degrade(d.spec, report([err("progress.gate_unsatisfiable", path, "The quest gate can never be opened.")]));
    expect(again.spec.regions[ri]!.connections[ci]!.gate).toEqual({ kind: "quest", ref: "m5b_ledger", n: 1 });
    expect(finaleSealHeld(s, "glass_mile", "nightjar_tower")).toEqual({ kind: "quest", ref: "m5b_ledger", n: 1 });
    expect(finaleSealHeld(s, "harbor_row", "old_quarter")).toBeUndefined();
  });
});

describe("the stage a static error names is acted on before any gate (stages/open-ladder.ts)", () => {
  it("a stage cited in a chain of requirements gets its source, then its simpler form", () => {
    const s = strayCity();
    const qi = s.quests.findIndex((q) => q.id === "m2_hot_cargo");
    const k = s.quests[qi]!.stages.length;
    const rep = report([err("progress.gate_unsatisfiable", "regions[3].connections[1].gate", `The flag gate can never be opened: needs flag x ← stage ${k} of m2_hot_cargo (collect stray_kid) is never completed ← only 3 of the 4 stray_kid needed can be obtained.`)]);
    expect(namedStages(s, rep)).toEqual([{ quest: "m2_hot_cargo", stage: k - 1, direct: false, code: "progress.gate_unsatisfiable" }]);
    const tried = new Map<string, number>();
    const a = stageStep(s, rep, tried);
    expect(a.kind).toBe("simplify");
    expect(quest(a.spec, "m2_hot_cargo").stages[k - 1]!.begin).toContainEqual(expect.objectContaining({ ref: "stray_kid", n: 4 }));
    // With the source in place, the next call halves the count (the stage's simpler form).
    const b = stageStep(a.spec, rep, tried);
    expect(quest(b.spec, "m2_hot_cargo").stages[k - 1]!.objective.n).toBe(2);
    // A cited talk or reach is not the stage at fault: not named.
    const talk = report([err("win.unreachable", "win", "The win can never be met: stage 1 of m1_wheels (talk rook_tamsin) is never completed.")]);
    expect(namedStages(s, talk)).toEqual([]);
  });
});

describe("the sentence for the creator when the open ladder fails", () => {
  it("names the mission and what it lacks in the game's own words, under the code open.unproven", () => {
    const s = strayCity();
    const k = quest(s, "m2_hot_cargo").stages.length;
    const rep = report([err("win.unreachable", "win", `The win can never be met: stage ${k} of m2_hot_cargo (collect stray_kid) is never completed.`)]);
    expect(OPEN_UNPROVEN).toBe("open.unproven");
    expect(openFailureReason(s, rep, s.quests.filter((q) => q.mission?.kind === "story").map((q) => q.id)))
      .toBe(`We could not make "${quest(s, "m2_hot_cargo").title}" playable: nothing in the game gives enough of the Stray Kid, so we stopped instead of publishing a game that cannot be finished.`);
  });
});

describe("the sentence for the creator fits its line (#278)", () => {
  it("with three missions named and long step lines, missions are dropped and counted; the sentence is whole", () => {
    const s = city();
    const story = s.quests.filter((q) => q.mission?.kind === "story").slice(0, 3);
    expect(story).toHaveLength(3);
    const issues = story.map((q) => {
      // A step the sentence does not name by its item: its own line is quoted, at the longest a line can be.
      const k = q.stages.findIndex((st) => !["collect", "deliver", "gather", "craft", "build"].includes(st.objective.type));
      expect(k).toBeGreaterThanOrEqual(0);
      q.stages[k]!.text = `Drive the long way round the whole harbour and back to where the mission began ${q.id}`.slice(0, 80);
      return err("open.stage_invalid", `quests[${s.quests.indexOf(q)}].stages[${k}]`, "The stage can never be done.");
    });
    const told = openFailureReason(s, report(issues), story.map((q) => q.id));
    expect(told.length).toBeLessThanOrEqual(OPEN_REASON_MAX);
    expect(told.endsWith(", so we stopped instead of publishing a game that cannot be finished.")).toBe(true);
    expect(told).toMatch(/ and \d more missions? playable, so we stopped/);
    expect(told.startsWith(`We could not make "${story[0]!.title}" (`)).toBe(true);
    // Short enough as it is: all three are named, as before.
    for (const q of story) for (const st of q.stages) if (st.text.startsWith("Drive the long way round")) st.text = "Go";
    const all = openFailureReason(s, report(issues), story.map((q) => q.id));
    for (const q of story) expect(all).toContain(`"${q.title}"`);
    expect(all).not.toMatch(/ more missions? /);
  });
});

describe("settles the ladder and a stored game apply by code (M2-M5)", () => {
  it("the conditions newer checks find in stored games are settled by the compile settle that owns each (study bundles)", () => {
    const codes = ["open.ending_unreachable", "open.companion_early", "open.faction_shared_member", "open.key_early", "city.job_unnamed"];
    for (const name of ["cannery-row", "ringside-couriers", "sky-shepherd"]) {
      const j = JSON.parse(readFileSync(new URL(`../../../../docs/study/2026-12-14/bundles/${name}.json`, import.meta.url), "utf8"));
      const s = parseSpec(j.spec ?? j.bundle?.spec ?? j);
      const found = staticCheck(s).issues.filter((i) => i.severity === "error" && codes.includes(i.code));
      expect(found.length, name).toBeGreaterThan(0);
      const r = settleByCode(s, new Set(found.map((i) => i.code)));
      // Everything is settled except, where two gangs have only one kind between them, that kind: a gang is never
      // left with nobody, so it stays shared and stays reported (the first courier city's two crews).
      const left = staticCheck(r.spec).issues.filter((i) => i.severity === "error" && codes.includes(i.code));
      expect(left.filter((i) => i.code !== "open.faction_shared_member"), name).toEqual([]);
      for (const f of r.spec.factions ?? []) if (f.kind === "gang") expect(f.members.length, `${name} ${f.id}`).toBeGreaterThan(0);
      if (name !== "ringside-couriers") expect(left, name).toEqual([]);
      expect(r.changes.length).toBeGreaterThan(0);
    }
  });

  it("an ending no mission has room to ask about is dropped, and the line says so plainly", () => {
    const s = city();
    // Every story mission full and the choice's holder met in none: settleEndingChoices has nowhere to put it.
    const story = s.quests.filter((q) => q.mission?.kind === "story");
    for (const q of story) while (q.stages.length < 8) q.stages.push({ text: "Go to the Velvet Room", objective: { type: "reach", ref: "velvet_room", to: "", n: 1 }, then: [] });
    for (const q of story) for (const st of q.stages) if (st.objective.type === "talk") st.objective = { type: "reach", ref: "velvet_room", to: "", n: 1 };
    const before = errorsOf(s, "open.ending_unreachable");
    expect(before.length).toBeGreaterThan(0);
    const r = endingFix.apply(s);
    expect(r.changes.some((c) => /^The ending ".+" was left out: the mission that put its choice to the player was cut to make the game playable\.$/.test(c))).toBe(true);
    expect(errorsOf(r.spec, "open.ending_unreachable")).toEqual([]);
  });

  it("a choice stage put in before the finale's last stage moves the rules on that stage with it", () => {
    const j = JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-14/bundles/sky-shepherd.json", import.meta.url), "utf8"));
    const s = parseSpec(j.spec ?? j.bundle?.spec ?? j);
    const fin = s.quests.find((q) => q.mission?.kind === "finale")!;
    const last = fin.stages.length;
    s.rules.push({ id: "last_stage_cheer", on: "quest_stage", ref: fin.id, n: last, if: [], do: [{ do: "toast", ref: "", n: 0, at: "", text: "Well done." }], once: true } as unknown as GameSpec["rules"][number]);
    const r = endingFix.apply(parseSpec(s));
    const f2 = r.spec.quests.find((q) => q.id === fin.id)!;
    expect(f2.stages.length).toBe(last + 1);
    expect(f2.stages[last - 1]!.objective.type).toBe("choice");
    expect(r.spec.rules.find((x) => x.id === "last_stage_cheer")!.n).toBe(last + 1);
  });

  it("an ending a cut took away is in the step's changes (sure path), so the creator is told", () => {
    const s = city();
    const sp = surePath(s, report([]));
    expect(sp.changes.filter((c) => TOLD.test(c)).length).toBeGreaterThan(0);
  });

  it("islands the generator joined become one stretch of land, said plainly", () => {
    const s = city();
    s.open!.layout = "islands";
    const r = islandsFix.apply(s);
    expect(r.spec.open!.layout).toBe("land");
    expect(r.changes).toEqual(["The islands were joined into one stretch of land: the world could not be built with every district on its own island."]);
    expect(islandsFix.apply(r.spec).changes).toEqual([]);
  });

  it("a spec's hash changes with the spec and not otherwise", () => {
    const a = city();
    expect(specHash(a)).toBe(specHash(city()));
    a.meta.seed++;
    expect(specHash(a)).not.toBe(specHash(city()));
  });
});
