/**
 * keep.ts: what a stored game has that a rebuild cannot give back is put back only where a build still
 * gives the value the unedited rebuild gave. The round lead's condition: at a kept path the edit really
 * changes, the keep must not win.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { decompile } from "../compile/decompile";
import { build } from "../stages/repair";
import { areasOfPath, diffById } from "./confine";
import { applyKeep, keepsOf } from "./keep";
import { carryOver, pinText } from "./pin";
import { rebuildGate, sectionsOf } from "./run";

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const courier = parseSpec((JSON.parse(readFileSync(path.join(__dirname, "../../../../docs/study/2026-12-14-b/bundles/ringside-couriers.json"), "utf8")) as { spec: unknown }).spec);

describe("values of the stored game kept through a rebuild", () => {
  const run = { seed: courier.meta.seed, axes: decompile(courier).axes };
  const sections = sectionsOf(courier);
  const first = build(run, sections).spec;
  const rebuilt = carryOver(courier, build(run, pinText(courier, sections, first)).spec);
  const diffs = diffById(courier, rebuilt).filter((d) => areasOfPath(d.path) !== "any");
  const keeps = keepsOf(courier, diffs);

  it("the stored open world differs from its unedited rebuild exactly where the ladder softened it after compile", () => {
    // (Compile's own settles of conditions the stored game has add paths of their own; run.ts settles those first.)
    expect(keeps.map((k) => k.path)).toEqual(expect.arrayContaining([
      "quests{garden_shadows}.stages[0].fail",
      "quests{hauler_at_pier_nine}.stages[1].fail",
      "quests{lockdown_run}.stages[0].begin",
      "quests{lockdown_run}.stages[0].fail",
      "quests{pick_your_crew}.stages",
    ]));
    expect(keeps.map((k) => k.path)).not.toContain("dialogues{doc_juno_talk}.nodes{first_offer}.do");
  });

  it("applied to the unedited rebuild they give the stored game back, and the gate is exact", async () => {
    const out = clone(rebuilt);
    expect(applyKeep(out, keeps)).toBe(keeps.length);
    expect(diffById(courier, out).filter((d) => areasOfPath(d.path) !== "any")).toEqual([]);
    const gate = await rebuildGate(run, courier, sectionsOf(courier));
    expect(gate.ok).toBe(true);
    expect(gate.keep!.length).toBe(keeps.length);
    // Closed when keeps are not allowed: the gate itself did not get looser.
    expect((await rebuildGate(run, courier, sectionsOf(courier), 0)).ok).toBe(false);
  }, 120_000);

  it("a kept path the edit really changed is left as the edit made it: the keep does not win", () => {
    const edited = clone(rebuilt) as GameSpec;
    const q = edited.quests.find((x) => x.id === "garden_shadows")!;
    const mine = [{ type: "timer", n: 4 }];
    (q.stages[0] as unknown as { fail: unknown }).fail = mine;
    const n = applyKeep(edited, keeps);
    expect(n).toBe(keeps.length - 1);
    expect((edited.quests.find((x) => x.id === "garden_shadows")!.stages[0] as unknown as { fail: unknown }).fail).toEqual(mine);
    // Every other softening of the stored game is back.
    const left = diffById(courier, edited).filter((d) => areasOfPath(d.path) !== "any").map((d) => d.path);
    expect(left.every((p) => p.startsWith("quests{garden_shadows}.stages[0].fail"))).toBe(true);
  });

  it("a mission the edit removed, or a stage list it rewrote, is not touched", () => {
    const edited = clone(rebuilt) as GameSpec;
    edited.quests = edited.quests.filter((x) => x.id !== "hauler_at_pier_nine");
    const crew = edited.quests.find((x) => x.id === "pick_your_crew")!;
    crew.stages = crew.stages.slice(0, 1);
    const before = JSON.stringify(crew.stages);
    applyKeep(edited, keeps);
    expect(edited.quests.some((x) => x.id === "hauler_at_pier_nine")).toBe(false);
    expect(JSON.stringify(edited.quests.find((x) => x.id === "pick_your_crew")!.stages)).toBe(before);
  });

  it("a field the engine writes on a rebuild that the stored game does not have is kept absent (the generator version)", () => {
    // Stream L's `meta.gen`: compile writes the current generator version for some games; a stored game proven with
    // an older one has none. The stored value stands through a section edit, so the levels stay as they were proven,
    // and the edit is not turned away for it.
    const stored = { meta: { title: "T" }, regions: [] } as unknown as GameSpec;
    const again = { meta: { title: "T", gen: 2 }, regions: [] } as unknown as GameSpec;
    const ks = keepsOf(stored, diffById(stored, again));
    expect(ks).toEqual([{ path: "meta.gen", rebuilt: 2 }]);
    const out = clone(again);
    expect(applyKeep(out, ks)).toBe(1);
    expect(out).toEqual(stored);
    // An edit that itself moved the version (none does today) is left alone.
    const moved = { meta: { title: "T", gen: 3 }, regions: [] } as unknown as GameSpec;
    expect(applyKeep(moved, ks)).toBe(0);
  });

  it("a whole entry the rebuild names differently is swapped back, and not when the edit changed it", () => {
    const stored = { recipes: [{ id: "r_wall", n: 1 }, { id: "r_door", n: 1 }] } as unknown as GameSpec;
    const again = { recipes: [{ id: "r_wall_2", n: 1 }, { id: "r_door", n: 1 }] } as unknown as GameSpec;
    const ks = keepsOf(stored, diffById(stored, again));
    const a = clone(again);
    applyKeep(a, ks);
    expect(a).toEqual(stored);
    const b = clone(again) as unknown as { recipes: { id: string; n: number }[] };
    b.recipes[0]!.n = 5; // the edit changed the entry the rebuild made
    applyKeep(b as unknown as GameSpec, ks);
    expect(b.recipes.map((r) => r.id)).toEqual(["r_wall", "r_wall_2", "r_door"]);
  });
});

describe("the generator version of a stored game through a section edit (stream L's meta.gen)", () => {
  // Straw Sentinel version 3: a regional game with a defend stage on an object, stored with no meta.gen. Compile
  // gives such a game the current generator version; the stored game was proven with the first.
  const v3 = parseSpec((JSON.parse(readFileSync(path.join(__dirname, "../../../../docs/study/2026-12-14-b/data/pumpkin-watch/bundle-v3.json"), "utf8")) as { spec: unknown }).spec);

  it("the unedited rebuild would move it; the keep list holds it as stored, and the gate passes", async () => {
    expect((v3.meta as { gen?: number }).gen).toBeUndefined();
    const run = { seed: v3.meta.seed, axes: decompile(v3).axes };
    const rebuilt = build(run, sectionsOf(v3)).spec;
    expect((rebuilt.meta as { gen?: number }).gen).toBeGreaterThan(1);
    const gate = await rebuildGate(run, v3, sectionsOf(v3));
    expect(gate.ok).toBe(true);
    expect(gate.keep!.some((k) => k.path === "meta.gen" && k.stored === undefined)).toBe(true);
    // Every build of the run then gives the stored version back: the levels stay as they were proven.
    const again = build(run, { ...sectionsOf(v3), keep: gate.keep! }).spec;
    expect((again.meta as { gen?: number }).gen).toBeUndefined();
  }, 120_000);
});
