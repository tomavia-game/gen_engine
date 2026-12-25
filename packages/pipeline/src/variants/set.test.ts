import { describe, expect, it } from "vitest";
import { SIM_VERSION } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { loadSet, lostPaths, markOf, mergePatch, parseSet, SetError, variantGameId, variantInput, variantTitle } from "./set";
import { memoryFiles } from "./testing";

const CITY = {
  name: "First-person city HUD",
  tag: "HUD",
  question: "Which HUD do you like on a first-person city game?",
  base: { fixture: "open_saltmarrow" },
  title: "Saltmarrow",
  patch: { meta: { camera: "first" } },
  variants: [
    { key: "A", label: "As it is today" },
    { key: "B", label: "Tough", note: "Harder fights.", patch: { meta: { difficulty: "tough" } } },
  ],
};

const issuesOf = (id: string, raw: unknown): string[] => {
  try {
    parseSet(id, raw);
    return [];
  } catch (err) {
    return (err as SetError).issues;
  }
};

describe("a variant set", () => {
  it("parses, with rules current and not an example unless it says so", () => {
    const set = parseSet("hud-city", CITY);
    expect(set).toMatchObject({ id: "hud-city", tag: "HUD", rules: "current", example: false, title: "Saltmarrow" });
    expect(set.variants.map((v) => v.key)).toEqual(["A", "B"]);
    expect(parseSet("hud-city", { ...CITY, example: true, rules: "stored" })).toMatchObject({ example: true, rules: "stored" });
  });

  it("names every fault of a bad set at once", () => {
    const issues = issuesOf("Hud City", {
      ...CITY, tag: "two wds", base: { fixture: "nope" }, colour: "red",
      variants: [{ key: "A", label: "One" }, { key: "A", label: "Two" }, { key: "b", label: "x".repeat(30), spec: "../escape.json" }],
    });
    expect(issues.join("\n")).toMatch(/folder name "Hud City"/);
    expect(issues.join("\n")).toMatch(/unknown field "colour"/);
    expect(issues.join("\n")).toMatch(/tag must be one word/);
    expect(issues.join("\n")).toMatch(/base\.fixture "nope" is not one of/);
    expect(issues.join("\n")).toMatch(/variants\[1\]\.key "A" is used twice/);
    expect(issues.join("\n")).toMatch(/variants\[2\]\.key must be one capital letter/);
    expect(issues.join("\n")).toMatch(/variants\[2\]\.label is longer than 24/);
    expect(issues.join("\n")).toMatch(/variants\[2\]\.spec must name a \.json file in the set's folder/);
    expect(issuesOf("hud-city", { ...CITY, variants: [CITY.variants[0]] }).join()).toMatch(/2 to 8 entries/);
    expect(issuesOf("hud-city", { ...CITY, base: { path: "../outside.json" } }).join()).toMatch(/inside the repo/);
    expect(issuesOf("hud-city", { ...CITY, base: { path: "/etc/passwd.json" } }).join()).toMatch(/inside the repo/);
  });

  it("says which file a fault is in when loaded from the repo", () => {
    const files = memoryFiles({ "variants/hud-city/set.json": JSON.stringify({ ...CITY, name: "" }) });
    expect(() => loadSet("hud-city", files.read)).toThrow(/variants\/hud-city\/set\.json: name must be text/);
    expect(() => loadSet("feel-city", files.read)).toThrow(/variants\/feel-city\/set\.json does not exist/);
  });
});

describe("mergePatch", () => {
  it("merges objects, removes with null and replaces arrays whole", () => {
    const base = { meta: { title: "T", camera: "chase", themes: ["a", "b"] }, items: [{ id: 1 }, { id: 2 }] };
    expect(mergePatch(base, { meta: { camera: "first", title: null, themes: ["c"] }, items: [{ id: 9 }], feel: { walk: 2 } })).toEqual({
      meta: { camera: "first", themes: ["c"] }, items: [{ id: 9 }], feel: { walk: 2 },
    });
    expect(base.meta.camera).toBe("chase");
  });

  it("lostPaths lists what a parse dropped or changed", () => {
    expect(lostPaths({ meta: { camera: "first", hud: { style: "x" } }, gone: null }, { meta: { camera: "first" } })).toEqual(["meta.hud"]);
    expect(lostPaths({ list: [{ a: 1 }, { a: 2 }] }, { list: [{ a: 1, b: 0 }, { a: 3 }] })).toEqual(["list[1].a"]);
    expect(lostPaths({ a: { b: 1 } }, { a: { b: 1, c: 2 } })).toEqual([]);
  });
});

describe("a variant's game", () => {
  it("has an id that depends only on the set and the key, and fits the game id form", () => {
    const id = variantGameId("hud-city", "B");
    expect(id).toBe(variantGameId("hud-city", "B"));
    expect(id).toMatch(/^[a-z0-9]{16}$/);
    const ids = ["A", "B", "C", "A1"].flatMap((k) => ["hud-city", "feel-city", "hudcity"].map((s) => variantGameId(s, k)));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("is titled with the set's tag, the key and the label", () => {
    const set = parseSet("hud-city", CITY);
    const mark = markOf(set, set.variants[1]!);
    expect(mark).toEqual({ set: "hud-city", key: "B", label: "Tough", tag: "HUD", name: CITY.name, question: CITY.question, note: "Harder fights." });
    expect(variantTitle("Saltmarrow", mark)).toBe("Saltmarrow · HUD B · Tough");
  });

  it("is the base with the set's patch and then its own, built as a new game", () => {
    const set = parseSet("hud-city", CITY);
    const files = memoryFiles();
    const a = variantInput(set, "A", files.read);
    const b = variantInput(set, "B", files.read);
    expect(a.spec.meta).toMatchObject({ camera: "first", difficulty: "standard", sim: SIM_VERSION, title: FIXTURES.open_saltmarrow!.meta.title });
    expect(b.spec.meta).toMatchObject({ camera: "first", difficulty: "tough", sim: SIM_VERSION });
    expect(a.baseTitle).toBe("Saltmarrow");
    expect(a.hash).not.toBe(b.hash);
    expect(variantInput(set, "A", files.read).hash).toBe(a.hash);
    expect(FIXTURES.open_saltmarrow!.meta.camera).toBeUndefined();
    const stored = variantInput(parseSet("hud-city", { ...CITY, rules: "stored" }), "A", files.read);
    expect(stored.spec.meta.sim).toBeUndefined();
    expect(stored.hash).not.toBe(a.hash);
  });

  it("refuses a patch the spec does not keep, and a spec that does not parse", () => {
    const files = memoryFiles();
    const unknown = parseSet("hud-city", { ...CITY, variants: [CITY.variants[0], { key: "B", label: "Unknown", patch: { meta: { noSuchField: { style: "tactical" } } } }] });
    expect(() => variantInput(unknown, "B", files.read)).toThrow(/does not keep what the patch sets at meta\.noSuchField/);
    const bad = parseSet("hud-city", { ...CITY, variants: [CITY.variants[0], { key: "B", label: "Bad", patch: { meta: { camera: "sideways" } } }] });
    expect(() => variantInput(bad, "B", files.read)).toThrow(/variant B does not parse as a game/);
  });

  it("takes a whole replacement spec or bundle from the set's folder, and a base from a path", () => {
    const fox = FIXTURES.top_lanternfox!;
    const rewritten = { ...fox, meta: { ...fox.meta, tagline: "A shorter line." } };
    const assets = { base: "https://cdn.example/lib", slots: { player: { asset: "hero" } }, assets: {} };
    const own = { base: "", slots: { player: { asset: "other_hero" } }, assets: {} };
    const files = memoryFiles({
      "variants/text-fox/c.json": JSON.stringify(rewritten),
      "variants/text-fox/d.json": JSON.stringify({ spec: rewritten, assets: own, balance: { "boss.hp": 0.8 } }),
      "docs/study/fox.json": JSON.stringify({ spec: fox, assets, balance: { "boss.hp": 0.5 } }),
    });
    const set = parseSet("text-fox", {
      name: "Fox text", tag: "Text", question: "Which text reads best?", base: { path: "docs/study/fox.json" }, rules: "stored",
      variants: [{ key: "A", label: "Stored" }, { key: "C", label: "Short", spec: "c.json" }, { key: "D", label: "Short, own art", spec: "d.json", patch: { meta: { difficulty: "relaxed" } } }],
    });
    const a = variantInput(set, "A", files.read);
    expect(a.assets).toEqual(assets);
    expect(a.balance).toEqual({ "boss.hp": 0.5 });
    expect(a.baseTitle).toBe(fox.meta.title);
    const c = variantInput(set, "C", files.read);
    expect(c.spec.meta.tagline).toBe("A shorter line.");
    expect(c.assets).toEqual(assets);
    expect(c.balance).toBeUndefined();
    const d = variantInput(set, "D", files.read);
    expect(d.spec.meta).toMatchObject({ tagline: "A shorter line.", difficulty: "relaxed" });
    expect(d.balance).toEqual({ "boss.hp": 0.8 });
    expect(d.assets).toEqual(own);
    expect(() => variantInput(parseSet("text-fox", { ...CITY, base: { path: "docs/none.json" } }), "A", files.read)).toThrow(/docs\/none\.json does not exist/);
  });
});
