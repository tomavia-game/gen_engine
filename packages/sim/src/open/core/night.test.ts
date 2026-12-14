/**
 * Getting home before dark (issue: the dusk warning came too late to get home, and the guide kept
 * pointing away): far from shelter the warning comes early enough to walk back, it says where to
 * go, and from then until the player gets there the guide puts getting to shelter before a step that
 * leads away; a lamp passed on the way is not the end of the trip, and once there the player is not
 * sent back again that night (a bot following the guide went back and forth at a lamp's edge).
 */
import { describe, expect, it } from "vitest";
import { CLOCK, NO_INPUT, type GuideView } from "@gen/spec";
import type { Game } from "../../game";
import { run } from "../../testing";
import { nightGuide } from "../../guide/night";
import { dayLength } from "./clock";
import { core } from "./data";
import { eveningOf, nearestShelter, secondsToNight, sheltered, shelteredTonight, walkSpeed } from "./night";
import { OPEN_FAIR } from "@gen/spec";
import { openGame, openSpec, place } from "./test-helpers";
import { revealObject, spawnObject } from "../../objects";

/** The survival reference on the test world: home (Fennick's Clearing) at (34.5, 34.5), a straight road east of it. */
function vale(x: number, y = 34.5, bare = true): Game {
  const g = openGame(openSpec("open_sundered_vale", bare));
  // The far districts are dangerous by day too: this is about the clock, not the fights.
  g.inject({ godMode: true });
  place(g, x, y);
  // Well before the earliest warning.
  g.inject({ hour: CLOCK.night - ((CLOCK.warnMax + 20) * 24) / dayLength(g) });
  g.drainEvents();
  return g;
}

const rate = (g: Game) => 24 / dayLength(g);

/** Step until the night warning; returns its text and the seconds left until night then. */
function untilWarning(g: Game): { text: string; left: number } {
  for (let i = 0; i < 60 * (CLOCK.warnMax + 30); i++) {
    for (const e of run(g, 1)) if (e.t === "hint" && e.about === "night") return { text: e.text, left: secondsToNight(g, rate(g)) };
  }
  throw new Error("no night warning");
}

describe("the dusk warning", () => {
  for (const x of [92, 220]) {
    it(`${x - 34.5} tiles east of home: early enough to walk back, and it says where to go`, () => {
      const g = vale(x);
      expect(sheltered(g, g.player.x, g.player.y)).toBe(false);
      const d = nearestShelter(g, g.player.x, g.player.y)!.d;
      const w = untilWarning(g);
      expect(w.left).toBeGreaterThanOrEqual(CLOCK.duskWarning - 0.5);
      // Walking back the long way round (CLOCK.walkDetour) still arrives before dark.
      expect(w.left).toBeGreaterThanOrEqual((d * CLOCK.walkDetour) / walkSpeed(g));
      expect(w.text).toMatch(/^Night falls in about \d+ seconds\. Go back to Fennick's Clearing now/);
    });
  }

  it("far away it comes earlier than the least warning; at home it comes at the least", () => {
    const far = untilWarning(vale(220));
    const home = untilWarning(vale(36.5));
    expect(far.left).toBeGreaterThan(CLOCK.duskWarning + 5);
    expect(home.left).toBeLessThanOrEqual(CLOCK.duskWarning + 0.5);
    expect(home.text).toMatch(/Stay in the light, or sleep in a bed until morning\.$/);
  });
});

describe("the guide at dusk and at night", () => {
  it("points home from the warning, and a player who follows it is sheltered when night falls", () => {
    const g = vale(92);
    untilWarning(g);
    run(g, 31);
    const gd = g.state.guide!;
    expect(gd.instruction).toBe("Go back to Fennick's Clearing before dark.");
    expect(gd.reason).toMatch(/^Night falls in about \d+ seconds, and the dark is dangerous\.$/);
    expect(Math.hypot(gd.target!.x - 34.5, gd.target!.y - 34.5)).toBeLessThan(2);
    // Walk where the guide points until night falls.
    while (core(g).phase !== "night") {
      const t = g.state.guide?.target;
      const dx = t ? t.x - g.player.x : 0;
      const dy = t ? t.y - g.player.y : 0;
      const n = Math.hypot(dx, dy);
      g.step(n > 1 ? { ...NO_INPUT, moveX: dx / n, moveY: dy / n } : NO_INPUT);
      g.drainEvents();
    }
    expect(sheltered(g, g.player.x, g.player.y)).toBe(true);
    // Sheltered at night with nothing to do here: wait for morning (no bed in reach on a fresh map).
    run(g, 40);
    expect(g.state.guide?.instruction ?? "").not.toMatch(/^It is night\. Go back/);
  });

  it("keeps a step that leads away for the morning, and leaves a step at shelter alone", () => {
    const g = vale(92);
    untilWarning(g);
    // Somewhere further out in the dark.
    let x = 100;
    while (sheltered(g, x, 34.5)) x += 2;
    const away: GuideView = { instruction: "Mine 3 Iron Ore in the Ashfields.", reason: "", target: { area: g.area.id, x, y: 34.5, label: "iron ore" } };
    const v = nightGuide(g, away)!;
    expect(v.instruction).toBe("Go back to Fennick's Clearing before dark.");
    expect(v.after).toEqual([away.instruction]);
    const athome: GuideView = { instruction: "Place the bed inside your shelter.", reason: "", target: { area: g.area.id, x: 35, y: 35, label: "Fennick's Clearing" } };
    expect(nightGuide(g, athome)).toBeNull();
    // At home at night with no bed in reach: the step stands (a night is minutes long; it never holds the story up).
    place(g, 34.5, 34.5);
    g.inject({ hour: CLOCK.night + 1 });
    expect(nightGuide(g, away)).toBeNull();
    // Out in the dark at night without having got home, a light in the pack: go back, or place it.
    place(g, 92, 34.5);
    g.state.player.inventory.torch_item = 2;
    const dark = nightGuide(g, away)!;
    expect(dark.instruction).toBe("It is night. Go back to Fennick's Clearing.");
    expect(dark.how).toBe("Or place a Torch where you stand and stay in its light.");
    // Once home tonight, going out again after all is the player's choice: not sent back over and over.
    place(g, 34.5, 34.5);
    run(g, 16);
    expect(shelteredTonight(g)).toBe(true);
    expect(core(g).safeNight).toBe(eveningOf(g));
    place(g, 92, 34.5);
    expect(nightGuide(g, away)).toBeNull();
  });

  it("a lamp passed on the way home before dark is not the end of the trip", () => {
    const g = vale(92);
    untilWarning(g);
    // A sheltered spot (a light) well away from home, between it and the player.
    let x = 40;
    while (x < 92 && !(sheltered(g, x, 34.5) && nearestShelter(g, x, 34.5)!.d > OPEN_FAIR.safeRadius)) x += 0.5;
    expect(x, "a lit spot on the road home").toBeLessThan(92);
    place(g, x, 34.5);
    run(g, 16);
    expect(shelteredTonight(g)).toBe(false);
    const away: GuideView = { instruction: "Mine 3 Iron Ore in the Ashfields.", reason: "", target: { area: g.area.id, x: 140, y: 34.5, label: "iron ore" } };
    expect(nightGuide(g, away)?.instruction).toBe("Go back to Fennick's Clearing before dark.");
  });

  // Ice-shelf (study round A): a bunk written hidden beside home was offered for the night; it took no press, and a
  // bot following the guide stood at it until morning never came.
  it("a hidden bed is not offered for the night until it is revealed", () => {
    const g = vale(34.5);
    g.spec.objects.push({ id: "bunk", type: "bed", name: "Bunk", look: { tags: "a bunk" }, region: g.spec.start, at: "", item: "", flag: "", text: "", hidden: true } as never);
    const bunk = spawnObject(g, { uid: "bunk", kind: "object", ref: "bunk", x: 36.5, y: 34.5 })!;
    g.inject({ hour: CLOCK.night + 1 });
    run(g, 16);
    expect(sheltered(g, g.player.x, g.player.y)).toBe(true);
    expect(nightGuide(g, null)?.instruction ?? "").not.toBe("Sleep in the bed until morning.");
    revealObject(g, bunk);
    expect(nightGuide(g, null)?.instruction).toBe("Sleep in the bed until morning.");
  });

  it("a game whose nights are harmless never changes the guide", () => {
    const g = openGame(openSpec("open_sundered_vale", true, (s) => (s.open!.clock.nights = 0)));
    place(g, 92, 34.5);
    g.inject({ hour: CLOCK.night + 1 });
    expect(nightGuide(g, null)).toBeNull();
  });
});
