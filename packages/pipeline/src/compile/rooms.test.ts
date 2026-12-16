/** #221: a game of runs offers its choice of upgrades after every cleared room, from SIM_ROOM_CLEARED on. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SIM_ROOM_CLEARED, SIM_VERSION, parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import type { Axes } from "../authoring/axes";
import { compile } from "./compile";
import { decompile } from "./decompile";
import { ROOM_UPGRADE_RULE_ID } from "./rooms";

/** Round C's Fox Fold: "after each room I choose one of three folds". Stored without meta.sim. */
const foxFold = (): GameSpec => {
  const file = path.join(__dirname, "../../../../docs/study/2026-12-16/data/paper-fox/bundle.json");
  return parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
};

const recompile = (spec: GameSpec, sim: number | undefined, axes: Partial<Axes> = {}) => {
  const d = decompile(spec);
  return compile({ seed: spec.meta.seed, axes: { ...d.axes, structure: "runs", ...axes }, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, ...(sim === undefined ? {} : { sim }) });
};
const roomRules = (s: GameSpec) => s.rules.filter((r) => (r.on as string) === "room_cleared");

describe("a choice after every cleared room (#221)", () => {
  it("the stored game has no such rule and no meta.sim", () => {
    const s = foxFold();
    expect(s.meta.sim).toBeUndefined();
    expect(roomRules(s)).toEqual([]);
  });

  it(`compiled at meta.sim ${SIM_ROOM_CLEARED}, a game of runs gets one repeatable rule that offers the draft, and keeps its level-up drafts`, () => {
    const { spec, repairs } = recompile(foxFold(), SIM_ROOM_CLEARED);
    expect(spec.meta.sim).toBe(SIM_ROOM_CLEARED);
    expect(roomRules(spec)).toEqual([{ id: ROOM_UPGRADE_RULE_ID, on: "room_cleared", ref: "", n: 0, if: [], once: false, do: [{ do: "offer_upgrade", ref: "", n: 0, at: "", text: "" }] }]);
    expect(spec.progression.xp).toBe(true);
    expect(repairs).toContain("runs: a choice of upgrades after every cleared room");
    // A rebuild of that game writes the same rule once.
    expect(roomRules(recompile(spec, undefined).spec)).toHaveLength(1);
  });

  it("is not written before SIM_ROOM_CLEARED: a stored game rebuilt at its own version, or a new game while SIM_VERSION is older", () => {
    expect(roomRules(recompile(foxFold(), 1).spec)).toEqual([]);
    const fresh = recompile(foxFold(), undefined).spec;
    expect(fresh.meta.sim ?? 1).toBe(SIM_VERSION);
    expect(roomRules(fresh)).toHaveLength(SIM_VERSION >= SIM_ROOM_CLEARED ? 1 : 0);
  });

  it("is not written for a game that is not runs through chambers, or an open world", () => {
    const g = FIXTURES.top_lanternfox!;
    expect(roomRules(recompile(g, SIM_ROOM_CLEARED, { structure: "connected", genre: "story_adventure", secondaryGenre: "" }).spec)).toEqual([]);
    const open = FIXTURES.open_saltmarrow!;
    const d = decompile(open);
    const { spec } = compile({ seed: open.meta.seed, axes: { ...d.axes, structure: "runs" }, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, ...(d.open ? { open: d.open } : {}), sim: SIM_ROOM_CLEARED });
    expect(roomRules(spec)).toEqual([]);
  });
});
