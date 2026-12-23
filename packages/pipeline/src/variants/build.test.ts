import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { AssetManifest, GameBundle } from "@gen/spec";
import { runVerify } from "../adapters/verify";
import { blocking } from "../stages/fixes";
import { buildSet, UNJUDGED, withArt } from "./build";
import { REPO_ROOT } from "./files";
import { assetsPath, builtPath, listSets, parseSet, readBuilt, reportPath, setsNamed, variantGameId, variantInput, type BuildReport, type BuiltVariant } from "./set";
import { memoryFiles, passingVerify } from "./testing";

const manifest = JSON.parse(readFileSync(join(REPO_ROOT, "library/manifest.json"), "utf8")) as AssetManifest;

const LEVELS = {
  name: "Fox levels", tag: "Level", question: "Which difficulty feels right?", base: { fixture: "top_lanternfox" },
  variants: [
    { key: "A", label: "Relaxed", patch: { meta: { difficulty: "relaxed" } } },
    { key: "B", label: "Balanced" },
    { key: "C", label: "Tough", patch: { meta: { difficulty: "tough" } } },
  ],
};

const deps = (files: ReturnType<typeof memoryFiles>, verify = passingVerify) => ({ ...files, manifest, env: {}, verify });

describe("buildSet", () => {
  it("writes one built file per proven variant, the art once, and a report", async () => {
    const files = memoryFiles();
    const set = parseSet("fox-levels", LEVELS);
    const report = await buildSet(set, deps(files));
    expect(report.rows.map((r) => [r.key, r.outcome, r.gameId])).toEqual(["A", "B", "C"].map((k) => [k, "proved", variantGameId("fox-levels", k)]));
    expect(JSON.parse(files.files.get(reportPath("fox-levels"))!)).toEqual(report);
    const art = files.list("variants/fox-levels/built").filter((f) => f.startsWith("assets."));
    expect(art).toHaveLength(1);
    const built = JSON.parse(files.files.get(builtPath("fox-levels", "A"))!) as BuiltVariant;
    expect(built).toMatchObject({ v: 1, set: "fox-levels", key: "A", gameId: variantGameId("fox-levels", "A"), input: variantInput(set, "A", files.read).hash, balance: { "test.proved": 1 } });
    expect(built.spec.meta.difficulty).toBe("relaxed");
    const read = readBuilt(set, "A", files.read)!;
    expect(read.bundle.assets.base).toBe("");
    expect(Object.keys(read.bundle.assets.slots).length).toBeGreaterThan(20);
    expect(read.bundle.spec.player.look.asset).toBe(read.bundle.assets.slots.player!.asset);
    expect(read.bundle.assets.assets[read.bundle.assets.slots.player!.asset]).toBeDefined();
  });

  it("does not write a variant the bots could not prove, removes its old file and says why", async () => {
    const files = memoryFiles();
    const set = parseSet("fox-levels", LEVELS);
    await buildSet(set, deps(files));
    expect(files.files.has(builtPath("fox-levels", "C"))).toBe(true);
    const failing = async (bundle: GameBundle) => (bundle.spec.meta.difficulty === "tough" ? { ok: false, notes: ["the bot did not win"], codes: ["playtest.softlock"] } : passingVerify(bundle));
    const report = await buildSet(set, deps(files, failing));
    expect(report.rows.find((r) => r.key === "C")).toMatchObject({ outcome: "not_proved", codes: ["playtest.softlock"], notes: ["the bot did not win"] });
    expect(files.files.has(builtPath("fox-levels", "C"))).toBe(false);
    expect(files.files.has(builtPath("fox-levels", "A"))).toBe(true);
    expect(readBuilt(set, "C", files.read)).toBeNull();
  });

  it("plays a variant the test player did not finish judging once more, and does not write it when that fails too", async () => {
    const files = memoryFiles();
    const set = parseSet("fox-levels", LEVELS);
    const cut = (bundle: GameBundle) => ({ ...bundle, human: { verdict: "unproven", line: "There was no time to play it through." } }) as unknown as GameBundle;
    const calls: Record<string, number> = {};
    const busy = async (bundle: GameBundle) => {
      const d = bundle.spec.meta.difficulty ?? "standard";
      calls[d] = (calls[d] ?? 0) + 1;
      const res = await passingVerify(bundle);
      const stillCut = d === "tough" || (d === "relaxed" && calls[d] === 1);
      return stillCut ? { ...res, bundle: cut(res.bundle!) } : res;
    };
    const lines: string[] = [];
    const report = await buildSet(set, { ...deps(files, busy), log: (l) => lines.push(l) });
    expect(calls).toEqual({ relaxed: 2, standard: 1, tough: 2 });
    expect(report.rows.map((r) => [r.key, r.outcome])).toEqual([["A", "proved"], ["B", "proved"], ["C", "not_proved"]]);
    expect(report.rows[2]).toMatchObject({ codes: [UNJUDGED] });
    expect(report.rows[2]!.notes.join(" ")).toMatch(/build this variant again when nothing else runs.*no time to play it through/);
    expect(files.files.has(builtPath("fox-levels", "C"))).toBe(false);
    expect(lines.filter((l) => /playing it once more/.test(l))).toHaveLength(2);

    const accepted = await buildSet(set, deps(files, busy), { only: ["C"], unjudged: true });
    expect(accepted.rows.find((r) => r.key === "C")).toMatchObject({ outcome: "proved" });
    expect(calls.tough).toBe(3);
    expect(readBuilt(set, "C", files.read)!.bundle.human).toMatchObject({ verdict: "unproven" });
  });

  it("reports a variant that does not parse as invalid and builds the rest", async () => {
    const files = memoryFiles();
    const set = parseSet("fox-levels", { ...LEVELS, variants: [...LEVELS.variants.slice(0, 2), { key: "C", label: "Unknown", patch: { meta: { noSuchField: 1 } } }] });
    const report = await buildSet(set, deps(files));
    expect(report.rows.map((r) => r.outcome)).toEqual(["proved", "proved", "invalid"]);
    expect(report.rows[2]!.notes.join()).toMatch(/does not keep what the patch sets at meta\.noSuchField/);
  });

  it("builds only the named keys, keeps the other rows of the report and sweeps files no variant uses", async () => {
    const files = memoryFiles();
    const set = parseSet("fox-levels", LEVELS);
    await buildSet(set, deps(files));
    files.write(assetsPath("fox-levels", "000000000000"), "{}");
    files.write(builtPath("fox-levels", "D"), "{}");
    let calls = 0;
    const counting = async (bundle: GameBundle) => (calls++, passingVerify(bundle));
    const report = await buildSet(set, deps(files, counting), { only: ["B"] });
    expect(calls).toBe(1);
    expect(report.rows.map((r) => r.key)).toEqual(["A", "B", "C"]);
    expect(files.files.has(assetsPath("fox-levels", "000000000000"))).toBe(false);
    expect(files.files.has(builtPath("fox-levels", "D"))).toBe(false);
    await expect(buildSet(set, deps(files), { only: ["Z"] })).rejects.toThrow(/has no variant Z/);
  });

  it("check runs the static checks only and writes nothing", async () => {
    const files = memoryFiles();
    const report = await buildSet(parseSet("fox-levels", LEVELS), deps(files, async () => { throw new Error("check must not play"); }), { check: true });
    expect(report.rows.map((r) => r.outcome)).toEqual(["static_ok", "static_ok", "static_ok"]);
    expect(files.files.size).toBe(0);
  });

  it("check judges a stored game as a re-verification does: its code repairs first, its known conditions kept", async () => {
    const stored = "docs/study/2026-12-16/bundles/dry-gulch.json";
    const bundle = JSON.parse(readFileSync(join(REPO_ROOT, stored), "utf8")) as GameBundle;
    const plain = blocking((await runVerify(bundle.spec, { staticOnly: true })).report).map((i) => i.code);
    expect(plain).toContain("open.district_waves");
    const files = memoryFiles({ [stored]: JSON.stringify(bundle) });
    const set = parseSet("text-gulch", { name: "Gulch text", tag: "Text", question: "Which text reads best?", base: { path: stored }, variants: [{ key: "A", label: "Stored" }, { key: "B", label: "Tough", patch: { meta: { difficulty: "tough" } } }] });
    const report = await buildSet(set, deps(files, async () => { throw new Error("check must not play"); }), { check: true });
    expect(report.rows.map((r) => r.outcome)).toEqual(["static_ok", "static_ok"]);
    expect(report.rows[0]!.notes[0]).toMatch(/after the code repairs a stored game gets/);
    expect(variantInput(set, "A", files.read).assets).toEqual(bundle.assets);
  });

  it("gives a fixture its pictures from the library", () => {
    const set = parseSet("fox-levels", LEVELS);
    const { spec, assets } = withArt(variantInput(set, "B", memoryFiles().read).spec, manifest);
    expect(spec.player.look.asset).toBeTruthy();
    for (const slot of Object.values(assets.slots)) expect(assets.assets[slot.asset], slot.asset).toBeDefined();
  });

  it("proves a variant with the real bots and the test player", { timeout: 240_000 }, async () => {
    const files = memoryFiles();
    const set = parseSet("fox-levels", LEVELS);
    const { verify: _fake, ...real } = deps(files);
    const report: BuildReport = await buildSet(set, real, { only: ["A"], unjudged: true });
    expect(report.rows).toHaveLength(1);
    expect(report.rows[0]).toMatchObject({ key: "A", outcome: "proved" });
    const { bundle } = readBuilt(set, "A", files.read)!;
    expect(bundle.human).toMatchObject({ difficulty: "relaxed", profile: "newcomer" });
    expect(["ok", "unproven"]).toContain(bundle.human!.verdict);
    expect(bundle.human!.line).toMatch(/^Playtested for a relaxed game: our test player/);
    expect(Object.keys(bundle.balance).length).toBeGreaterThan(0);
    expect(bundle.spec.meta.sim).toBeGreaterThan(1);
  });
});

describe("the sets in the repo", () => {
  it("every set parses, and all leaves the examples out", () => {
    const files = memoryFiles({
      "variants/README.md": "x",
      "variants/fox-levels/set.json": JSON.stringify(LEVELS),
      "variants/example-fox/set.json": JSON.stringify({ ...LEVELS, example: true }),
    });
    expect(listSets(files)).toEqual(["example-fox", "fox-levels"]);
    expect(setsNamed("all", files).map((s) => s.id)).toEqual(["fox-levels"]);
    expect(setsNamed(["example-fox", "example-fox"], files).map((s) => s.id)).toEqual(["example-fox"]);
  });
});
