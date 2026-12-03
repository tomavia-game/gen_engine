import { describe, expect, it } from "vitest";
import { REGIONAL_FIXTURES as FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import { BEHAVIOR_ELEMENTS, MINION_REF, type BehaviorElement } from "@gen/design";
import { staticCheck } from "@gen/verify";
import { compile, type Authoring } from "../compile/compile";
import { decompile } from "../compile/decompile";
import { elementQuery, encountersElements, ELEMENTS_INSTRUCTION } from "./prompt";
import { elementsOn } from "./switch";

const fromFixture = (spec: GameSpec): Authoring => {
  const d = decompile(spec);
  return { seed: spec.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables };
};

const forView = (view: "side" | "top", pred: (e: BehaviorElement) => boolean = () => true) => BEHAVIOR_ELEMENTS.find((e) => e.views.includes(view) && pred(e))!;

/** A fixture whose first two enemies take the element's first archetype and carry it by id. */
function withElement(name: "side_emberwake" | "top_lanternfox", el: BehaviorElement, enemies = 1, id = el.id): Authoring {
  const a = fromFixture(FIXTURES[name]!);
  const sk = a.skeleton!.enemies!;
  for (let i = 0; i < enemies; i++) sk[i]!.archetype = el.archetypes[0]!;
  a.encounters!.behaviors = sk.slice(0, enemies).map((e) => ({ id, enemy: e.id, states: [] }));
  return { ...a, elements: true };
}

const filled = (el: BehaviorElement, minion: string) =>
  el.behavior.states.map((s) => ({
    ...s,
    enter: s.enter.map((x) => (x.ref === MINION_REF ? { ...x, ref: minion } : x)),
    tick: s.tick.map((x) => (x.ref === MINION_REF ? { ...x, ref: minion } : x)),
  }));

describe("the switch", () => {
  it("is on with PIPELINE_ELEMENTS=1 or the Savant preset, and off with PIPELINE_ELEMENTS=0 everywhere", () => {
    expect(elementsOn({})).toBe(false);
    expect(elementsOn({ PIPELINE_ELEMENTS: "1" })).toBe(true);
    expect(elementsOn({ MODEL_PRESET: "savant" })).toBe(true);
    expect(elementsOn({ MODEL_PRESET: "savant", PIPELINE_ELEMENTS: "0" })).toBe(false);
  });
});

describe("the encounters shortlist", () => {
  it("is deterministic, suits the view and the game's archetypes, and carries the instruction", () => {
    for (const name of ["side_emberwake", "top_lanternfox"] as const) {
      const a = fromFixture(FIXTURES[name]!);
      const q = elementQuery(a.axes, a.brief!);
      const ctx = encountersElements(a.axes, a.brief!);
      expect(encountersElements(a.axes, a.brief!)).toBe(ctx);
      if (!ctx) continue;
      expect(ctx.startsWith(ELEMENTS_INSTRUCTION)).toBe(true);
      const ids = [...ctx.matchAll(/^- ([a-z0-9_]+) \(/gm)].map((m) => m[1]!);
      expect(ids.length).toBeGreaterThan(0);
      for (const id of ids) {
        const el = BEHAVIOR_ELEMENTS.find((e) => e.id === id)!;
        expect(el.views).toContain(a.axes.view);
        expect(el.archetypes.some((x) => q.archetypes.includes(x))).toBe(true);
      }
    }
  });
});

describe("compiling library behaviours", () => {
  it("inlines an element's proven states on the named enemy", () => {
    for (const name of ["side_emberwake", "top_lanternfox"] as const) {
      const view = name === "side_emberwake" ? "side" : "top";
      const el = forView(view);
      const { spec, repairs } = compile(withElement(name, el));
      const host = spec.enemies[0]!;
      expect(host.behavior).toBe(el.id);
      const minion = spec.behaviors[0]!.states.flatMap((s) => [...s.enter, ...s.tick]).find((x) => x.do === "spawn_minion")?.ref ?? "";
      expect(spec.behaviors).toEqual([{ id: el.id, states: filled(el, minion) }]);
      if (el.needs.includes("minion")) expect(spec.enemies.map((e) => e.id).filter((x) => x !== host.id)).toContain(minion);
      expect(repairs.filter((r) => r.includes("dropped"))).toEqual([]);
      expect(staticCheck(spec).issues.filter((i) => i.severity === "error" && !i.fixed)).toEqual([]);
    }
  });

  it("gives each enemy its own copy when two use the same element", () => {
    const el = forView("side");
    const { spec } = compile(withElement("side_emberwake", el, 2));
    expect(spec.behaviors.map((b) => b.id)).toEqual([el.id, `${el.id}_2`]);
    expect(spec.enemies.slice(0, 2).map((e) => e.behavior)).toEqual([el.id, `${el.id}_2`]);
    expect(spec.behaviors[1]!.states.map((s) => s.id)).toEqual(el.behavior.states.map((s) => s.id));
  });

  it("drops an unknown id, an unproven archetype and an unproven view with a note", () => {
    const el = forView("side");
    const unknown = withElement("side_emberwake", el, 1, "no_such_element");
    let r = compile(unknown);
    expect(r.spec.behaviors).toEqual([]);
    expect(r.spec.enemies[0]!.behavior).toBe("");
    expect(r.repairs.join("\n")).toMatch(/no library behaviour "no_such_element"/);

    const wrongArch = withElement("side_emberwake", el);
    const other = (["walker", "chaser", "charger", "shooter", "flyer", "brute", "turret"] as const).find((x) => !el.archetypes.includes(x))!;
    wrongArch.skeleton!.enemies![0]!.archetype = other;
    r = compile(wrongArch);
    expect(r.spec.behaviors).toEqual([]);
    expect(r.repairs.join("\n")).toMatch(/not proven on a/);

    const sideOnly = BEHAVIOR_ELEMENTS.find((e) => !e.views.includes("top"));
    if (sideOnly) {
      r = compile(withElement("top_lanternfox", sideOnly));
      expect(r.spec.behaviors).toEqual([]);
      expect(r.repairs.join("\n")).toMatch(/not proven in the top view/);
    }
  });

  it("drops an element that needs a minion when the game has no other enemy", () => {
    // A nest with no minion is turned into a chaser by compile, so use an element that also goes on something else.
    const plain = (e: BehaviorElement) => e.archetypes.find((x) => x !== "spawner" && x !== "splitter");
    const el = BEHAVIOR_ELEMENTS.find((e) => e.needs.includes("minion") && e.views.includes("side") && plain(e));
    if (!el) return;
    const a = withElement("side_emberwake", el);
    a.skeleton!.enemies = a.skeleton!.enemies!.slice(0, 1);
    a.skeleton!.enemies[0]!.archetype = plain(el)!;
    a.skeleton!.enemies[0]!.minion = "";
    const { spec, repairs } = compile(a);
    expect(spec.behaviors).toEqual([]);
    expect(repairs.join("\n")).toMatch(/needs a minion/);
  });

  it("with elements off, an entry with empty states is dropped as before", () => {
    const el = forView("side");
    const a = { ...withElement("side_emberwake", el), elements: false };
    const { spec } = compile(a);
    expect(spec.behaviors).toEqual([]);
    expect(spec.enemies[0]!.behavior).toBe("");
  });

  it("round-trips: compile, decompile, compile keeps every behaviour field for field", () => {
    for (const name of ["side_emberwake", "top_lanternfox"] as const) {
      const el = forView(name === "side_emberwake" ? "side" : "top");
      const first = compile(withElement(name, el, 2)).spec;
      const d = decompile(first);
      const again = compile({ seed: first.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables }).spec;
      expect(again.behaviors).toEqual(first.behaviors);
      expect(again.enemies.map((e) => [e.id, e.behavior])).toEqual(first.enemies.map((e) => [e.id, e.behavior]));
    }
  });
});
