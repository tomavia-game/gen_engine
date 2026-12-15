/**
 * A fault that was in a published game before the edit never costs the creator an edit, and never
 * stops a harmless one (the lead's question with stream K's stage rule, 2026-12-14).
 *
 * The game is a stored open world made before several of today's checks existed: under stream K's
 * stage rule its playtest reports stages that passed in the moment they began, and its static checks
 * report a finale that stands open. A direct edit (text, difficulty, look) compares the blocking
 * problems of the game before and after and refuses only NEW ones, so the edit is made, and what was
 * there before is left as it was. An edit that changed only what is shown is proved by the static checks
 * and the published version's own playtests (confine.ts playsTheSame). (An addition would rebuild the
 * game; this one's rebuild differs from itself, so that request ends "unsupported", which is not
 * counted: run.test covers that outcome on another stored game.)
 */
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
    // The proof: nothing a playthrough depends on changed, so the published version's playtests stand and the
    // edit is not replayed on one seed (which could lose a fight the edit never touched).
    expect(r.debug.balance.confirm!.some((l) => /plays the same as the published version/.test(l))).toBe(true);
    expect(r.output.report!.issues.some((i) => i.code === "revision.same_play")).toBe(true);
  }, 400_000);

  it("an addition, which would rebuild it, ends in an outcome that is not counted", async () => {
    const s = reviseSetup(spec, "Add a new kind of animal", triageOut({ areas: ["enemies"], adds: true }), {});
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock });
    // Since the keep list (keep.ts) this game rebuilds as itself and is no longer turned away at the gate; the fake
    // model answered with no change, so nothing was made. Whatever the ending, only a published edit is counted.
    expect(r.output.outcome).toBe("unchanged");
    expect(r.output.uncounted).toBe(true);
    expect(revisionCounts(r.output.outcome)).toBe(false);
    expect(r.output.bundle).toBeUndefined();
  }, 400_000);
});
