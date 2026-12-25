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

function vale(x: number, y = 34.5, bare = true): Game {
  const g = openGame(openSpec("open_sundered_vale", bare));
  g.inject({ godMode: true });
  place(g, x, y);
  g.inject({ hour: CLOCK.night - ((CLOCK.warnMax + 20) * 24) / dayLength(g) });
  g.drainEvents();
  return g;
}

const rate = (g: Game) => 24 / dayLength(g);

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
      expect(w.left).toBeGreaterThanOrEqual((d * CLOCK.walkDetour) / walkSpeed(g));
      expect(w.text).toMatch(/^Night falls in about \d+ seconds\. Go back to Fennick's Clearing now/);
    });
  }

  it("far away it comes earlier than the least warning; at home it comes at the least", () => {
    const far = untilWarning(vale(220));
    const home = untilWarning(vale(36.5));
    expect(far.left).toBeGreaterThan(CLOCK.duskWarning + 1);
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
    while (core(g).phase !== "night") {
      const t = g.state.guide?.target;
      const dx = t ? t.x - g.player.x : 0;
      const dy = t ? t.y - g.player.y : 0;
      const n = Math.hypot(dx, dy);
      g.step(n > 1 ? { ...NO_INPUT, moveX: dx / n, moveY: dy / n } : NO_INPUT);
      g.drainEvents();
    }
    expect(sheltered(g, g.player.x, g.player.y)).toBe(true);
    run(g, 40);
    expect(g.state.guide?.instruction ?? "").not.toMatch(/^It is night\. Go back/);
  });

  it("keeps a step that leads away for the morning, and leaves a step at shelter alone", () => {
    const g = vale(92);
    untilWarning(g);
    let x = 100;
    while (sheltered(g, x, 34.5)) x += 2;
    const away: GuideView = { instruction: "Mine 3 Iron Ore in the Ashfields.", reason: "", target: { area: g.area.id, x, y: 34.5, label: "iron ore" } };
    const v = nightGuide(g, away)!;
    expect(v.instruction).toBe("Go back to Fennick's Clearing before dark.");
    expect(v.after).toEqual([away.instruction]);
    const athome: GuideView = { instruction: "Place the bed inside your shelter.", reason: "", target: { area: g.area.id, x: 35, y: 35, label: "Fennick's Clearing" } };
    expect(nightGuide(g, athome)).toBeNull();
    place(g, 34.5, 34.5);
    g.inject({ hour: CLOCK.night + 1 });
    expect(nightGuide(g, away)).toBeNull();
    place(g, 92, 34.5);
    g.state.player.inventory.torch_item = 2;
    const dark = nightGuide(g, away)!;
    expect(dark.instruction).toBe("It is night. Go back to Fennick's Clearing.");
    expect(dark.how).toBe("Or place a Torch where you stand and stay in its light.");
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
    let x = 40;
    while (x < 92 && !(sheltered(g, x, 34.5) && nearestShelter(g, x, 34.5)!.d > OPEN_FAIR.safeRadius)) x += 0.5;
    expect(x, "a lit spot on the road home").toBeLessThan(92);
    place(g, x, 34.5);
    run(g, 16);
    expect(shelteredTonight(g)).toBe(false);
    const away: GuideView = { instruction: "Mine 3 Iron Ore in the Ashfields.", reason: "", target: { area: g.area.id, x: 140, y: 34.5, label: "iron ore" } };
    expect(nightGuide(g, away)?.instruction).toBe("Go back to Fennick's Clearing before dark.");
  });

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
