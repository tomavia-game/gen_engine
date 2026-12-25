import { describe, expect, it } from "vitest";
import { applyShape, clockSpan, momentAt, type CaseShape, type ClockShape, type GameSpec, type HeistShape, type HoldShape } from "@gen/spec";
import { OPEN_SHAPE_FIXTURES } from "@gen/spec/fixtures";
import { shapeFixtures } from "@gen/spec/fixtures/shapes";
import { CODES } from "../codes";
import { staticCheck } from "../static";
import { errandTimes } from "./times";

type Name = keyof typeof shapeFixtures;

const met = new Set<string>();

const changed = (name: Name, change: (spec: GameSpec) => void) => {
  const spec = structuredClone(shapeFixtures[name]()) as GameSpec;
  change(spec);
  const r = staticCheck(spec);
  for (const i of r.issues) met.add(i.code);
  return r;
};
const left = (r: ReturnType<typeof staticCheck>) => r.issues.filter((i) => !i.fixed && i.severity === "error").map((i) => i.code);
const mended = (r: ReturnType<typeof staticCheck>) => r.issues.filter((i) => i.fixed).map((i) => i.code);
const kase = (s: GameSpec) => s.shape as CaseShape;
const heist = (s: GameSpec) => s.shape as HeistShape;
const clock = (s: GameSpec) => s.shape as ClockShape;
const hold = (s: GameSpec) => s.shape as HoldShape;

describe("a sound game of each shape", () => {
  it.each(Object.entries(shapeFixtures))("%s has no fault and can be finished", (_, make) => {
    const { issues } = staticCheck(make());
    expect(issues.filter((i) => i.severity === "error").map((i) => `${i.code} ${i.path}: ${i.message}`)).toEqual([]);
    expect(issues.filter((i) => /^(?:shape|ending|flag|win|progress)\./.test(i.code)).map((i) => `${i.code} ${i.path}: ${i.message}`)).toEqual([]);
  });
});

describe("a case", () => {
  it("must tell the culprit from the others", () => {
    expect(left(changed("case_top", (s) => kase(s).clues.forEach((c) => { c.points = ""; })))).toContain("shape.case_evidence");
    expect(left(changed("case_top", (s) => { kase(s).clues[0]!.clears = [kase(s).culprit]; }))).toContain("shape.case_evidence");
  });
  it("must have an ending that knows whom the player named", () => {
    expect(left(changed("case_top", (s) => { s.endings = [{ id: "one", title: "Over", text: "It is over.", if: [], tone: "mixed" }]; }))).toContain("shape.case_ending");
  });
  it("puts the culprit among the suspects, breaks a ring of clues and never needs more than there are", () => {
    const r = changed("case_top", (s) => {
      const c = kase(s);
      c.suspects = c.suspects.filter((x) => x !== c.culprit);
      c.clues[0]!.after = c.clues[1]!.id;
      c.clues[1]!.after = c.clues[0]!.id;
      c.need = 6;
      c.clues = c.clues.slice(0, 5);
    });
    expect(mended(r)).toEqual(expect.arrayContaining(["shape.case_suspect", "shape.case_order", "shape.case_need"]));
    expect(kase(r.spec).suspects).toContain(kase(r.spec).culprit);
    expect(kase(r.spec).need).toBeLessThanOrEqual(kase(r.spec).clues.length);
    expect(left(r)).not.toContain("win.unreachable");
  });
  it("a clue moved to the wrong region is put where its source is", () => {
    const r = changed("case_top", (s) => { const c = kase(s).clues[0]!; c.region = s.regions.find((x) => x.id !== c.region)!.id; });
    expect(mended(r)).toContain("shape.region");
  });
});

describe("a heist", () => {
  it("must leave a way in open to everybody", () => {
    expect(left(changed("heist_top", (s) => heist(s).approaches.forEach((a) => { a.item = s.items[0]!.id; })))).toContain("shape.heist_ways");
  });
  it("must not ask for a thing that is only found inside", () => {
    expect(left(changed("heist_top", (s) => { heist(s).approaches[0]!.item = heist(s).target; }))).toContain("shape.heist_item");
  });
  it("lets a sign hold what there is to learn, and finds its region", () => {
    const r = changed("heist_top", (s) => { const i = heist(s).intel.find((x) => s.objects.some((o) => o.id === x.from))!; i.region = s.regions.find((x) => x.id !== i.region)!.id; });
    expect(mended(r)).toContain("shape.region");
    expect(left(r)).toEqual([]);
  });
  it("must need going in and getting out", () => {
    expect(left(changed("heist_top", (s) => { heist(s).out = heist(s).place; }))).toContain("shape.heist_place");
    expect(left(changed("heist_top", (s) => { s.player.items.push({ item: heist(s).target, n: 1 }); }))).toContain("shape.heist_target");
  });
  it("must let the player learn before going in", () => {
    expect(left(changed("heist_top", (s) => { const i = heist(s).intel[0]!; i.from = ""; i.at = ""; i.region = heist(s).place; }))).toContain("shape.heist_intel");
  });
});

describe("a clock", () => {
  it("must have moments that something stops", () => {
    expect(left(changed("clock_top", (s) => { clock(s).moments[0]!.saved = "nobody_sets_this"; }))).toContain("shape.clock_unsavable");
  });
  it("moves a moment that comes too soon to stop", () => {
    const r = changed("clock_top", (s) => clock(s).moments.forEach((m) => { m.at = 1; }));
    expect(mended(r)).toContain("shape.clock_time");
    const c = clock(r.spec);
    const time = errandTimes(r.spec);
    for (const m of c.moments) if (m.saved) expect(time(m.saved, r.spec.start)!.seconds).toBeLessThan(momentAt(c, m.at));
  });
  it("gives a repeating day the time everything takes, and something to keep", () => {
    const short = changed("loop_top", (s) => { clock(s).span = 1; });
    expect(left(short)).toEqual([]);
    expect(clockSpan(clock(short.spec))).toBeGreaterThanOrEqual(clockSpan({ ...clock(short.spec), span: 1 }));
    expect(left(changed("loop_top", (s) => { clock(s).keep = []; }))).toContain("shape.clock_keep");
  });
});

describe("a hold", () => {
  it("must have something that stops an attacker, and lets the player pay for it", () => {
    expect(left(changed("hold_top", (s) => { hold(s).builds = hold(s).builds.filter((b) => b.kind === "lamp" || b.kind === "source"); }))).toContain("shape.hold_builds");
    const r = changed("hold_top", (s) => hold(s).builds.forEach((b) => { b.cost = 5; }));
    expect(mended(r)).toContain("shape.hold_builds");
  });
  it("must have attackers of two kinds", () => {
    expect(changed("hold_top", (s) => { for (const x of s.regions) x.enemies = x.enemies.slice(0, 1); }).issues.map((i) => i.code)).toContain("shape.hold_enemies");
  });
  it("puts the heart where the attacks come", () => {
    const r = changed("hold_top", (s) => { s.objects[0]!.type = "altar"; });
    expect(mended(r)).toContain("shape.hold_heart");
    expect(r.spec.objects[0]!.type).toBe("pylon");
  });
});

describe("endings", () => {
  it("never hide behind one without conditions, and ask only for counts the game keeps", () => {
    const r = changed("hold_top", (s) => { s.endings = [s.endings![2]!, { ...s.endings![1]!, if: [{ test: "tally", ref: "jokes", op: "ge", n: 1 }] }]; });
    expect(left(r)).toEqual(expect.arrayContaining(["ending.never", "ending.tally"]));
  });
});

describe("a shape in an open world", () => {
  const open = (name: string, change: (spec: GameSpec) => void) => {
    const spec = structuredClone(OPEN_SHAPE_FIXTURES[name]!);
    change(spec);
    const r = staticCheck(spec);
    for (const i of r.issues) met.add(i.code);
    return r;
  };
  it.each(Object.keys(OPEN_SHAPE_FIXTURES))("%s has no fault and can be finished", (name) => {
    const { issues } = open(name, () => {});
    expect(issues.filter((i) => i.severity === "error").map((i) => `${i.code} ${i.path}: ${i.message}`)).toEqual([]);
  });
  it("breaks into and holds a place with an edge, never a district", () => {
    expect(left(open("open_stillwater", (s) => { heist(s).place = "bankside"; }))).toContain("shape.heist_place");
    expect(left(open("open_highfold", (s) => { hold(s).region = "blackpine"; }))).toContain("shape.hold_place");
  });
  it("is the finale's own stages, with one list of endings", () => {
    expect(left(open("open_highfold", (s) => { s.quests.find((q) => q.mission?.kind === "finale")!.mission!.kind = "story"; }))).toContain("shape.open_finale");
    expect(left(open("open_highfold", (s) => { s.open!.story!.endings = [{ id: "old", title: "Old", text: "It is over.", if: [] }]; }))).toContain("ending.two_lists");
  });
  it("never repeats the day, which would take back finished missions", () => {
    const r = open("open_stillwater", (s) => {
      s.shape = { kind: "clock", mode: "loop", span: 3, keep: [], moments: [{ id: "tide", at: 30, name: "Tide", text: "The water is in the street.", saved: "", do: [] }, { id: "van", at: 60, name: "Van", text: "They have found the van.", saved: "", do: [] }] } as never;
    });
    expect(mended(r)).toContain("shape.clock_open");
  });
});

it("a missing person, item or place in a shape is reported by its path", () => {
  const r = changed("case_top", (s) => { kase(s).hearer = "zzz_nobody"; });
  expect(r.issues.some((i) => i.path === "shape.hearer" && i.code === "ref.missing")).toBe(true);
});

it("a game that only has endings keeps every quest as written", () => {
  const spec = shapeFixtures.case_top();
  const plain: GameSpec = { ...spec, shape: undefined };
  expect(applyShape(plain)).toBe(plain);
});

it("every fault a shape can have is shown by one of these games", () => {
  expect(Object.keys(CODES).filter((k) => /^(?:shape|ending)\./.test(k) && !met.has(k))).toEqual([]);
});
