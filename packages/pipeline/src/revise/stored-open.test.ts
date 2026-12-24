import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, revisionCounts } from "@gen/spec";
import { runRevisionDetailed } from "./run";
import { diffPaths, reviseSetup, triageOut, ART_PATH } from "./testkit";

const stored = JSON.parse(readFileSync(path.join(__dirname, "../../smoke-results/flesh-c/make_minecraft.json"), "utf8")) as { spec?: unknown; bundle?: { spec: unknown }; output?: { bundle: { spec: unknown } } };
const spec = parseSpec(stored.spec ?? stored.bundle?.spec ?? stored.output?.bundle.spec);

describe("a stored open world with faults from before the edit", () => {
  it("a harmless text edit is published, changes only that line, and the old faults do not block it", async () => {
    const boss = spec.bosses.find((b) => b.id === spec.win.ref) ?? spec.bosses[spec.bosses.length - 1]!;
    const lair = spec.regions.find((r) => r.boss === boss.id)!;
    const goal = `Beat ${boss.name} in ${lair.name}.`;
    const s = reviseSetup(spec, "Make the goal line shorter", triageOut({ areas: ["text"] }), { revise_text: () => ({ rewrites: [{ key: "text.goal", text: goal }], renames: [] }) });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock });
    expect(r.output.outcome).toBe("published");
    expect(r.debug.path).toBe("direct");
    const after = r.output.bundle!.spec;
    expect(diffPaths(spec, after).filter((p) => !ART_PATH.test(p))).toEqual(["text.goal"]);
    expect(r.output.changes.join(" ")).toMatch(/New goal/);
    expect(r.debug.balance.confirm!.some((l) => /plays the same as the published version/.test(l))).toBe(true);
    expect(r.output.report!.issues.some((i) => i.code === "revision.same_play")).toBe(true);
  }, 400_000);

  it("an addition, which would rebuild it, ends in an outcome that is not counted", async () => {
    const s = reviseSetup(spec, "Add a new kind of animal", triageOut({ areas: ["enemies"], adds: true }), {});
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock });
    expect(r.output.outcome).toBe("unchanged");
    expect(r.output.uncounted).toBe(true);
    expect(revisionCounts(r.output.outcome)).toBe(false);
    expect(r.output.bundle).toBeUndefined();
  }, 400_000);
});
