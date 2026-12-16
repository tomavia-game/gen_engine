/**
 * #220: a new regional game built in runs whose floors are chambers gets run worlds (meta.runs); a rebuild
 * of a stored game keeps what it had; the text and the creator's lines stop saying the rooms never change.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, RUNS_DEFAULT, type GameSpec } from "@gen/spec";
import { plainTextIssues } from "@gen/verify";
import { compile, runWorlds } from "./compile";
import { decompile } from "./decompile";
import { loopLines, RUN_LINE } from "../text/loops";

const stored = parseSpec(JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-16/data/paper-fox/bundle.json", import.meta.url), "utf8")).spec);
const d = decompile(stored);
const roguelite = { ...d.axes, structure: "runs" as const, genre: "roguelite_chambers" as const };
const sections = { brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables };
const PROMPT = "A game of short runs. If I fall I start a new run with a different chain of rooms.";

describe("run worlds in compile (#220)", () => {
  it("a new roguelite of chambers gets run worlds", () => {
    const { spec, repairs } = compile({ seed: stored.meta.seed, axes: roguelite, ...sections });
    expect(spec.lose.death).toBe("permadeath");
    expect(spec.meta.runs).toBe(RUNS_DEFAULT);
    expect(repairs.some((r) => /run worlds/.test(r))).toBe(true);
  });

  it("a rebuild keeps the stored game's run worlds: none for Fox Fold as stored", () => {
    expect(d.runs).toBe(0);
    expect(compile({ seed: stored.meta.seed, axes: roguelite, ...sections, runs: d.runs }).spec.meta.runs).toBeUndefined();
    expect(compile({ seed: stored.meta.seed, axes: roguelite, ...sections, runs: 3 }).spec.meta.runs).toBe(3);
  });

  it("not for a game with lives, another layout, or an open world", () => {
    const base = { lose: { death: "permadeath" }, regions: stored.regions } as unknown as GameSpec;
    expect(runWorlds(roguelite, false, base)).toBe(RUNS_DEFAULT);
    expect(runWorlds(roguelite, true, base)).toBe(0);
    expect(runWorlds(roguelite, false, { ...base, lose: { ...base.lose, death: "respawn" } })).toBe(0);
    expect(runWorlds({ ...d.axes, structure: "stages" as const, genre: "top_down_adventure" as const, secondaryGenre: "" }, false, base)).toBe(0);
    expect(runWorlds(roguelite, false, { ...base, regions: base.regions.map((r, i) => (i ? r : { ...r, layout: "top_dungeon" })) })).toBe(0);
  });

  it("with run worlds the promise of other rooms is true: no text.run_promise, no creator line", () => {
    const promised = structuredClone(stored);
    promised.text.goal = "If you fall, start a new run with a different chain of rooms.";
    expect(plainTextIssues(promised).some((i) => i.code === "text.run_promise")).toBe(true);
    expect(loopLines(PROMPT, promised, promised)).toContain(RUN_LINE);
    const runs = parseSpec({ ...promised, meta: { ...promised.meta, runs: 3 } });
    expect(plainTextIssues(runs).some((i) => i.code === "text.run_promise")).toBe(false);
    expect(loopLines(PROMPT, runs, runs)).not.toContain(RUN_LINE);
  });
});
