import { describe, expect, it } from "vitest";
import { SIM_PICKUP_GATE, type GameSpec, type Spawn } from "@gen/spec";
import { ACTION_IMPLS } from "../logic";
import { Game } from "../game";
import { giveItem, grantAbility } from "../logic/items";
import { asciiWorld, run } from "../testing";
import { bareSpec } from "../test-utils";

const ROOM = `
  ########################################
  #......................................#
  #..P...................................#
  #......................................#
  #......................................#
  ########################################`;

type Gate = { kind: string; ref: string; n: number };
const KELP = { x: 14.5, y: 2.5 };

function pier(o: { gate?: Gate; sim?: number; hidden?: boolean; spawns?: Spawn[]; map?: string; mut?: (s: GameSpec) => void } = {}): Game {
  const gate = (o.gate ?? { kind: "ability", ref: "swim", n: 1 }) as NonNullable<GameSpec["objects"][number]["gate"]>;
  const spec = bareSpec("top", (s) => {
    if (o.sim) s.meta.sim = o.sim;
    else delete s.meta.sim;
    const look = { tags: "thing" };
    s.items.push({ id: "kelp", name: "Sea Kelp", kind: "quest", look, desc: "", ref: "", n: 0 });
    s.items.push({ id: "ring", name: "Swim Ring", kind: "ability", look, desc: "", ref: "swim", n: 0 });
    s.items.push({ id: "tide_key", name: "Tide Key", kind: "key", look, desc: "", ref: "", n: 0 });
    s.player.abilities = [];
    s.objects.push({ id: "kelp_pickup", type: "pickup", name: "Kelp Bundle", region: "marsh_road", at: "", gate, item: "kelp", flag: "", text: "", hidden: !!o.hidden });
    if (o.hidden) s.rules.push({ id: "show", on: "flag_set", ref: "never", n: 0, if: [], once: true, do: [{ do: "reveal", ref: "kelp_pickup", n: 0, at: "", text: "" }] });
    s.quests = [{ id: "main", title: "Broth", desc: "", main: true, auto: true, stages: [{ text: "Get the kelp", objective: { type: "collect", ref: "kelp", to: "", n: 1 }, then: [] }, { text: "Stay", objective: { type: "survive", ref: "", to: "", n: 999 }, then: [] }], rewards: [], next: "" }];
    o.mut?.(s);
  });
  const spawns: Spawn[] = [
    { uid: "o1", kind: "object", ref: "kelp_pickup", ...KELP, props: { item: "kelp", gate, ...(o.hidden ? { hidden: true } : {}) } },
    ...(o.spawns ?? [{ uid: "o2", kind: "object", ref: "chest", objectType: "chest", x: 34.5, y: 2.5, props: { item: "ring" } }]),
  ];
  const g = new Game({ spec, world: asciiWorld({ id: "marsh_road", region: "marsh_road", view: "top", map: o.map ?? ROOM, spawns }), seed: 1, autostart: true });
  run(g, 1);
  return g;
}

const has = (g: Game, item = "kelp") => g.d.state.player.inventory[item] ?? 0;
function standOn(g: Game, ticks = 40) {
  g.player.x = KELP.x;
  g.player.y = KELP.y;
  return run(g, ticks);
}
const said = (ev: ReturnType<typeof run>) => ev.flatMap((e) => (e.t === "hint" && e.about === "locked" ? [e.text] : []));

describe("a pickup with a gate (#323)", () => {
  it("stays where it lies without the ability, and says once what it needs", () => {
    const g = pier({ sim: SIM_PICKUP_GATE });
    expect(said(standOn(g))).toEqual(["You need the ability to swim to take the Sea Kelp. Find the Swim Ring."]);
    expect(has(g)).toBe(0);
    const kelp = g.state.entities.find((e) => e.kind === "pickup" && e.ref === "kelp")!;
    expect([kelp.x, kelp.y]).toEqual([KELP.x, KELP.y]);
  });

  it("is taken with the ability", () => {
    const g = pier({ sim: SIM_PICKUP_GATE });
    standOn(g);
    grantAbility(g, "swim");
    expect(said(standOn(g))).toEqual([]);
    expect(has(g)).toBe(1);
  });

  it("is taken without it in a game stored before version 4", () => {
    for (const sim of [undefined, 3]) {
      const g = pier({ sim });
      expect(said(standOn(g))).toEqual([]);
      expect(has(g)).toBe(1);
    }
  });

  it("keeps its gate when a reveal brings it out", () => {
    const g = pier({ sim: SIM_PICKUP_GATE, hidden: true });
    ACTION_IMPLS.reveal!(g, { do: "reveal", ref: "kelp_pickup", n: 0, at: "", text: "" });
    run(g, 2);
    standOn(g);
    expect(has(g)).toBe(0);
    grantAbility(g, "swim");
    standOn(g);
    expect(has(g)).toBe(1);
  });

  it("takes the key it asks for, as a chest does", () => {
    const g = pier({ sim: SIM_PICKUP_GATE, gate: { kind: "key", ref: "tide_key", n: 1 } });
    expect(said(standOn(g))).toEqual(["You need the Tide Key to take the Sea Kelp."]);
    giveItem(g, "tide_key", 1, KELP);
    standOn(g);
    expect([has(g), has(g, "tide_key")]).toEqual([1, 0]);
  });

  it("waits for the enemies nearby, and the guide sends the player to them", () => {
    const g = pier({ sim: SIM_PICKUP_GATE, gate: { kind: "clear", ref: "", n: 1 }, spawns: [{ uid: "e1", kind: "enemy", ref: "mill_rat", x: 22.5, y: 2.5 }] });
    expect(g.state.guide).toMatchObject({ reason: "You can take the Sea Kelp when the enemies nearby are defeated.", target: { x: expect.closeTo(22.5, 0) } });
    expect(g.state.guide?.instruction).toMatch(/^Defeat the enemies/);
    for (const e of g.state.entities) if (e.kind === "enemy") g.remove(e as never);
    standOn(g);
    expect(has(g)).toBe(1);
  });
});

describe("the guide and a pickup with a gate (#323)", () => {
  it("leads to what opens it first, then to the pickup", () => {
    const g = pier({ sim: SIM_PICKUP_GATE });
    expect(g.state.guide).toMatchObject({ reason: "You need the ability to swim to take the Sea Kelp.", target: { x: 34.5, y: 2.5 } });
    expect(g.state.guide?.instruction).toMatch(/^Open the chest .* to get the Swim Ring\.$/);
    grantAbility(g, "swim");
    run(g, 31);
    expect(g.state.guide).toMatchObject({ reason: "", target: KELP });
  });

  it("points at the pickup from the start below version 4", () => {
    expect(pier({ sim: 3 }).state.guide).toMatchObject({ reason: "", target: KELP });
  });

  it("prefers a copy the player can take now", () => {
    const g = pier({ sim: SIM_PICKUP_GATE, spawns: [{ uid: "p2", kind: "pickup", ref: "kelp", x: 30.5, y: 3.5 }] });
    expect(g.state.guide?.target).toMatchObject({ x: 30.5, y: 3.5 });
  });

  it("works back through the gate when the only free copy is walled in", () => {
    const map = ROOM.split("\n");
    for (const y of [1, 2, 3]) map[y + 1] = map[y + 1]!.slice(0, 26 + 2) + "###" + map[y + 1]!.slice(29 + 2);
    map[3] = map[3]!.slice(0, 27 + 2) + "." + map[3]!.slice(28 + 2);
    const g = pier({ sim: SIM_PICKUP_GATE, map: map.join("\n"), spawns: [{ uid: "p2", kind: "pickup", ref: "kelp", x: 27.5, y: 2.5 }, { uid: "o2", kind: "object", ref: "chest", objectType: "chest", x: 20.5, y: 2.5, props: { item: "ring" } }] });
    expect(g.state.guide).toMatchObject({ reason: "You need the ability to swim to take the Sea Kelp.", target: { x: 20.5, y: 2.5 } });
  });

  it("still names the pickup when nothing opens it", () => {
    const g = pier({ sim: SIM_PICKUP_GATE, spawns: [] });
    expect(g.state.guide).toMatchObject({ target: KELP });
    expect(g.state.guide?.instruction).toMatch(/^Pick up the Sea Kelp/);
  });

  it("words every kind of gate for a thing that is taken, not opened", () => {
    const line = (gate: Gate, mut?: (s: GameSpec) => void) => said(standOn(pier({ sim: SIM_PICKUP_GATE, gate, mut })))[0];
    expect(line({ kind: "items", ref: "tide_key", n: 2 })).toBe("You need 2 Tide Keys to take the Sea Kelp. You have 0.");
    expect(line({ kind: "quest", ref: "main", n: 1 })).toBe("You can take the Sea Kelp when you finish Broth.");
    expect(line({ kind: "boss", ref: "the_unread", n: 1 })).toMatch(/^You can take the Sea Kelp once .* is defeated\.$/);
    expect(line({ kind: "flag", ref: "nobody_sets", n: 1 })).toBe("You cannot take the Sea Kelp yet.");
    const at = (on: string, ref: string) => (s: GameSpec) => void s.rules.push({ id: "r", on: on as never, ref, n: 0, if: [], once: true, do: [{ do: "set_flag", ref: "tide", n: 1, at: "", text: "" }] });
    expect(line({ kind: "flag", ref: "tide", n: 1 }, at("quest_done", "main"))).toBe("You can take the Sea Kelp when you finish Broth.");
  });
});
