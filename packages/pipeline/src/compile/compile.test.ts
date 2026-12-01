import { describe, expect, it } from "vitest";
import { REGIONAL_FIXTURES as FIXTURES } from "@gen/spec/fixtures";
import { parseSpec, type GameSpec } from "@gen/spec";
import { compile, type Authoring } from "./compile";
import { decompile } from "./decompile";
import { staticCheck } from "@gen/verify";
import { degrade } from "../stages/repair";
import { collectRefs, refExists } from "./refs";
import { arbitrary } from "../schema/builder";
import { briefSchema, encountersSchema, narrativeSchema, skeletonSchema, tablesSchema } from "../authoring/schemas";
import { rng } from "../util/text";

const fromFixture = (spec: GameSpec): Authoring => {
  const d = decompile(spec);
  return { seed: spec.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables };
};

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

describe("compile round trip", () => {
  for (const [name, spec] of Object.entries(FIXTURES)) {
    it(`${name}: decompile -> compile keeps the game`, () => {
      const { spec: out, repairs } = compile(fromFixture(spec));
      expect(out.regions.map((r) => r.id)).toEqual(spec.regions.map((r) => r.id));
      expect(out.enemies.map((e) => e.id)).toEqual(spec.enemies.map((e) => e.id));
      expect(out.quests.map((q) => q.id)).toEqual(spec.quests.map((q) => q.id));
      expect(out.dialogues.map((d) => d.id)).toEqual(spec.dialogues.map((d) => d.id));
      expect(out.bosses[0]!.phases.length).toBe(spec.bosses[0]!.phases.length);
      expect(out.win).toEqual(spec.win);
      const errors = staticCheck(out).issues.filter((i) => i.severity === "error" && !i.fixed);
      expect(errors, JSON.stringify(errors, null, 1)).toEqual([]);
      // Well-formed input needs no structural repairs beyond cosmetic ones.
      expect(repairs.filter((r) => /dropped|unreachable|could never/.test(r))).toEqual([]);
    });
  }
});

describe("compile repairs", () => {
  const base = () => fromFixture(FIXTURES.side_emberwake!);

  it("slugs and de-duplicates ids and remaps references by name", () => {
    const a = base();
    a.skeleton!.enemies!.push({ ...clone(a.skeleton!.enemies![0]!), name: "Frost Mite Elder" });
    a.skeleton!.npcs![0]!.region = "The Pinewood";
    a.encounters!.regions![0]!.enemies = [{ enemy: "Frost Mite", weight: 2 }];
    const { spec } = compile(a);
    const ids = spec.enemies.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("frost_mite_2");
    expect(spec.npcs[0]!.region).toBe("pinewood");
    expect(spec.regions[0]!.enemies[0]!.enemy).toBe("frost_mite");
  });

  it("drops actions whose target cannot be resolved and keeps the rest", () => {
    const a = base();
    a.skeleton!.rules!.push({ id: "bad", on: "enter_region", ref: "summit", n: 0, if: [], do: [{ do: "give_item", ref: "nonexistent_thing_zz", n: 1, at: "", text: "" }, { do: "toast", ref: "", n: 0, at: "", text: "Brrr." }], once: true });
    const { spec } = compile(a);
    const rule = spec.rules.find((r) => r.id === "bad")!;
    expect(rule.do).toEqual([{ do: "toast", ref: "", n: 0, at: "", text: "Brrr." }]);
  });

  it("remaps vocabulary invalid for the view", () => {
    const a = fromFixture(FIXTURES.top_lanternfox!);
    a.skeleton!.regions![1]!.beats.push({ beat: "platforming", ref: "" });
    a.skeleton!.regions![1]!.layout = "side_linear";
    a.skeleton!.player!.abilities = ["dash", "double_jump"];
    const { spec } = compile(a);
    expect(spec.regions[1]!.layout).toBe("top_overworld");
    expect(spec.regions[1]!.beats.some((b) => b.beat === "platforming")).toBe(false);
    expect(spec.player.abilities).toEqual(["dash"]);
  });

  it("guarantees lock-and-key: a key that is never placed gets placed before its gate", () => {
    const a = base();
    a.skeleton!.regions![1]!.beats = a.skeleton!.regions![1]!.beats.filter((b) => b.ref !== "beacon_key");
    const { spec, repairs } = compile(a);
    expect(repairs.some((r) => r.includes("beacon_key"))).toBe(true);
    const stair = spec.regions.find((r) => r.id === "frozen_stair")!;
    expect(stair.beats.some((b) => b.beat === "treasure" && b.ref === "beacon_key")).toBe(true);
    expect(staticCheck(spec).issues.filter((i) => i.code === "progress.gate_unsatisfiable")).toEqual([]);
  });

  it("creates an ability item when an ability gate has no source", () => {
    const a = base();
    a.skeleton!.items = a.skeleton!.items!.filter((i) => i.id !== "ember_boots");
    a.skeleton!.regions![0]!.beats = a.skeleton!.regions![0]!.beats.filter((b) => b.ref !== "ember_boots");
    const { spec } = compile(a);
    const relic = spec.items.find((i) => i.kind === "ability" && i.ref === "dash")!;
    expect(relic).toBeTruthy();
    const pine = spec.regions[0]!;
    const at = pine.beats.findIndex((b) => b.ref === relic.id);
    expect(at).toBeGreaterThan(-1);
    expect(pine.beats[at + 1]).toEqual({ beat: "teach", ref: "dash" });
  });

  it("fixes boss phase order and fills missing phases", () => {
    const a = base();
    a.encounters!.bosses![0]!.phases = [
      { untilHpPct: 0, bark: "", attacks: [{ pattern: "slam", power: 9, speed: 0, element: "ice", minion: "" }] },
      { untilHpPct: 0.5, bark: "", attacks: [{ pattern: "summon", power: 2, speed: 2, element: "none", minion: "nobody" }] },
    ];
    let { spec } = compile(a);
    const ph = spec.bosses[0]!.phases;
    expect(ph.map((p) => p.untilHpPct)).toEqual([50, 0]);
    expect(ph[1]!.attacks[0]!.power).toBe(5);
    expect(ph[0]!.attacks[0]!.minion).not.toBe("nobody");
    a.encounters = null;
    ({ spec } = compile(a));
    expect(spec.bosses[0]!.phases.length).toBeGreaterThanOrEqual(2);
  });

  it("makes a repeated boss phase learn a new move", () => {
    const a = base();
    const atk = { pattern: "charge" as const, power: 2, speed: 2, element: "none" as const, minion: "" };
    a.encounters!.bosses![0]!.phases = [
      { untilHpPct: 50, bark: "", attacks: [atk, { ...atk, pattern: "slam" }] },
      { untilHpPct: 0, bark: "", attacks: [{ ...atk, speed: 4 }, { ...atk, pattern: "slam", speed: 4 }] },
    ];
    const { spec } = compile(a);
    const ph = spec.bosses[0]!.phases;
    expect(ph[1]!.attacks.map((x) => x.pattern)).toEqual(["charge", "slam", "leap"]);
  });

  it("repairs dialogue graphs", () => {
    const a = base();
    const d = a.narrative!.dialogues![0]!;
    d.starts = [{ node: "after_boss", if: [{ test: "flag", ref: "boss_down", op: "is", n: 0 }] }];
    d.nodes[0]!.next = "no_such_node";
    d.nodes.push({ ...clone(d.nodes[0]!) });
    const { spec } = compile(a);
    const out = spec.dialogues[0]!;
    expect(out.starts[out.starts.length - 1]!.if).toEqual([]);
    expect(out.nodes[0]!.next).toBe("end");
    expect(new Set(out.nodes.map((n) => n.id)).size).toBe(out.nodes.length);
  });

  it("makes the main quest require the final boss", () => {
    const a = base();
    a.skeleton!.quests![0]!.stages = a.skeleton!.quests![0]!.stages.filter((st) => st.objective.type !== "defeat");
    const { spec, repairs } = compile(a);
    const main = spec.quests.find((q) => q.main)!;
    expect(main.stages[main.stages.length - 1]!.objective).toMatchObject({ type: "defeat", ref: "rime_warden" });
    expect(repairs.some((r) => r.includes("final boss"))).toBe(true);
  });

  it("flips once-guards written backwards", () => {
    const a = base();
    a.skeleton!.rules!.push({ id: "pick", on: "enter_region", ref: "summit", n: 0, if: [{ test: "flag", ref: "picked", op: "is", n: 0 }], do: [{ do: "set_flag", ref: "picked", n: 0, at: "", text: "" }], once: true });
    const { spec } = compile(a);
    expect(spec.rules.find((r) => r.id === "pick")!.if[0]!.op).toBe("not");
  });

  it("opens with an unreachable first-meeting node until it has been heard", () => {
    const a = base();
    const d = a.narrative!.dialogues![0]!;
    d.starts = [{ node: "again", if: [] }];
    const { spec } = compile(a);
    const out = spec.dialogues[0]!;
    expect(out.starts).toEqual([{ node: "hello", if: [{ test: "flag", ref: "met_tamsin_talk", op: "not", n: 0 }] }, { node: "again", if: [] }]);
    expect(out.nodes[0]!.do).toContainEqual({ do: "set_flag", ref: "met_tamsin_talk", n: 0, at: "", text: "" });
  });

  it("tries conditional dialogue starts before the unconditional one", () => {
    const a = base();
    const d = a.narrative!.dialogues![0]!;
    const ids = d.nodes.map((n) => n.id);
    // A "thank you" entry with no condition written first, the quest entries after it.
    d.starts = [
      { node: ids[1]!, if: [] },
      { node: ids[0]!, if: [{ test: "flag", ref: "boss_down", op: "not", n: 0 }] },
    ];
    const { spec, repairs } = compile(a);
    const out = spec.dialogues[0]!;
    expect(out.starts[0]!.if.length).toBeGreaterThan(0);
    expect(out.starts[out.starts.length - 1]).toEqual({ node: ids[1], if: [] });
    expect(out.starts.filter((st) => !st.if.length).length).toBe(1);
    expect(repairs.some((r) => r.includes("conditional starts moved"))).toBe(true);
    expect(staticCheck(spec).issues.filter((i) => i.code === "dialogue.start_shadowed")).toEqual([]);
  });

  it("places enough copies of an item a quest needs several of", () => {
    const a = base();
    a.skeleton!.quests![1]!.stages[0]!.objective = { type: "collect", ref: "beacon_key", to: "", n: 3 };
    const { spec, repairs } = compile(a);
    const copies = spec.regions.flatMap((r) => r.beats).filter((b) => b.beat === "treasure" && b.ref === "beacon_key").length;
    expect(copies).toBeGreaterThanOrEqual(3);
    expect(repairs.some((r) => r.includes("beacon_key: 3 needed"))).toBe(true);
  });

  it("survives missing fill sections", () => {
    const a = base();
    a.narrative = null;
    a.encounters = null;
    a.tables = null;
    const { spec } = compile(a);
    expect(spec.npcs.every((n) => n.dialogue)).toBe(true);
    expect(spec.regions[0]!.enemies.length).toBeGreaterThan(0);
    expect(spec.look.uiTheme).toBeTruthy();
  });

  it("survives an empty skeleton", () => {
    const a = base();
    a.skeleton = null;
    const { spec } = compile(a);
    expect(spec.regions.length).toBe(3);
    expect(spec.win.kind).toBeTruthy();
  });
});

describe("compile property: any in-schema authoring output yields a valid spec", () => {
  const pool = [
    "pinewood", "Pinewood", "frost mite", "frost_mite", "rime_warden", "beacon_key", "old_tamsin", "dash", "double_jump", "end",
    "hello", "ask", "met_tamsin", "wake_the_flame", "summit", "frozen_stair", "gate", "keepers_hut", "ember_boots", "watch_blade",
    "Something odd!", "  ", "UPPER Case Name", "a", "123", "x_1", "region_1", "the_unread", "glim", "player", "narrator", "light",
  ];
  for (const view of ["side", "top"] as const) {
    it(`${view} view, 120 random authoring bundles`, () => {
      for (let seed = 1; seed <= Number(process.env.PROP_N ?? 120); seed++) {
        const r = rng(seed * 7919 + (view === "top" ? 1 : 0));
        const authoring: Authoring = {
          seed,
          axes: { ...decompile(FIXTURES.side_emberwake!).axes, view, combat: seed % 5 === 0 ? "none" : "melee", progression: seed % 3 === 0 ? "upgrades_xp" : "abilities" },
          brief: arbitrary(briefSchema(view).json, r, pool) as Authoring["brief"],
          skeleton: arbitrary(skeletonSchema(view).json, r, pool) as Authoring["skeleton"],
          narrative: seed % 4 === 0 ? null : (arbitrary(narrativeSchema().json, r, pool) as Authoring["narrative"]),
          encounters: arbitrary(encountersSchema().json, r, pool) as Authoring["encounters"],
          tables: arbitrary(tablesSchema().json, r, pool) as Authoring["tables"],
        };
        let spec: GameSpec;
        try {
          spec = compile(authoring).spec;
        } catch (e) {
          throw new Error(`seed ${seed} (${view}): ${(e as Error).message.slice(0, 2000)}`);
        }
        expect(() => parseSpec(spec)).not.toThrow();
        const dangling = collectRefs(spec).filter((u) => !refExists(spec, u.table, u.ref));
        expect(dangling, `seed ${seed} (${view})`).toEqual([]);
        // Structural soundness compile guarantees, as judged by @gen/verify (design-level issues are the repair loop's job).
        const checked = staticCheck(spec);
        const hard = checked.issues.filter((i) => !i.fixed && ["ref.missing", "ref.wrong_kind", "view.layout", "region.disconnected", "region.no_beats", "region.boss_beat_orphan", "region.multiple_boss_beats", "region.waves_missing", "boss.phase_order"].includes(i.code));
        expect(hard, `seed ${seed} (${view})`).toEqual([]);
        // Deeper progression dead ends are the repair loop's job; degrade() must always clear unopenable gates.
        if (checked.issues.some((i) => i.code === "progress.gate_unsatisfiable")) {
          const report = { ok: false, issues: checked.issues, playtests: [], balance: {}, checklist: [], ms: 0 };
          const d = degrade(checked.spec, report).spec;
          expect(staticCheck(d).issues.filter((i) => i.code === "progress.gate_unsatisfiable"), `degrade, seed ${seed} (${view})`).toEqual([]);
        }
      }
    });
  }
});
