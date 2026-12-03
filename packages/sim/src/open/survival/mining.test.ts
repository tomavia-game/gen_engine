/** Mining from the swing: tools, tier floors, drops, counters, events and refusals. */
import { describe, expect, it } from "vitest";
import { BLOCK_KINDS, Tile, blockHits, type SimEvent } from "@gen/spec";
import { run } from "../../testing";
import { gathered, minedCount } from "./api";
import { Button } from "@gen/spec";
import type { Game } from "../../game";
import { arenaGame, mineOut, swing, valeSpec } from "./test-helpers";

const hits = (ev: SimEvent[]) => ev.filter((e) => e.t === "block" && e.state === "hit");

describe("mining", () => {
  it("chops a tree by hand with visible progress, then it falls and gives logs", () => {
    const { g, cx, cy } = arenaGame([["oak_tree", 1, 0]]);
    const all: SimEvent[] = [];
    let n = 0;
    for (; n < 20; n++) {
      const ev = swing(g, cx + 1, cy);
      all.push(...ev);
      if (ev.some((e) => e.t === "block" && e.state === "mined")) break;
    }
    const progress = hits(all).map((e) => (e as { progress: number }).progress);
    expect(progress.length).toBeGreaterThan(0);
    for (let i = 1; i < progress.length; i++) expect(progress[i]).toBeGreaterThan(progress[i - 1]!);
    expect(g.state.player.inventory.oak_log).toBe(2);
    expect(gathered(g, "oak_log")).toBe(2);
    expect(minedCount(g, "oak_tree")).toBe(1);
    expect(g.blockAt(cx + 1, cy)).toBe("");
    expect(g.solidAt(cx + 1.5, cy + 0.5)).toBe(false);
    // The drops start at the block, so the HUD can fly them to the player.
    const pick = all.find((e) => e.t === "pickup" && e.item === "oak_log") as { x: number; y: number };
    expect(pick.x).toBeCloseTo(cx + 1.5);
    expect(all.some((e) => e.t === "shake")).toBe(true);
    // Hand on a tree is the wrong tool: the hint names the axe once.
    expect(all.filter((e) => e.t === "hint" && /Axe would chop/.test(e.text))).toHaveLength(1);
    expect(n + 1).toBe(blockHits(2, 0, 0, false));
  });

  it("the best tool held is used automatically and mines faster", () => {
    const hand = arenaGame([["oak_tree", 1, 0]]);
    const axe = arenaGame([["oak_tree", 1, 0]], { wood_axe: 1 });
    const stone = arenaGame([["oak_tree", 1, 0]], { wood_axe: 1, stone_axe: 1 });
    const a = mineOut(hand.g, hand.cx + 1, hand.cy);
    const b = mineOut(axe.g, axe.cx + 1, axe.cy);
    const c = mineOut(stone.g, stone.cx + 1, stone.cy);
    expect(b).toBeLessThan(a);
    expect(c).toBeLessThanOrEqual(b);
    expect(b).toBe(blockHits(2, 0, 1, true));
  });

  it("a block above the tool tier refuses with the tool it needs, and nothing changes", () => {
    const { g, cx, cy } = arenaGame([["stone_rock", 1, 0], ["delve_seal", 0, 1]]);
    const ev = [...swing(g, cx + 1, cy), ...swing(g, cx + 1, cy)];
    const said = ev.filter((e) => e.t === "hint" && e.about === "tool").map((e) => (e as { text: string }).text);
    expect(said).toEqual(["You need a Wooden Pick to mine a Rock."]);
    expect(g.blockAt(cx + 1, cy)).toBe("stone_rock");
    expect(hits(ev).every((e) => (e as { progress: number }).progress === 0)).toBe(true);
    const seal = swing(g, cx, cy + 1).filter((e) => e.t === "hint" && e.about === "tool");
    expect((seal[0] as { text: string }).text).toBe("You need a Stone Pick to break the Ironroot Seal.");
  });

  it("every block kind of the fixture mines with the right tool and refuses or slows with the wrong one", () => {
    const tools: Record<number, Record<string, number>> = {
      0: {},
      1: { wood_pick: 1, wood_axe: 1 },
      2: { stone_pick: 1, stone_axe: 1 },
      3: { iron_pick: 1, stone_axe: 1 },
    };
    const vale = arenaGame([]).g.spec;
    const kinds = new Set<string>();
    for (const b of vale.blocks!) {
      kinds.add(b.kind);
      const right = tools[Math.max(b.tier, b.tool === "hand" ? 0 : 1)]!;
      const ok = arenaGame([[b.id, 1, 0]], right);
      expect(mineOut(ok.g, ok.cx + 1, ok.cy), `${b.id} with ${Object.keys(right)}`).toBeGreaterThan(0);
      expect(ok.g.blockAt(ok.cx + 1, ok.cy)).toBe("");
      if (b.tier > 0) {
        // One tier short: refused.
        const low = arenaGame([[b.id, 1, 0]], tools[b.tier - 1]!);
        expect(mineOut(low.g, low.cx + 1, low.cy, 6), b.id).toBe(-1);
      } else if (b.tool !== "hand") {
        // Tier 0 with the wrong tool: still mines, slower.
        const slow = arenaGame([[b.id, 1, 0]], b.tool === "axe" ? { wood_pick: 1 } : { wood_axe: 1 });
        expect(mineOut(slow.g, slow.cx + 1, slow.cy), b.id).toBeGreaterThan(mineOut(arenaGame([[b.id, 1, 0]], right).g, slow.cx + 1, slow.cy));
      }
    }
    // The fixture covers every block kind.
    // (crop is a docs/FLESHOUT.md kind the fixture does not have until its work package lands.)
    expect([...kinds].sort()).toEqual(Object.keys(BLOCK_KINDS).filter((k) => k !== "soil" && k !== "crop").sort());
  });

  it("swings do not take down what the player built; build mode does", () => {
    const { g, cx, cy } = arenaGame([], { plank_wall_item: 1 });
    g.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0, ui: { type: "build", item: "plank_wall_item" } });
    g.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 2, cursor: { x: cx + 1.5, y: cy + 0.5 } });
    expect(g.blockAt(cx + 1, cy)).toBe("plank_wall");
    g.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0, ui: { type: "build", item: "" } });
    for (let i = 0; i < 6; i++) swing(g, cx + 1, cy);
    expect(g.blockAt(cx + 1, cy)).toBe("plank_wall");
    g.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0, ui: { type: "build", item: "plank_wall_item" } });
    run(g, 120, { buttons: 4, cursor: { x: cx + 1.5, y: cy + 0.5 } });
    expect(g.blockAt(cx + 1, cy)).toBe("");
    expect(g.state.player.inventory.plank_wall_item).toBe(1);
    // Taking your own block back is not gathering.
    expect(gathered(g, "plank_wall_item")).toBe(0);
    expect(g.grid.at(cx + 1, cy)).toBe(Tile.Empty);
  });

  it("mining progress is forgotten when the player stops, and switching blocks starts over", () => {
    const { g, cx, cy } = arenaGame([["pine_tree", 1, 0], ["pine_tree", -1, 0]]);
    swing(g, cx + 1, cy);
    swing(g, cx + 1, cy);
    const before = g.d.ow!.survival as { hit: { n: number; cell: number } };
    expect(before.hit.n).toBe(2);
    swing(g, cx - 1, cy);
    expect((g.d.ow!.survival as { hit: { n: number } }).hit.n).toBe(1);
  });

  describe("with a weapon that does not swing", () => {
    // The fixture's sling as the Attack weapon: mining watches melee swings, so without bare hands a
    // player holding it could never gather.
    const slinger = (pointer?: (cx: number, cy: number) => { x: number; y: number }) => {
      const a = arenaGame([["oak_tree", 1, 0]], {}, valeSpec((s) => void (s.player.primary = "sling")));
      a.g.player.dir = 0;
      const press = (): SimEvent[] => {
        const cursor = pointer?.(a.cx, a.cy);
        return run(a.g, 1, { buttons: Button.Attack, ...(cursor ? { cursor } : {}) }).concat(run(a.g, 24, cursor ? { cursor } : {}));
      };
      return { ...a, press };
    };
    const projectiles = (g: Game) => g.state.entities.filter((e) => e.kind === "projectile").length;

    it("Attack next to a tree mines it with bare hands and fires nothing", () => {
      const { g, cx, cy, press } = slinger();
      expect(g.state.player.weapons.primary).toBe("sling");
      const all: SimEvent[] = [];
      for (let n = 0; n < 20 && g.blockAt(cx + 1, cy) !== ""; n++) {
        all.push(...press());
        expect(projectiles(g)).toBe(0);
      }
      expect(all.some((e) => e.t === "block" && e.state === "mined")).toBe(true);
      expect(g.state.player.inventory.oak_log).toBe(2);
      expect(all.filter((e) => e.t === "attack").every((e) => (e as { kind: string }).kind === "melee_swing")).toBe(true);
    });

    it("Attack with the pointer aimed far past the tree is still a shot", () => {
      const { g, cx, cy, press } = slinger((x, y) => ({ x: x + 12.5, y: y + 0.5 }));
      const ev = press().concat(press());
      // The shot can stop on the solid tree before a tick ends, so the attack event is the proof it was fired.
      expect(ev.some((e) => e.t === "attack" && (e as { kind: string }).kind === "ranged_shot")).toBe(true);
      expect(hits(ev)).toHaveLength(0);
      expect(g.blockAt(cx + 1, cy)).toBe("oak_tree");
    });
  });

  it("holding Attack keeps swinging at the weapon's own rate and fells a tree, as tapping does", () => {
    const tapped = arenaGame([["oak_tree", 1, 0]]);
    const taps = mineOut(tapped.g, tapped.cx + 1, tapped.cy);
    const { g, cx, cy } = arenaGame([["oak_tree", 1, 0]]);
    g.player.dir = 0;
    const ev: SimEvent[] = [];
    const swingTicks: number[] = [];
    for (let t = 0; t < 60 * 10 && g.blockAt(cx + 1, cy) !== ""; t++) {
      const step = run(g, 1, { buttons: Button.Attack });
      if (step.some((e) => e.t === "attack")) swingTicks.push(t);
      ev.push(...step);
    }
    expect(g.blockAt(cx + 1, cy)).toBe("");
    expect(swingTicks.length).toBe(taps);
    // Every swing landed: a hit each, the last one fells it.
    expect(hits(ev).length).toBe(taps - 1);
    expect(ev.filter((e) => e.t === "block" && e.state === "mined")).toHaveLength(1);
    // Paced by the weapon's cooldown, never one swing per tick.
    for (let i = 1; i < swingTicks.length; i++) expect(swingTicks[i]! - swingTicks[i - 1]!).toBeGreaterThan(5);
  });
});
