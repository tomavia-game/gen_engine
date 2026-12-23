import { describe, expect, it } from "vitest";
import { Button, NO_INPUT, SIM_GUIDE_REACH, Tile, WEAPON_KINDS, type GameSpec, type Spawn } from "@gen/spec";
import { playerBreaks } from "../combat/weapons";
import { Game } from "../game";
import { grantAbility } from "../logic/items";
import { asciiWorld, run } from "../testing";
import { bareSpec } from "../test-utils";

const WALLS = `
  ########################
  #......................#
  #...........%%%%%......#
  #...........%%%%%......#
  #..P........%%.%%......#
  #...........%%%%%......#
  #...........%%%%%......#
  #......................#
  ########################`;

const at = (uid: string, kind: Spawn["kind"], ref: string, x: number, y: number, extra: Partial<Spawn> = {}): Spawn => ({ uid, kind, ref, x: x + 0.5, y: y + 0.5, ...extra });
const SEALED = at("sealed", "pickup", "page", 14, 4);
const CHEST = at("chest", "object", "chest", 21, 1, { objectType: "chest", props: { item: "page" } });

function hunt(o: { spawns: Spawn[]; sim?: number; weapon?: string; map?: string; n?: number; mut?: (s: GameSpec) => void }): Game {
  const spec = bareSpec("top", (s) => {
    s.meta.sim = o.sim ?? SIM_GUIDE_REACH;
    s.items.push({ id: "page", name: "Lost Page", kind: "quest", look: { tags: "page" }, desc: "", ref: "", n: 0 });
    const w = s.weapons[0]!;
    s.weapons = [{ ...w, id: "hand", kind: (o.weapon ?? "none") as typeof w.kind }];
    s.player.primary = "hand";
    s.player.secondary = s.player.special = "";
    s.player.abilities = [];
    s.quests = [{ id: "main", title: "Pages", desc: "", main: true, auto: true, stages: [{ text: "Get it", objective: { type: "collect", ref: "page", to: "", n: o.n ?? 1 }, then: [] }], rewards: [], next: "" }];
    o.mut?.(s);
  });
  const g = new Game({ spec, world: asciiWorld({ id: "marsh_road", region: "marsh_road", view: "top", map: o.map ?? WALLS, spawns: o.spawns }), seed: 1, autostart: true });
  run(g, 1);
  return g;
}

const target = (g: Game) => [g.state.guide?.target?.x, g.state.guide?.target?.y];

describe("the guide marks only what the player can reach (#299)", () => {
  it("skips a copy sealed in blocks nothing breaks, and names the chest", () => {
    const g = hunt({ spawns: [SEALED, CHEST] });
    expect(g.state.guide?.instruction).toMatch(/^Open the chest .* to get the Lost Page\.$/);
    expect(target(g)).toEqual([21.5, 1.5]);
    expect(g.state.quests[0]!.target).toMatchObject({ x: 21.5, y: 1.5 });
  });

  it("keeps the nearest copy below version 4", () => {
    expect(target(hunt({ spawns: [SEALED, CHEST], sim: 3 }))).toEqual([14.5, 4.5]);
  });

  it("still marks the sealed copy for a hero who can break the blocks", () => {
    expect(target(hunt({ spawns: [SEALED, CHEST], weapon: "melee_swing" }))).toEqual([14.5, 4.5]);
  });

  it("marks it again once the blocks are gone", () => {
    const g = hunt({ spawns: [SEALED, CHEST] });
    const tiles = (g.d.areas.marsh_road ??= { gone: [], objs: {}, tiles: {} } as unknown as Game["d"]["areas"][string]).tiles;
    for (const x of [12, 13]) (g.grid.set(x, 4, Tile.Empty), (tiles[4 * g.area.w + x] = Tile.Empty));
    run(g, 31);
    expect(target(g)).toEqual([14.5, 4.5]);
  });

  it("says what it says for an item without a source when every copy is sealed", () => {
    const none = hunt({ spawns: [] }).state.guide;
    expect(hunt({ spawns: [SEALED] }).state.guide).toEqual(none);
  });

  it("counts only the copies in reach", () => {
    const g = hunt({ spawns: [SEALED, at("a", "pickup", "page", 21, 7), at("b", "pickup", "page", 19, 7)], n: 3 });
    expect(target(g)).toEqual([19.5, 7.5]);
    expect(g.state.guide?.instruction).toContain("2 are");
  });

  it("a magnet that pulls the copy through the blocks makes it reachable", () => {
    const g = hunt({ spawns: [SEALED, CHEST] });
    grantAbility(g, "magnet");
    run(g, 31);
    expect(target(g)).toEqual([14.5, 4.5]);
  });

  it("prefers a dry copy to one across water, and still marks the one across water when it is all there is", () => {
    const map = `
      ##############
      #...~~.......#
      #.P.~~.......#
      #...~~.......#
      ##############`;
    const over = at("over", "pickup", "page", 7, 2);
    const near = at("near", "object", "chest", 1, 3, { objectType: "chest", props: { item: "page" } });
    expect(target(hunt({ spawns: [over, near], map }))).toEqual([1.5, 3.5]);
    expect(target(hunt({ spawns: [over], map }))).toEqual([7.5, 2.5]);
  });

  it("goes for a chest behind a locked door by way of its key, as before", () => {
    const map = `
      ##############
      #......#.....#
      #.P..........#
      #......#.....#
      ##############`;
    const g = hunt({
      map,
      mut: (s) => s.items.push({ id: "brass", name: "Brass Key", kind: "key", look: { tags: "key" }, desc: "", ref: "", n: 0 }),
      spawns: [
        at("in", "pickup", "page", 10, 2), at("key", "pickup", "brass", 4, 1),
        at("door", "object", "door", 7, 2, { objectType: "door", props: { gate: { kind: "key", ref: "brass", n: 1 } } }),
      ],
    });
    expect(g.state.guide?.instruction).toMatch(/^Pick up the Brass Key/);
  });
});

describe("what breaks blocks", () => {
  const kinds = Object.keys(WEAPON_KINDS);
  const play = (kind: string, spawns: Spawn[]) => {
    const map = `
      #########
      #.......#
      #..P%...#
      #.......#
      #########`;
    const g = hunt({ spawns, map: spawns.length ? map.replace("%", ".") : map, weapon: kind });
    for (let i = 0; i < 240; i++) g.step({ ...NO_INPUT, aimX: 1, aimY: 0, moveX: i < 20 ? 1 : 0, buttons: i % 40 < 30 ? Button.Attack : 0 });
    return g;
  };
  it.each(kinds)("%s leaves or breaks a tile and a crate as playerBreaks says", (kind) => {
    const g = play(kind, []);
    expect(g.grid.at(4, 2) !== Tile.Breakable).toBe(playerBreaks(g, "tiles"));
    const h = play(kind, [at("crate", "object", "breakable", 4, 2, { objectType: "breakable" })]);
    expect(!h.state.entities.some((e) => e.variant === "breakable" && e.hp > 0)).toBe(playerBreaks(h, "crates"));
  });
});
