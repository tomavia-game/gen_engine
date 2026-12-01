/** Crafting, stations, build mode, placement rules, placed objects, storage, saves. */
import { describe, expect, it } from "vitest";
import { Button, OPEN_FAIR, type InputFrame, type SimEvent } from "@gen/spec";
import { Game } from "../../game";
import { GATE_IMPLS } from "../../logic/gates";
import { COND_IMPLS, runActions } from "../../logic";
import { run, stateHash } from "../../testing";
import { hostileSpawnOk } from "../core";
import { place, rule } from "../core/test-helpers";
import { crafted, nearestSource, placeBlock, placeCheck, placedSince, placeSeq, recipeStatus } from "./api";
import { arenaGame, valeGame, valeSpec } from "./test-helpers";

const step = (g: Game, f: Partial<InputFrame> = {}): SimEvent[] => {
  g.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0, ...f });
  return g.drainEvents();
};

describe("crafting", () => {
  it("crafts anywhere when inputs are held, says what is missing otherwise", () => {
    const { g } = arenaGame([], { oak_log: 1 });
    expect(g.state.open!.recipes.find((r) => r.id === "r_planks")).toMatchObject({ can: true, station: "", near: true });
    expect(g.state.open!.recipes.find((r) => r.id === "r_workbench")!.can).toBe(false);
    expect(recipeStatus(g, "r_workbench")!.why).toBe("You need 4 more Planks.");
    const ev = step(g, { ui: { type: "craft", recipe: "r_planks", n: 1 } });
    expect(g.state.player.inventory.plank).toBe(4);
    expect(g.state.player.inventory.oak_log).toBeUndefined();
    expect(ev).toContainEqual({ t: "craft", recipe: "r_planks", item: "plank", n: 4 });
    expect(crafted(g, "plank")).toBe(4);
    const no = step(g, { ui: { type: "craft", recipe: "r_planks", n: 1 } });
    expect(no.find((e) => e.t === "hint")).toMatchObject({ about: "craft", text: "You need 1 more Oak Log." });
  });

  it("a station recipe needs its station nearby, and the reason says how to get there", () => {
    const { g, cx, cy } = arenaGame([], { plank: 20, fiber: 2, workbench_item: 1 });
    expect(recipeStatus(g, "r_wood_pick")!.why).toBe("Place your Workbench and stand by it to make this.");
    expect(placeBlock(g, "workbench_item", cx + 1, cy).ok).toBe(true);
    expect(recipeStatus(g, "r_wood_pick")).toMatchObject({ can: true, near: true, why: "" });
    expect(g.state.open!.recipes.length).toBe(g.spec.recipes!.filter((r) => r.known).length);
    place(g, cx + 6.5, cy + 0.5);
    run(g, 1);
    expect(recipeStatus(g, "r_wood_pick")!.why).toBe("Stand by the Workbench to make this.");
    expect(g.state.open!.recipes.find((r) => r.id === "r_wood_pick")).toMatchObject({ can: true, near: false });
    place(g, cx + 2.5, cy + 0.5);
    const ev = step(g, { ui: { type: "craft", recipe: "r_wood_pick", n: 5 } });
    // Five asked, fibre for two.
    expect(g.state.player.inventory.wood_pick).toBe(2);
    expect(ev.find((e) => e.t === "craft")).toMatchObject({ n: 2 });
  });

  it("Interact at a station opens crafting; unknown recipes are learned by unlock_recipe and knows_recipe sees it", () => {
    const { g, cx, cy } = arenaGame([["anvil", 1, 0]]);
    g.player.dir = 0;
    run(g, 1, { buttons: Button.Interact });
    expect(g.state.mode).toBe("menu");
    expect(g.state.open!.menu).toBe("craft");
    expect(g.state.open!.recipes.some((r) => r.id === "r_iron_sword")).toBe(false);
    const cond = { test: "knows_recipe", ref: "r_iron_sword", op: "is", n: 0 } as never;
    expect(COND_IMPLS.knows_recipe!(g, cond)).toBe(false);
    runActions(g, [{ do: "unlock_recipe", ref: "r_iron_sword", n: 0, at: "", text: "" }]);
    expect(COND_IMPLS.knows_recipe!(g, cond)).toBe(true);
    run(g, 1, { ui: { type: "close" } });
    expect(g.state.open!.recipes.some((r) => r.id === "r_iron_sword")).toBe(true);
    void cx;
    void cy;
  });

  it("the crafted trigger fires with the item", () => {
    const spec = valeSpec((s) => {
      s.rules = [rule({ id: "c", on: "crafted", ref: "plank", do: [{ do: "set_flag", ref: "made", n: 0, at: "", text: "" }] })];
    });
    const { g } = arenaGame([], { oak_log: 1 }, spec);
    step(g, { ui: { type: "craft", recipe: "r_planks", n: 1 } });
    expect(g.state.flags.made).toBe(true);
  });
});

describe("building", () => {
  it("build mode shows a ghost that is green or red with the reason", () => {
    const { g, cx, cy } = arenaGame([["stone_rock", 1, 1]], { plank_wall_item: 3 });
    step(g, { ui: { type: "build", item: "plank_wall_item" } });
    const at = (x: number, y: number) => {
      step(g, { cursor: { x: x + 0.5, y: y + 0.5 } });
      return g.state.open!.build!;
    };
    expect(at(cx + 1, cy)).toMatchObject({ item: "plank_wall_item", block: "plank_wall", x: cx + 1, y: cy, ok: true, why: "" });
    expect(at(cx + 6, cy)).toMatchObject({ ok: false, why: "Too far." });
    expect(at(cx + 1, cy + 1)).toMatchObject({ ok: false, why: "Something is in the way." });
    expect(at(cx, cy)).toMatchObject({ ok: false, why: "You are standing there." });
    // Without a pointer the target is the cell in front of the player.
    g.player.dir = Math.PI / 2;
    step(g);
    expect(g.state.open!.build).toMatchObject({ x: cx, y: cy + 1 });
    step(g, { ui: { type: "build", item: "" } });
    expect(g.state.open!.build).toBeNull();
  });

  it("Attack places (and does not swing), holding it drags along new cells, Next cycles the block", () => {
    const { g, cx, cy } = arenaGame([], { plank_wall_item: 3, torch_item: 2 });
    step(g, { ui: { type: "build", item: "plank_wall_item" } });
    const ev = step(g, { buttons: Button.Attack, cursor: { x: cx + 1.5, y: cy - 0.5 } });
    expect(ev.some((e) => e.t === "attack")).toBe(false);
    expect(ev).toContainEqual({ t: "block", state: "placed", block: "plank_wall", x: cx + 1, y: cy - 1, progress: 1 });
    run(g, 6, { buttons: Button.Attack, cursor: { x: cx + 1.5, y: cy - 0.5 } });
    expect(g.state.player.inventory.plank_wall_item).toBe(2);
    run(g, 12, { buttons: Button.Attack, cursor: { x: cx + 1.5, y: cy + 0.5 } });
    run(g, 12, { buttons: Button.Attack, cursor: { x: cx + 1.5, y: cy + 1.5 } });
    expect(g.state.player.inventory.plank_wall_item).toBeUndefined();
    expect(g.state.open!.build!.why).toBe("You have no Plank Walls left.");
    step(g, { buttons: Button.Next });
    expect(g.state.open!.build!.item).toBe("torch_item");
    expect(g.solidAt(cx + 1.5, cy + 0.5)).toBe(true);
    expect(g.state.open!.edits.cells.length).toBe(9);
  });

  it("cannot wall oneself in, cannot block roads or doors, cannot build indoors", () => {
    const { g, cx, cy } = arenaGame([], { plank_wall_item: 10 });
    expect(placeBlock(g, "plank_wall_item", cx + 1, cy).ok).toBe(true);
    expect(placeBlock(g, "plank_wall_item", cx - 1, cy).ok).toBe(true);
    expect(placeBlock(g, "plank_wall_item", cx, cy + 1).ok).toBe(true);
    expect(placeCheck(g, "plank_wall_item", cx, cy - 1)).toMatchObject({ ok: false, why: "You would be stuck." });
    // Diagonals are fine: the way out is still open.
    expect(placeBlock(g, "plank_wall_item", cx + 1, cy - 1).ok).toBe(true);
    const home = g.area.anchors[g.spec.open!.home]!;
    place(g, home.x, home.y);
    run(g, 1);
    expect(placeCheck(g, "plank_wall_item", Math.floor(home.x) + 1, Math.floor(home.y))).toMatchObject({ ok: false, why: "Keep roads and doors clear." });
  });

  it("build objectives can count placements near home since a stage began", () => {
    const { g, cx, cy } = arenaGame([], { plank_wall_item: 5, torch_item: 2 });
    const home = { x: cx, y: cy, r: 8 };
    placeBlock(g, "plank_wall_item", cx + 1, cy);
    const since = placeSeq(g);
    placeBlock(g, "plank_wall_item", cx + 2, cy);
    placeBlock(g, "torch_item", cx - 1, cy);
    expect(placedSince(g, since, "plank_wall", home)).toBe(1);
    expect(placedSince(g, since, "", home)).toBe(2);
    expect(placedSince(g, 0, "plank_wall", home)).toBe(2);
    expect(placedSince(g, since, "plank_wall", { x: cx + 50, y: cy })).toBe(0);
  });

  it("a placed bed is a bed object that keeps spawns away; a torch keeps them away at night", () => {
    const { g, cx, cy } = arenaGame([], { bed_item: 1, torch_item: 1 });
    expect(placeBlock(g, "bed_item", cx + 1, cy).ok).toBe(true);
    const bed = g.state.entities.find((e) => e.kind === "object" && e.ref === "bed");
    expect(bed).toBeTruthy();
    expect(g.solidAt(cx + 1.5, cy + 0.5)).toBe(false);
    // Far from the player so only the vetoes matter.
    place(g, cx + 60.5, cy + 0.5);
    run(g, 1);
    expect(hostileSpawnOk(g, cx + 1.5, cy + OPEN_FAIR.safeRadius - 1)).toBe(false);
    expect(placeBlock(g, "torch_item", cx + 61, cy + 2).ok).toBe(true);
    g.inject({ hour: 23 });
    place(g, cx + 0.5, cy + 30.5);
    run(g, 1);
    expect(hostileSpawnOk(g, cx + 63.5, cy + 4.5)).toBe(false);
    expect(hostileSpawnOk(g, cx + 75.5, cy + 4.5)).toBe(true);
    // Mining the bed removes the object and gives the bed back.
    place(g, cx + 0.5, cy + 0.5);
    run(g, 20);
    step(g, { ui: { type: "build", item: "torch_item" } });
    run(g, 40, { buttons: Button.Secondary, cursor: { x: cx + 1.5, y: cy + 0.5 } });
    expect(g.state.entities.some((e) => e.kind === "object" && e.ref === "bed" && !(e as { gone?: boolean }).gone)).toBe(false);
    expect(g.state.player.inventory.bed_item).toBe(1);
  });

  it("a storage box keeps items and gives them back when taken down", () => {
    const spec = valeSpec((s) => {
      s.items.push({ id: "box_item", name: "Box", kind: "block", look: { tags: "box" }, desc: "", ref: "box", n: 0 });
      s.blocks!.push({ id: "box", name: "Box", kind: "built", look: { tags: "box" }, tool: "hand", tier: 0, hardness: 1, drops: [], item: "box_item", regions: [], abundance: 0, solid: true, light: false, object: "storage" });
    });
    const { g, cx, cy } = arenaGame([], { box_item: 1, stone: 5 }, spec);
    expect(placeBlock(g, "box_item", cx + 1, cy).ok).toBe(true);
    g.player.dir = 0;
    run(g, 1, { buttons: Button.Interact });
    expect(g.state.mode).toBe("menu");
    expect(g.state.open!.storage).toEqual({});
    step(g, { ui: { type: "storage", item: "stone", n: 3 } });
    expect(g.state.open!.storage).toEqual({ stone: 3 });
    expect(g.state.player.inventory.stone).toBe(2);
    step(g, { ui: { type: "storage", item: "stone", n: -1 } });
    expect(g.state.player.inventory.stone).toBe(3);
    step(g, { ui: { type: "close" } });
    run(g, 2);
    expect(g.state.open!.storage).toBeNull();
    step(g, { ui: { type: "build", item: "box_item" } });
    run(g, 30, { buttons: Button.Secondary, cursor: { x: cx + 1.5, y: cy + 0.5 } });
    expect(g.state.player.inventory.stone).toBe(5);
    expect(g.state.player.inventory.box_item).toBe(1);
  });
});

describe("tools, sources and saves", () => {
  it("the tool gate opens with a tool of the kind and tier", () => {
    const { g } = arenaGame([]);
    const gate = { kind: "tool", ref: "pick", n: 2 };
    expect(GATE_IMPLS.tool!.open(g, gate)).toBe(false);
    g.state.player.inventory.wood_pick = 1;
    expect(GATE_IMPLS.tool!.open(g, gate)).toBe(false);
    g.state.player.inventory.stone_pick = 1;
    expect(GATE_IMPLS.tool!.open(g, gate)).toBe(true);
  });

  it("finds the nearest source of an item and says when it cannot be mined yet", () => {
    const g = valeGame();
    const log = nearestSource(g, "oak_log");
    expect(log).toMatchObject({ block: "oak_tree", minable: true });
    const iron = nearestSource(g, "iron_ore");
    expect(iron).toMatchObject({ block: "iron_rock", minable: false, why: "You need a Stone Pick to mine an Iron Seam." });
    expect(nearestSource(g, "iron_ore", 1e6, true)).toBeNull();
    expect(g.blockAt(log!.x, log!.y)).toBe("oak_tree");
  });

  it("edits, counters and placed objects survive save and load, and play continues identically", () => {
    const { g, cx, cy } = arenaGame([["oak_tree", 1, 0]], { plank_wall_item: 2, bed_item: 1 });
    placeBlock(g, "plank_wall_item", cx - 1, cy);
    placeBlock(g, "bed_item", cx, cy + 1);
    for (let i = 0; i < 3; i++) run(g, 1, { buttons: Button.Attack }), run(g, 20);
    const saved = g.save();
    const g2 = new Game({ spec: g.spec, world: g.world, seed: 1, autostart: true });
    g2.load(saved);
    expect(g2.blockAt(cx - 1, cy)).toBe("plank_wall");
    expect(g2.solidAt(cx - 0.5, cy + 0.5)).toBe(true);
    expect(g2.state.entities.filter((e) => e.ref === "bed")).toHaveLength(1);
    expect(g2.state.open!.edits).toEqual(g.state.open!.edits);
    const frames: Partial<InputFrame>[] = [];
    for (let i = 0; i < 200; i++) frames.push({ buttons: i % 10 === 0 ? Button.Attack : 0, moveX: i < 100 ? 0 : 0.5 });
    for (const f of frames) run(g, 1, f), run(g2, 1, f);
    expect(stateHash(g2)).toBe(stateHash(g));
    expect(g2.save()).toBe(g.save());
  });

  it("games without blocks are untouched", () => {
    const g = valeGame(valeSpec((s) => ((s.blocks = []), (s.recipes = []))));
    run(g, 5);
    expect(g.d.ow?.survival).toBeUndefined();
    expect(g.state.open!.recipes).toEqual([]);
  });
});
