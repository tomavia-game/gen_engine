import { describe, expect, it } from "vitest";
import { SENT, SIM_SENT_CAP, type Rule } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { kill } from "../combat/damage";
import { FEEL } from "../feel";
import { asciiWorld, run } from "../testing";
import { bareSpec, game } from "../test-utils";

const HALL = [
  "########################################",
  "#..................#...................#",
  "#..................#...................#",
  "#..................#...................#",
  "#..................#...................#",
  "#........P.........d...................#",
  "#..................#...................#",
  "#..................#...................#",
  "#..................#...................#",
  "#..................#...................#",
  "########################################",
].join("\n");

const beat = (over: Partial<Rule> = {}): Rule =>
  ({ id: "beat", on: "timer", ref: "", n: 1, if: [], do: [{ do: "spawn_enemy", ref: "marsh_slime", n: 5, at: "gate_mouth", text: "" }], once: false, ...over }) as Rule;

function hall(sim: number | undefined, rules: Rule[], opts: { foe?: boolean; small?: boolean } = {}): Game {
  const spec = bareSpec("top", (s) => {
    if (sim !== undefined) s.meta.sim = sim;
    s.rules = rules;
  });
  const w = asciiWorld({
    view: "top", id: "marsh_road", map: HALL,
    legend: { d: { spawn: { kind: "object", ref: "door", objectType: "door", room: "ring", props: { w: 1, h: 1 } } } },
  } as never);
  const area = w.areas.marsh_road!;
  area.rooms.push({ id: "ring", rect: opts.small ? { x: 7, y: 4, w: 5, h: 4 } : { x: 1, y: 1, w: 18, h: 9 }, beat: "waves", lock: true, seal: true });
  area.anchors.gate_mouth = { x: 30.5, y: 5.5 };
  if (opts.foe !== false) area.spawns.push({ uid: "guard", kind: "enemy", ref: "marsh_slime", ...(opts.small ? { x: 11.5, y: 7.5 } : { x: 16.5, y: 8.5 }), room: "ring" });
  const g = game(spec, w);
  g.d.pl.godMode = true;
  return g;
}
const foes = (g: Game) => (g.state.entities as Entity[]).filter((e) => e.kind === "enemy" && e.alive && e.uid !== "guard");
const inRing = (e: Entity) => e.x < 19;

describe("foes a rule sends while the doors are shut (#328)", () => {
  it("version 3 piles them up behind the door; from version 4 every one arrives in the room, clear of the player", () => {
    const old = hall(3, [beat()]);
    run(old, 60 * 20);
    expect(old.d.sealed).toEqual(["ring"]);
    expect(foes(old).length).toBeGreaterThan(80);
    expect(foes(old).filter(inRing)).toEqual([]);

    const g = hall(SIM_SENT_CAP, [beat()]);
    const seen = new Set<number>();
    for (let t = 0; t < 60 * 20; t++) {
      run(g, 1);
      for (const e of foes(g)) if (!seen.has(e.id)) {
        seen.add(e.id);
        expect(inRing(e)).toBe(true);
        expect(Math.hypot(e.x - g.player.x, e.y - g.player.y)).toBeGreaterThanOrEqual(SENT.near);
        expect(e.spawnT).toBeGreaterThan(FEEL.enemySpawnTime - 0.1);
      }
      expect(foes(g).length).toBeLessThanOrEqual(SENT.maxAlive);
    }
    expect(foes(g).length).toBe(SENT.maxAlive);
  });

  it("fills up again as they fall, never past the bound", () => {
    const g = hall(SIM_SENT_CAP, [beat()]);
    run(g, 60 * 6);
    for (const e of foes(g).slice(0, 3)) kill(g, e, g.player.id);
    run(g, 5);
    expect(foes(g).length).toBeLessThan(SENT.maxAlive);
    run(g, 60 * 2);
    expect(foes(g).length).toBe(SENT.maxAlive);
  });

  it("a once-only rule brings its foes in too, all of them", () => {
    const once = beat({ once: true, n: 2, do: [0, 1, 2].map(() => ({ do: "spawn_enemy", ref: "marsh_slime", n: 6, at: "gate_mouth", text: "" })) as Rule["do"] });
    const g = hall(SIM_SENT_CAP, [once]);
    run(g, 60 * 5);
    expect(foes(g).length).toBe(18);
    expect(foes(g).every(inRing)).toBe(true);
  });

  it("with the doors open a once-only rule posts its foes where it says", () => {
    const g = hall(SIM_SENT_CAP, [beat({ once: true })], { foe: false });
    run(g, 60 * 3);
    expect(g.d.sealed).toEqual([]);
    expect(foes(g).length).toBe(5);
    expect(foes(g).filter(inRing)).toEqual([]);
  });

  it("they do not hold the doors shut once the room's own foes are down", () => {
    const g = hall(SIM_SENT_CAP, [beat()]);
    run(g, 60 * 4);
    expect(g.d.sealed).toEqual(["ring"]);
    kill(g, (g.state.entities as Entity[]).find((e) => e.uid === "guard")!, g.player.id);
    run(g, 30);
    expect(foes(g).filter(inRing).length).toBeGreaterThan(0);
    expect(g.d.sealed).toEqual([]);
    run(g, 60);
    expect(g.d.sealed).toEqual([]);
  });

  it("sends nothing when no spot is far enough from the player", () => {
    const g = hall(SIM_SENT_CAP, [beat()], { small: true });
    const guard = (g.state.entities as Entity[]).find((e) => e.uid === "guard")!;
    for (let t = 0; t < 60 * 4; t++) {
      run(g, 1);
      guard.x = 11.5;
      guard.y = 7.5;
    }
    expect(g.d.sealed).toEqual(["ring"]);
    expect(foes(g)).toEqual([]);
  });

  it("is the same run twice", () => {
    const pos = () => { const g = hall(SIM_SENT_CAP, [beat()]); run(g, 600); return foes(g).map((e) => [e.x, e.y]); };
    expect(pos()).toEqual(pos());
  });
});
