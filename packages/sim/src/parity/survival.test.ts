/**
 * Parity: the survival loop (gather, craft, build, hunger, day and night), against the reference
 * behaviours of shipped games (docs/feedback/research/mechanics-reference.md, section 8), driven on
 * the survival reference game with held buttons, and over the whole tuning tables.
 */
import { describe, expect, it } from "vitest";
import { BLOCKS, Button, CLOCK, NEEDS, OPEN_FAIR, type SimEvent } from "@gen/spec";
import type { Game } from "../game";
import { run } from "../testing";
import { hostileSpawnOk } from "../open/core";
import { place } from "../open/core/test-helpers";
import { secondsToNight } from "../open/core/night";
import { dayLength } from "../open/core/clock";
import { placeBlock } from "../open/survival/api";
import { arenaGame } from "../open/survival/test-helpers";
import { LadderScript } from "../open/survival/ladder-script";
import { valeSpec, valeWorld } from "../open/survival/test-helpers";
import { Game as SimGame } from "../game";
import { toolFor } from "../open/survival/tools";
import { wildArena } from "../open/wild/test-helpers";

/** Reference thresholds (research note 8.1 and 8.2; [M] measured, [C] convention). */
export const SURVIVAL_REF = {
  /** 8.2 #1 [M S45]: each tool tier cuts break time by about 1.5-2x (wood, stone, iron); the right tool is 3-6x the hand. */
  tierStep: 1.5,
  rightToolOverHand: [3, 6] as const,
  /** 8.2 #3 [M S45]: an ordinary block breaks within 1.5 s with the right tool; nothing on the story path over ~3 s. */
  ordinarySeconds: 1.5,
  storySeconds: 3,
  /** 8.2 #4 [C]: the first tool within ~1-2 minutes. */
  firstToolSeconds: 120,
  /** 8.2 #5 [M S46, C S48]: hunger runs from full to empty in 8-20 minutes. */
  hungerMinutes: [8, 20] as const,
  /** 8.2 #6 [M S46]: starving costs about 5% of max health every 4 s, and does not kill at once. */
  starvePctPerSecond: 5 / 4,
  /** 8.2 #7 [M S47, S48]: night is 30-40% of the cycle; dusk gives a 60-90 s warning. */
  nightShare: [0.3, 0.4] as const,
  duskWarning: [60, 90] as const,
};

/** Seconds of held Attack, facing a block one tile east, until it is mined (or -1). */
function holdUntilMined(g: Game, cx: number, cy: number, max = 600): number {
  const p = g.player;
  p.dir = Math.atan2(cy + 0.5 - p.y, cx + 1 + 0.5 - p.x);
  for (let i = 1; i <= max; i++) {
    const ev: SimEvent[] = run(g, 1, { buttons: Button.Attack });
    if (ev.some((e) => e.t === "block" && e.state === "mined")) return i / 60;
  }
  return -1;
}

describe("breaking blocks", () => {
  it("each tool tier is at least 1.5x faster than the one below, and the right tool 3-6x the bare hand", () => {
    for (let t = 1; t < BLOCKS.power.length - 1; t++) expect(BLOCKS.power[t + 1]! / BLOCKS.power[t]!, `tier ${t} to ${t + 1}`).toBeGreaterThanOrEqual(SURVIVAL_REF.tierStep - 1e-9);
    const over = BLOCKS.power[1]! / (BLOCKS.power[0]! * BLOCKS.wrongTool);
    expect(over).toBeGreaterThanOrEqual(SURVIVAL_REF.rightToolOverHand[0]);
    expect(over).toBeLessThanOrEqual(SURVIVAL_REF.rightToolOverHand[1]);
    // Driven: a tree by hand, with a wooden axe, with a stone axe.
    const hand = arenaGame([["oak_tree", 1, 0]]);
    const wood = arenaGame([["oak_tree", 1, 0]], { wood_axe: 1 });
    const a = holdUntilMined(hand.g, hand.cx, hand.cy);
    const b = holdUntilMined(wood.g, wood.cx, wood.cy);
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(0);
    expect(a / b).toBeGreaterThanOrEqual(2);
  });

  it("a block above the tool's tier never breaks and drops nothing, however long the player swings", () => {
    const { g, cx, cy } = arenaGame([["stone_rock", 1, 0]]);
    expect(holdUntilMined(g, cx, cy, 60 * 10)).toBe(-1);
    expect(g.blockAt(cx + 1, cy)).toBe("stone_rock");
    expect(g.state.player.inventory.stone ?? 0).toBe(0);
  });

  it("every natural block of the survival game breaks within 1.5 s with the lowest tool that mines it (seals within 3 s), Attack held", () => {
    const spec = valeSpec();
    for (const b of spec.blocks!) {
      if (!["tree", "plant", "rock", "ore", "seal"].includes(b.kind)) continue;
      const tool = b.tool && b.tool !== "hand" ? toolFor({ spec } as Game, b) : undefined;
      const items: Record<string, number> = tool ? { [tool.id]: 1 } : {};
      const { g, cx, cy } = arenaGame([[b.id, 1, 0]], items);
      const s = holdUntilMined(g, cx, cy);
      expect(s, b.id).toBeGreaterThan(0);
      expect(s, b.id).toBeLessThanOrEqual(b.kind === "seal" ? SURVIVAL_REF.storySeconds : SURVIVAL_REF.ordinarySeconds);
    }
  });
});

describe("the first minutes", () => {
  it("a new player can make the first tool within two minutes (scripted input on the survival game)", () => {
    const spec = valeSpec();
    const g = new SimGame({ spec, world: valeWorld(spec, 1), seed: 1, autostart: true });
    g.inject({ godMode: true });
    const s = new LadderScript(g);
    s.gather("oak_log", 3);
    s.gather("fiber", 1);
    s.craft("r_planks", 3);
    s.craft("r_workbench");
    s.home();
    s.place("workbench_item");
    s.craft("r_wood_pick");
    expect(g.state.player.inventory.wood_pick).toBe(1);
    expect(g.d.playTime).toBeLessThanOrEqual(SURVIVAL_REF.firstToolSeconds);
  });

  // 8.2 #4 [C]: the first shelter before the first night, about 8-10 minutes in. When the first night
  // falls is the game's own choice (spec.open.clock.dayLength and startHour, model-written tiers): the
  // survival reference game starts at 7 with 10-minute days, so its first night comes after 5.4 minutes,
  // and dayLength tier 1 (6-minute days) from 7 gives 3.25. Reported to the stream lead, not tuned here.
  it.todo("the first night falls no sooner than ~8 minutes in, so a shelter can be built first (a model-chosen clock)");
});

describe("hunger", () => {
  it("runs from full to empty in 8 to 20 minutes at every tier", () => {
    for (const s of NEEDS.hungerSeconds) {
      expect(s / 60).toBeGreaterThanOrEqual(SURVIVAL_REF.hungerMinutes[0]);
      expect(s / 60).toBeLessThanOrEqual(SURVIVAL_REF.hungerMinutes[1]);
    }
    const { g } = wildArena();
    const before = g.state.open!.needs!.hunger!;
    run(g, 60 * 30);
    const perSecond = (before - g.state.open!.needs!.hunger!) / 30;
    expect(1 / perSecond / 60).toBeGreaterThanOrEqual(SURVIVAL_REF.hungerMinutes[0]);
  });

  // 8.2 #5 [M S46]: sprinting and fighting drain hunger 2-4x faster than standing. The engine drains at
  // one rate; a faster drain while fighting would make the game harder, which this round may not do.
  it.todo("hard actions (sprinting, fighting) drain hunger faster than standing (one rate today)");

  it("starving costs health slowly, at most 5% of max every 4 s, and never kills", () => {
    expect(NEEDS.starvePct).toBeLessThanOrEqual(SURVIVAL_REF.starvePctPerSecond);
    const { g } = wildArena();
    g.inject({ needs: { hunger: 0 } });
    run(g, 2);
    const p = g.player;
    const hp0 = p.hp;
    run(g, 60 * 4);
    expect((hp0 - p.hp) / p.maxHp * 100).toBeLessThanOrEqual(5 + 1e-6);
    run(g, 60 * 300);
    expect(p.alive).toBe(true);
    expect(p.hp).toBeGreaterThan(0);
  });
});

describe("day and night", () => {
  it("night is 30-40% of the day", () => {
    const share = (24 - CLOCK.night + CLOCK.dawn) / 24;
    expect(share).toBeGreaterThanOrEqual(SURVIVAL_REF.nightShare[0]);
    expect(share).toBeLessThanOrEqual(SURVIVAL_REF.nightShare[1]);
  });

  it("dusk is announced 60-90 s before a dangerous night, even at home", () => {
    expect(CLOCK.duskWarning).toBeGreaterThanOrEqual(SURVIVAL_REF.duskWarning[0]);
    expect(CLOCK.warnMax).toBeLessThanOrEqual(SURVIVAL_REF.duskWarning[1]);
    const { g, cx, cy } = arenaGame([]);
    g.inject({ godMode: true });
    // Beside home, where the walk back adds nothing to the least warning.
    const home = g.area.anchors[g.spec.open!.home]!;
    place(g, home.x + 1, home.y + 1);
    g.inject({ hour: CLOCK.night - ((CLOCK.warnMax + 20) * 24) / dayLength(g) });
    g.drainEvents();
    let left = -1;
    for (let i = 0; i < 60 * (CLOCK.warnMax + 30) && left < 0; i++) {
      for (const e of run(g, 1)) if (e.t === "hint" && e.about === "night") left = secondsToNight(g, 24 / dayLength(g));
    }
    expect(left).toBeGreaterThanOrEqual(SURVIVAL_REF.duskWarning[0] - 0.5);
    expect(left).toBeLessThanOrEqual(SURVIVAL_REF.duskWarning[1] + 0.5);
    expect(cx + cy).toBeGreaterThan(0);
  });

  it("hostiles never appear in the light of a torch at night, nor near home", () => {
    const { g, cx, cy } = arenaGame([], { torch_item: 1 });
    // Put a torch down out east, then walk far from it, so only the light and the safe places matter.
    place(g, cx + 60.5, cy + 0.5);
    run(g, 1);
    expect(placeBlock(g, "torch_item", cx + 61, cy + 2).ok).toBe(true);
    g.inject({ hour: 23 });
    place(g, cx + 0.5, cy + 30.5);
    run(g, 1);
    expect(hostileSpawnOk(g, cx + 61.5 + BLOCKS.lightRadius - 1, cy + 2.5)).toBe(false);
    expect(hostileSpawnOk(g, cx + 75.5, cy + 4.5)).toBe(true);
    const home = g.area.anchors[g.spec.open!.home]!;
    expect(hostileSpawnOk(g, home.x + OPEN_FAIR.safeRadius - 1, home.y)).toBe(false);
  });
});
