import { describe, expect, it } from "vitest";
import { NpcMemory, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { Ctx } from "./context";
import { livingTop } from "./fixtures/living";
import { checkScarsUsed } from "./people";
import { buildModel } from "./solver/model";
import { search } from "./solver/search";
import { runStatic } from "./static";
import { findIssue, make } from "./testkit";

const changed = (mut: (s: GameSpec) => void) => {
  const s = livingTop();
  mut(s);
  return runStatic(s);
};
const npc = (s: GameSpec, id: string) => s.npcs.find((n) => n.id === id)!;
const rule = (id: string, on: string, ref: string, n: number, act: string, to: string) =>
  make.rule({ id, on: on as never, ref, n, if: [], do: [{ do: act as never, ref: to }], once: true });

describe("what the checks know about people and lasting changes", () => {
  it("drops references that name nobody", () => {
    const ctx = changed((s) => {
      npc(s, "orla").memory!.tells = ["pell", "nobody"];
      npc(s, "orla").memory!.gift = "crown";
      s.objects[0]!.owner = "ghost";
      s.rules[0]!.do.push(make.action({ do: "scar", ref: "flood" }));
    });
    expect(npc(ctx.spec, "orla").memory).toMatchObject({ tells: ["pell"], gift: "" });
    expect(ctx.spec.objects[0]!.owner).toBeUndefined();
    expect(ctx.spec.rules[0]!.do).toHaveLength(1);
    expect(ctx.issues.filter((i) => i.code === "ref.missing" && i.fixed)).toHaveLength(4);
  });

  it("says when a gift can never be earned, a person cannot leave, or the game asks for theft", () => {
    const ctx = changed((s) => {
      npc(s, "orla").memory = NpcMemory.parse({ minds: ["harm"], leaves: true, gift: "charm" });
      s.npcs.find((n) => n.id === "pell")!.shop = [];
      s.objects.push(make.object({ id: "tin", type: "chest", name: "Tin", region: "village", item: "honey", owner: "pell" }));
      s.regions[0]!.beats = s.regions[0]!.beats.filter((b) => b.ref !== "honey");
      s.scars!.push({ id: "never", region: "ford", kind: "frozen", text: "" });
    });
    for (const code of ["regard.gift_unearned", "regard.leaves_needed", "regard.forced_theft", "scar.never"]) expect(findIssue(ctx.issues, { code }), code).toBeDefined();
  });

  it("says that a lasting change leaves the ground of an open world as it was", () => {
    const s = structuredClone(FIXTURES.open_saltmarrow!);
    s.scars = [{ id: "fire", region: s.regions[0]!.id, kind: "burned", text: "" }];
    const ctx = new Ctx(s);
    checkScarsUsed(ctx);
    expect(findIssue(ctx.issues, { code: "scar.open_world", path: "scars" })).toBeDefined();
  });

  it("finds that a story which waits for loyalty can be lost by hurting the person", () => {
    const waits = (s: GameSpec) => {
      s.quests[0]!.stages.splice(3, 0, { text: "Win Orla's trust", objective: { type: "choice", ref: "orla_trusts", to: "", n: 1 }, then: [] });
    };
    const ctx = changed(waits);
    expect(findIssue(ctx.issues, { code: "win.unreachable" })).toBeUndefined();
    expect(findIssue(ctx.issues, { code: "progress.softlock" })).toBeDefined();
    const kind = changed((s) => { waits(s); npc(s, "orla").memory!.minds = ["help"]; });
    expect(findIssue(kind.issues, { code: "progress.softlock" })).toBeUndefined();
  });

  it("a story that needs more regard than anyone can earn is unreachable", () => {
    const ctx = changed((s) => {
      s.rules.find((r) => r.id === "friend")!.n = 3;
      s.quests[0]!.stages.splice(3, 0, { text: "Win Orla's trust", objective: { type: "choice", ref: "orla_trusts", to: "", n: 1 }, then: [] });
    });
    expect(findIssue(ctx.issues, { code: "win.unreachable" })).toBeDefined();
  });

  it("a lasting change fires its rules once and can open the way", () => {
    const gated = changed((s) => {
      s.regions[1]!.connections = s.regions[1]!.connections.map((c) => (c.to === "ford" ? { ...c, gate: { kind: "flag", ref: "road_burned", n: 0 } } : c));
    });
    expect(gated.issues.filter((i) => i.severity === "error" && !i.fixed)).toEqual([]);
    const shut = changed((s) => {
      s.regions[1]!.connections = s.regions[1]!.connections.map((c) => (c.to === "ford" ? { ...c, gate: { kind: "flag", ref: "road_burned", n: 0 } } : c));
      s.rules = s.rules.filter((r) => r.id !== "fire");
    });
    expect(findIssue(shut.issues, { code: "rule.trigger_impossible" })).toBeDefined();
    expect(findIssue(shut.issues, { code: "win.unreachable" })).toBeDefined();
  });

  it("knows a gift is a way to have an item, and costs a plain game no extra state", () => {
    const model = buildModel(runStatic(livingTop()).spec);
    expect(model.itemSources.get("charm")).toEqual([{ type: "gift", npc: "orla", path: "npcs[0].memory.gift" }]);
    const plain = livingTop();
    plain.rules = [rule("fire", "item_collected", "ledger", 0, "scar", "road_fire")];
    const bare = livingTop();
    bare.rules = plain.rules;
    for (const n of bare.npcs) delete n.memory;
    const count = (s: GameSpec) => search(buildModel(runStatic(s).spec)).nodes.length;
    expect(count(plain)).toBe(count(bare));
  });
});
