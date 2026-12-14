/**
 * Fairness floor FAIR.sideBodyClear: in side view the body of a boss on the ground harms only near the
 * ground, so a plain jump from the floor clears its charge, however large the boss is drawn and whatever
 * the player can do. Found on a published game (Bit Bounce): a boss drawn at twice the size charged with
 * 4.7 tiles of harm against a 3.6-tile jump; nobody without a dash or a double jump could avoid it.
 */
import { describe, expect, it } from "vitest";
import { Button, FAIR, NO_INPUT, type InputFrame } from "@gen/spec";
import type { Entity } from "../entity";
import { atk, bossFight } from "./dodge-kit";
import { harmBand } from "./helpers";

/** A player who can only walk and jump (no dash, no double jump), against a boss drawn at twice the size that only charges. */
function fight() {
  return bossFight("side", [{ untilHpPct: 0, attacks: [atk("charge", { speed: 3 })], bark: "" }], {
    mut: (s) => {
      s.player.abilities = [];
      s.player.jump = 3;
      s.bosses[0]!.look.scale = 2;
    },
  });
}

/** Play `ticks` with a rule for the input; count hits and charges. */
function play(rule: (g: ReturnType<typeof fight>["g"], boss: Entity) => InputFrame, ticks = 1500) {
  const { g, boss } = fight();
  let hurts = 0;
  let dashes = 0;
  let wasDash = false;
  for (let i = 0; i < ticks; i++) {
    g.step(rule(g, boss));
    for (const e of g.drainEvents()) if (e.t === "player_hurt") hurts++;
    const dash = boss.boss!.pat.st === "dash";
    if (dash && !wasDash) dashes++;
    wasDash = dash;
  }
  return { hurts, dashes, g, boss };
}

describe("a body charge in side view can be jumped from the floor", () => {
  it("the boss is taller than the player can jump, and its harm is not", () => {
    const { g, boss } = fight();
    expect(boss.h * 0.9).toBeGreaterThan(g.env.jumpHeight);
    expect(harmBand(g, boss)).toBeCloseTo(FAIR.sideBodyClear * g.env.jumpHeight, 5);
    expect(harmBand(g, boss)).toBeLessThan(g.env.jumpHeight * 0.8);
  });

  it("the warning shows the band that will harm, on the ground", () => {
    const { g, boss } = fight();
    let seen: { w: number; y: number } | undefined;
    for (let i = 0; i < 600 && !seen; i++) {
      g.step(NO_INPUT);
      const tg = boss.telegraphs[0];
      if (tg) seen = { w: tg.w, y: tg.y };
    }
    expect(seen).toBeDefined();
    expect(seen!.w).toBeCloseTo(harmBand(g, boss), 5);
    // It sits on the boss's feet, not round its middle.
    expect(seen!.y).toBeCloseTo(boss.y - seen!.w / 2, 5);
  });

  it("standing still on the floor is hit; a jump held while the boss dashes is not", () => {
    const still = play(() => NO_INPUT);
    expect(still.dashes).toBeGreaterThanOrEqual(3);
    expect(still.hurts).toBeGreaterThan(0);
    // A person's answer: jump as the charging boss gets near (no frame-perfect timing: any moment in the last few tiles will do).
    const jumper = play((g, boss) => {
      const gap = Math.abs(boss.x - g.player.x) - boss.w / 2;
      const coming = boss.boss!.pat.st === "dash" && gap < 4 && Math.sign(boss.vx) === Math.sign(g.player.x - boss.x);
      return coming ? { ...NO_INPUT, buttons: Button.Jump } : NO_INPUT;
    });
    expect(jumper.dashes).toBeGreaterThanOrEqual(3);
    expect(jumper.hurts).toBe(0);
  });

  it("leaves top view and flying bosses as they were", () => {
    const top = bossFight("top", [{ untilHpPct: 0, attacks: [atk("charge")], bark: "" }]);
    expect(harmBand(top.g, top.boss)).toBe(Infinity);
    const flying = bossFight("side", [{ untilHpPct: 0, attacks: [atk("charge")], bark: "" }], { flying: true });
    expect(harmBand(flying.g, flying.boss)).toBe(Infinity);
  });
});
