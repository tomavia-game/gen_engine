import { describe, expect, it } from "vitest";
import { Button, NpcMemory, REGARD, regardOf, type GameSpec, type SimEvent } from "@gen/spec";
import type { Game } from "../game";
import { input, run, tap } from "../testing";
import { bareSpec, game, spawnOf, world } from "../test-utils";
import { regardDeed, regardHolds, regardOfNpc } from "./index";

const MAP = `
  ##############################
  #............................#
  #.....F..o...................#
  #............................#
  #.....P......................#
  #............................#
  #.................c.S........#
  #............................#
  ##############################`;

const legend = {
  F: spawnOf("npc", "baker_fen"), S: spawnOf("npc", "hermit_sedge"),
  c: spawnOf("object", "fen_chest"), o: spawnOf("object", "crate", { objectType: "breakable" }),
};

function people(mut?: (s: GameSpec) => void): GameSpec {
  return bareSpec("top", (s) => {
    s.dialogues = s.dialogues.filter((d) => d.id !== "sedge_talk");
    s.regions = s.regions.map((r) => ({ ...r, connections: r.connections.map((c) => ({ to: c.to })) }));
    s.objects = [{ id: "fen_chest", type: "chest", name: "Fen's Chest", region: "marsh_road", at: "", item: "glim", flag: "", text: "", hidden: false, owner: "baker_fen" }];
    const of = (id: string) => s.npcs.find((n) => n.id === id)!;
    of("baker_fen").memory = NpcMemory.parse({ tells: ["hermit_sedge"], gift: "flare_kit", lines: [{ regard: "cold", text: "You again." }, { regard: "hates", text: "Get out." }, { regard: "loyal", text: "You are a friend." }] });
    of("hermit_sedge").memory = NpcMemory.parse({ minds: ["harm", "kindness", "theft"], leaves: true });
    of("hermit_sedge").dialogue = "";
    mut?.(s);
  });
}

const start = (mut?: (s: GameSpec) => void): Game => game(people(mut), world({ map: MAP, legend, region: "marsh_road", id: "marsh_road" }, "top"));
const npc = (g: Game, ref: string) => g.state.entities.find((e) => e.kind === "npc" && e.ref === ref);
const at = (g: Game, ref: string, dy = 1.1) => {
  const e = npc(g, ref)!;
  g.player.x = e.x;
  g.player.y = e.y + dy;
};
const remembers = (ev: SimEvent[]) => ev.filter((e): e is Extract<SimEvent, { t: "remember" }> => e.t === "remember");
const strike = (g: Game) => run(g, 30, { aimY: -1, moveY: -0.01, buttons: Button.Attack });

describe("people remember what the player did", () => {
  it("a blow costs regard once, with a plain reason, and a fight beside them does not", () => {
    const g = start();
    at(g, "baker_fen");
    const ev = strike(g);
    expect(remembers(ev)).toEqual([{ t: "remember", npc: "baker_fen", name: "Fen", n: -1, because: "You hit Fen." }]);
    expect(g.state.regard!.find((r) => r.npc === "baker_fen")).toEqual({ npc: "baker_fen", n: -1, regard: "cold", because: "You hit Fen.", gone: false });
  });

  it("taking from an owned chest is theft, and the word reaches a friend later and weaker", () => {
    const g = start((s) => { s.npcs.find((n) => n.id === "hermit_sedge")!.region = "mill_cellars"; });
    g.player.x = 18.5;
    g.player.y = 7.3;
    const took = tap(g, Button.Interact);
    expect(remembers(took).map((e) => [e.npc, e.n])).toEqual([["baker_fen", -2]]);
    const later = run(g, Math.ceil((REGARD.tellSeconds + 1) * 60));
    expect(remembers(later)).toEqual([{ t: "remember", npc: "hermit_sedge", name: "Sedge", n: -1, because: "Sedge heard what you did to Fen." }]);
  });

  it("minds only what the memory lists", () => {
    const g = start();
    regardDeed(g, "hermit_sedge", "broken_word");
    expect(regardOfNpc(g, "hermit_sedge")).toBe(0);
    regardDeed(g, "hermit_sedge", "harm");
    expect(regardOfNpc(g, "hermit_sedge")).toBe(-1);
  });

  it("someone who hates the player refuses to talk or trade, unless the main story needs them", () => {
    const g = start();
    regardDeed(g, "baker_fen", "theft");
    at(g, "baker_fen");
    tap(g, Button.Interact);
    expect(g.state.dialogue?.text).toBe("Get out.");
    tap(g, Button.Interact);
    expect(g.state.mode).toBe("playing");

    const needed = start((s) => { s.quests = [{ id: "main_q", title: "T", desc: "", main: true, auto: true, stages: [{ text: "Talk", objective: { type: "talk", ref: "baker_fen", to: "", n: 1 }, then: [] }], rewards: [], next: "" }]; });
    regardDeed(needed, "baker_fen", "theft");
    at(needed, "baker_fen");
    tap(needed, Button.Interact);
    expect(needed.state.dialogue?.text).toBe("Get out.");
    tap(needed, Button.Interact);
    expect(needed.state.dialogue?.text).toContain("Wren, pet!");
    expect(needed.state.quests[0]!.state).toBe("done");
  });

  it("prices follow regard", () => {
    const price = (n: number) => {
      const g = start((s) => { s.npcs.find((x) => x.id === "baker_fen")!.dialogue = ""; });
      g.spec.rules = [];
      if (n) for (let i = 0; i < Math.abs(n); i++) (regardDeed(g, "baker_fen", n > 0 ? "help" : "harm"), run(g, 60 * 5));
      at(g, "baker_fen");
      tap(g, Button.Interact);
      while (g.state.mode === "dialogue") tap(g, Button.Interact);
      return g.state.shop?.items.find((i) => i.item === "flare_kit")?.price;
    };
    expect([price(-1), price(0), price(1)]).toEqual([24, 20, 18]);
  });

  it("a loyal person says so and gives the gift once", () => {
    const g = start();
    regardDeed(g, "baker_fen", "help");
    regardDeed(g, "baker_fen", "help");
    expect(regardOf(regardOfNpc(g, "baker_fen"))).toBe("loyal");
    at(g, "baker_fen");
    tap(g, Button.Interact);
    expect(g.state.dialogue?.text).toBe("You are a friend. I kept this for you. Take it.");
    expect(g.state.player.inventory.flare_kit).toBe(1);
    while (g.state.mode !== "playing") g.step(input({ ui: { type: g.state.mode === "shop" ? "close" : "dialogue_advance" } }));
    tap(g, Button.Interact);
    expect(g.state.dialogue?.text).not.toContain("I kept this");
    expect(g.state.player.inventory.flare_kit).toBe(1);
  });

  it("a person who leaves is gone for good, also after a save, and one the story needs stays", () => {
    const g = start();
    for (let i = 0; i < 3; i++) (regardDeed(g, "hermit_sedge", "harm"), run(g, 60 * 5));
    expect(npc(g, "hermit_sedge")).toBeUndefined();
    expect(g.state.regard!.find((r) => r.npc === "hermit_sedge")).toMatchObject({ gone: true, because: "Sedge has left for good." });
    const again = start();
    again.load(g.save());
    expect(npc(again, "hermit_sedge")).toBeUndefined();
    const kept = start((s) => { s.win = { kind: "quest", ref: "main_q", n: 0, text: "" }; s.quests = [{ id: "main_q", title: "T", desc: "", main: true, auto: true, stages: [{ text: "Talk", objective: { type: "talk", ref: "hermit_sedge", to: "", n: 1 }, then: [] }], rewards: [], next: "" }]; });
    for (let i = 0; i < 3; i++) (regardDeed(kept, "hermit_sedge", "harm"), run(kept, 60 * 5));
    expect(npc(kept, "hermit_sedge")).toBeDefined();
  });

  it("a rule can move regard, read it and fire when it is reached", () => {
    const g = start((s) => {
      s.rules = [
        { id: "a", on: "flag_set", ref: "good", n: 0, if: [], do: [{ do: "regard", ref: "hermit_sedge", n: 2, at: "", text: "You lit the lamp." }], once: true },
        { id: "b", on: "regard_reached", ref: "hermit_sedge", n: 1, if: [{ test: "regard", ref: "hermit_sedge", op: "ge", n: 2 }], do: [{ do: "set_flag", ref: "seen", n: 0, at: "", text: "" }], once: true },
      ];
    });
    g.d.state.flags.good = false;
    g.signal("flag_set", "good", 0);
    expect(g.state.flags.seen).toBe(true);
    expect(regardHolds(0, "is", 0)).toBe(true);
    expect(regardHolds(-2, "le", -1)).toBe(true);
  });

  it("waste is noticed only by people who mind it and can see it", () => {
    const g = start((s) => { s.npcs.find((n) => n.id === "baker_fen")!.memory!.minds = ["waste"]; });
    run(g, 1);
    const p = g.player;
    p.x = 9.5;
    p.y = 3.7;
    strike(g);
    expect((g.d.mx!.regard as { people: Record<string, { v: number }> }).people.baker_fen!.v).toBe(-0.5);
  });

  it("a loyal person who promised to stand by the player comes to the boss and helps once", () => {
    const g = game(people((s) => {
      Object.assign(s.npcs.find((n) => n.id === "baker_fen")!, { region: "lowmarsh" });
      s.npcs.find((n) => n.id === "baker_fen")!.memory!.gift = "the_unread";
    }), world({ map: MAP.replace("F", ".").replace("o", "B"), legend: { ...legend, B: spawnOf("boss", "the_unread") }, region: "marsh_road", id: "marsh_road" }, "top"));
    for (let i = 0; i < 2; i++) regardDeed(g, "baker_fen", "help");
    (g.d.mx!.regard as { people: Record<string, { gift: string }> }).people.baker_fen!.gift = "stands";
    g.d.pl.godMode = true;
    run(g, 240);
    expect(g.state.boss?.ref).toBe("the_unread");
    expect(npc(g, "baker_fen")).toBeDefined();
    g.player.hp = 1;
    const ev = run(g, 5);
    expect(g.player.hp).toBeGreaterThan(1);
    expect(ev.filter((e) => e.t === "toast").map((e) => (e as { text: string }).text)).toEqual(["Fen patched you up."]);
  });

  it("a game without memories carries no regard", () => {
    const g = game(bareSpec("top"), world({ map: MAP, legend: { ...legend, c: { tile: 0 } } }, "top"));
    run(g, 5);
    expect(g.state.regard).toBeUndefined();
    expect(g.d.mx).toBeUndefined();
  });
});
