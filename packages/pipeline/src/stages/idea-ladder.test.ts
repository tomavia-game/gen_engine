import { describe, expect, it } from "vitest";
import type { GameSpec, Issue } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { compile } from "../compile/compile";
import { decompile } from "../compile/decompile";
import { ALL_READY, boldConcept, boldParts } from "../testing/ideas";
import { creatorChanges } from "./changes";
import { layoutFix, spineFix, trimFix } from "./fixes";
import { easePowerFix, ideaLines, ideaOnly, ideaSteps, journeyFix, keepIdea, oneEndingFix, orderIdeaSteps, plainGameFix, plainPowerFix, swapFix } from "./idea-ladder";
import { linesToReword } from "./reword";

const top = FIXTURES.top_lanternfox!;
const issue = (code: string): Issue => ({ code, severity: "error", path: "", message: "" });

function bold(): GameSpec {
  const place = top.regions[top.regions.length - 1]!.id;
  const heist = {
    target: top.items[0]!.id, place, out: top.start, trouble: "The lights go out.", troubleDo: [], intel: [],
    approaches: [{ id: "front", name: "Front", desc: "", item: "", via: "", do: [] }, { id: "back", name: "Back", desc: "", item: "", via: "", do: [] }],
  };
  const c = boldConcept(top, { shape: "heist" });
  return compile({ seed: 7, ...decompile(top), hud: undefined, idea: { concept: c, parts: boldParts(top, { heist } as never) } }).spec;
}

const steps = (codes: string[]) => {
  const around = [trimFix, layoutFix, spineFix(false), spineFix(true)].map((fix) => ({ fix, seeds: 1, note: "" }));
  return orderIdeaSteps(around, ideaSteps(bold(), () => ALL_READY), codes.map(issue)).map((s) => s.fix.name.split(":")[0]);
};

describe("the ladder protects the idea", () => {
  it("simplifies what surrounds the power first, then the power, then swaps it, and leaves it out last", () => {
    expect(steps(["playtest.lost"])).toEqual([trimFix.name, layoutFix.name, "drop_scar", "ease_power", "plain_power", "swap_power", "swap_power", "journey", "one_ending", "no_power", "spine", "single"]);
  });

  it("goes straight to the part that failed when nothing else did", () => {
    expect(steps(["signature.site_blocked"]).slice(0, 4)).toEqual(["ease_power", "plain_power", "swap_power", "swap_power"]);
    expect(steps(["heist.no_way"])[0]).toBe("journey");
    expect(ideaOnly([issue("heist.no_way"), issue("playtest.lost")])).toEqual([]);
  });

  it("a game without an idea keeps the old order", () => {
    const around = [trimFix, spineFix(false)].map((fix) => ({ fix, seeds: 1, note: "" }));
    expect(orderIdeaSteps(around, ideaSteps(top, () => ALL_READY), [issue("playtest.lost")])).toEqual(around);
    expect(keepIdea(top).spec).toBe(top);
  });

  it("eases the knobs before anything else about the power changes", () => {
    const eased = plainPowerFix.apply(easePowerFix.apply(bold()).spec).spec;
    expect(eased.signature).toMatchObject({ power: "time_stop", limit: "free", price: "none", strength: 5, twists: [], finale: "mastery" });
    expect(ideaLines(bold(), eased)).toEqual([expect.stringMatching(/"Standstill" is simpler than first planned/)]);
  });

  it("swaps in another power under its own name, tells the creator, and lists the lines that speak of the old one", () => {
    const spec = bold();
    spec.text.goal = "Use Standstill to cross the bridge.";
    const { spec: after, changes } = swapFix(() => ALL_READY, "top", new Set()).apply(spec);
    expect(changes).toHaveLength(1);
    expect(after.signature!.power).not.toBe("time_stop");
    expect(after.text.goal).toContain(after.signature!.name);
    expect(JSON.stringify(after.text)).not.toContain("Standstill");
    expect(creatorChanges(spec, after)[0]).toContain(`the power is now "${after.signature!.name}"`);
    expect(linesToReword(after, spec.signature!).map((l) => l.path)).toContain("text.goal");
  });

  it("never offers the same power twice", () => {
    const f = swapFix(() => ({ ...ALL_READY, powers: ["time_stop", "recall"] }), "top", new Set());
    const once = f.apply(bold()).spec;
    expect(once.signature!.power).toBe("recall");
    expect(f.apply(once).changes).toEqual([]);
  });

  it("says plainly when the power, the shape or the endings had to go", () => {
    const spec = bold();
    const after = oneEndingFix.apply(journeyFix.apply(plainGameFix.apply(spec).spec).spec).spec;
    expect(after.signature).toBeUndefined();
    expect(after.shape).toEqual({ kind: "journey" });
    expect(after.quests.find((q) => q.main)!.stages.length).toBeGreaterThan(0);
    const said = ideaLines(spec, after).join("\n");
    expect(said).toMatch(/no special power/);
    expect(said).toMatch(/planned as a heist/);
    expect(said).toMatch(/one ending/);
  });

  it("a change to a place that breaks it is left out first, the power stays, and the creator is told", () => {
    const spec = bold();
    const at = spec.regions.findIndex((r) => r.id === spec.scars![0]!.region);
    const broken: Issue = { code: "world.scar_breaks", severity: "error", path: `regions[${at}]`, message: "" };
    const steps = orderIdeaSteps([{ fix: trimFix, seeds: 1, note: "" }], ideaSteps(spec, () => ALL_READY, [broken]), [broken, issue("softlock.x")]);
    expect(steps[0]!.fix.name).toBe("drop_scar");
    const out = steps[0]!.fix.apply(spec).spec;
    expect(out.scars).toBeUndefined();
    expect(out.signature).toEqual(spec.signature);
    expect(ideaLines(spec, out).join(" ")).toContain("no longer changes for good");
  });
});
