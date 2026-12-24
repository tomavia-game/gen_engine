import { describe, expect, it } from "vitest";
import type { GameSpec } from "@gen/spec";
import { doubledGifts, repeatedHandouts, runStatic, staticCheck } from "@gen/verify";
import { buildWorld } from "@gen/worldgen";
import type { Game } from "../../../sim/src/game";
import { createSim } from "../../../sim/src/index";
import { compile } from "./compile";
import { decompile } from "./decompile";
import { rebuilt, rooftopAuthored, rooftopStored } from "./rooftop.testkit";

const holders = (s: GameSpec, item: string) => [
  ...s.player.items.filter((i) => i.item === item).map(() => "start"),
  ...s.regions.flatMap((r) => r.beats.filter((b) => b.beat === "treasure" && b.ref === item).map(() => r.id)),
  ...s.objects.filter((o) => ["chest", "pickup"].includes(o.type) && o.item === item).map((o) => o.id),
  ...s.rules.filter((r) => r.do.some((a) => a.do === "give_item" && a.ref === item)).map((r) => r.id),
  ...s.quests.flatMap((q) => q.stages.flatMap((st, i) => st.then.filter((a) => a.do === "give_item" && a.ref === item).map(() => `${q.id}:${i}`))),
  ...s.dialogues.filter((d) => JSON.stringify(d).includes(`"give_item","ref":"${item}"`)).map((d) => d.id),
];
const beats = (s: GameSpec, region: string) => s.regions.find((r) => r.id === region)!.beats.map((b) => (b.ref ? `${b.beat}:${b.ref}` : b.beat));
const codes = (s: GameSpec) => runStatic(s).issues.map((i) => i.code);

describe("one source for what a step pays (#307)", () => {
  it("the stored game's chests come before the steps that pay, and its letters four times", () => {
    const s = rooftopStored();
    expect(doubledGifts(s).filter((g) => g.early).map((g) => g.item)).toEqual(expect.arrayContaining(["quick_laces", "spring_sneakers"]));
    expect(repeatedHandouts(s).map((h) => [h.item, h.need, h.handouts.reduce((n, x) => n + x.n, 0)])).toEqual([["letter", 5, 20]]);
    expect(codes(s)).toEqual(expect.arrayContaining(["item.before_payment", "item.oversupplied"]));
  });

  for (const [name, build] of [["as the model wrote it", () => compile(rooftopAuthored()).spec], ["from the stored game's sections", () => rebuilt(rooftopStored()).spec]] as const) {
    it(`built ${name}, each move has its delivery and the letters are five`, () => {
      const s = build();
      expect(holders(s, "quick_laces")).toEqual(["r_letter1_laces"]);
      expect(holders(s, "spring_sneakers")).toEqual(["r_letter2_sneakers"]);
      expect(holders(s, "sail_jacket")).toEqual(["r_letter3_jacket"]);
      expect(holders(s, "letter")).toEqual(["main_route:0"]);
      expect(holders(s, "tower_key")).toEqual(["r_letter4_key"]);
      expect(s.quests[0]!.stages[0]!.then.find((a) => a.do === "give_item")!.n).toBe(5);
      const [harbor, market] = [beats(s, "harbor_roofs"), beats(s, "market_awnings")];
      expect(harbor.indexOf("teach:dash")).toBeGreaterThan(harbor.indexOf("landmark:bakery_mailbox"));
      expect(market.indexOf("teach:double_jump")).toBeGreaterThan(market.indexOf("landmark:fruit_stall_mailbox"));
      const found = staticCheck(s).issues;
      expect(found.filter((i) => i.severity === "error")).toEqual([]);
      expect(found.filter((i) => ["item.before_payment", "item.oversupplied", "progress.teach_order"].includes(i.code))).toEqual([]);
    });
  }

  it("a mailbox asks for its letter and never for the gift it pays (#343)", () => {
    const reasons = (s: GameSpec) => s.quests[0]!.stages.flatMap((st, stage) => {
      if (st.objective.type !== "deliver") return [];
      const g = createSim({ spec: s, world: buildWorld(s, s.meta.seed), seed: s.meta.seed, autostart: true }) as Game;
      const area = s.objects.find((o) => o.id === st.objective.to)!.region;
      g.inject({ area, quests: { main_route: stage }, items: { letter: 5 } } as Parameters<Game["inject"]>[0]);
      for (let i = 0; i < 60; i++) g.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 });
      return [`${g.state.guide?.instruction} ${g.state.guide?.reason}`];
    });
    expect(reasons(rooftopStored()).join(" ")).toContain("The Bakery Mailbox needs the Quick Laces.");
    const s = compile(rooftopAuthored()).spec;
    expect(s.objects.filter((o) => o.type === "altar").map((o) => [o.item, o.gate])).toEqual(Array.from({ length: 5 }, () => ["", undefined]));
    expect(reasons(s)).toHaveLength(5);
    expect(reasons(s).filter((r) => /Mailbox needs/.test(r))).toEqual([]);
  });

  it("an altar whose own item comes from elsewhere still takes it", () => {
    const s = rooftopStored();
    s.objects.find((o) => o.id === "mailbox_bell")!.item = "quick_laces";
    expect(rebuilt(s).spec.objects.find((o) => o.id === "mailbox_bell")!.item).toBe("quick_laces");
  });

  it("a chest the way to the paying step needs stays, and so does an item a step collects", () => {
    const s = rooftopStored();
    s.regions[0]!.beats.splice(9, 1);
    s.regions[0]!.beats.splice(2, 0, { beat: "treasure", ref: "spring_sneakers" });
    s.regions[0]!.connections[0]!.gate = { kind: "ability", ref: "double_jump", n: 1 };
    expect(holders(rebuilt(s).spec, "spring_sneakers")).toContain("harbor_roofs");
    const t = rooftopStored();
    t.quests[0]!.stages.splice(1, 0, { text: "Find the Quick Laces", objective: { type: "collect", ref: "quick_laces", to: "", n: 1 }, then: [] });
    for (const r of t.rules) if (r.on === "quest_stage") r.n++;
    expect(holders(rebuilt(t).spec, "quick_laces")).toEqual(["harbor_roofs", "r_letter1_laces"]);
  });

  it("deliveries use up their item, so a new game holds one for each", () => {
    const strip = (s: GameSpec) => {
      s.player.items = [];
      for (const list of [...s.rules.map((r) => r.do), ...s.quests.flatMap((q) => q.stages.map((st) => st.then)), ...s.dialogues.flatMap((d) => d.nodes.map((n) => n.do))]) {
        for (let i = list.length - 1; i >= 0; i--) if (list[i]!.do === "give_item" && list[i]!.ref === "letter") list.splice(i, 1);
      }
      return s;
    };
    expect(holders(rebuilt(strip(rooftopStored())).spec, "letter")).toHaveLength(5);
  });

  it("two letters handed out twice are each settled by their own hand-outs", () => {
    const s = rooftopStored();
    s.items.push({ ...structuredClone(s.items[0]!), id: "parcel", name: "Parcel" });
    s.player.items.push({ item: "parcel", n: 1 });
    s.quests[0]!.stages[0]!.then.push({ do: "give_item", ref: "parcel", n: 1, at: "", text: "" });
    s.quests[0]!.stages.splice(2, 0, { text: "Bring the Parcel to Rook", objective: { type: "deliver", ref: "parcel", to: "rook", n: 1 }, then: [] });
    for (const r of s.rules) if (r.on === "quest_stage" && r.n > 2) r.n++;
    const c = rebuilt(s).spec;
    expect([holders(c, "letter"), holders(c, "parcel")]).toEqual([["main_route:0"], ["main_route:0"]]);
  });

  it("a stored game built again for an edit keeps its sources", () => {
    const d = decompile(rooftopStored());
    const s = compile({ seed: 9153, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, sim: d.sim }).spec;
    expect(holders(s, "quick_laces")).toEqual(["harbor_roofs", "r_letter1_laces"]);
    expect(holders(s, "letter")).toHaveLength(4);
  });
});
