/**
 * Fairness sweep over every archetype in both views: each attack ("attack"
 * event, a shot, a self-destruct) comes at least max(FAIR.minTell, its tell
 * time) after a tell from the same enemy, with the telegraph visible in
 * between; a recovery follows each attack; shots respect the FAIR speed cap.
 */
import { describe, expect, it } from "vitest";
import { ENEMY_ARCHETYPES, FAIR, SIDE, TOP, t5 } from "@gen/spec";
import type { Entity } from "../entity";
import { spawnEnemy } from "../spawn";
import { arena, def, mortal, room, steps } from "./test-arena";

/** Archetypes that attack a player standing still nearby (the rest are contact-only or support). */
const ATTACKERS = new Set([
  "shooter", "charger", "hopper", "flyer", "turret", "lobber", "exploder", "shielded", "ambusher", "spawner",
  "brute", "sniper", "teleporter", "orbiter", "guard",
]);
const DIST: Record<string, number> = { ambusher: 2.5, guard: 2.5, sniper: 7, spawner: 4, hopper: 3.5 };

for (const view of ["side", "top"] as const) {
  describe(`fairness sweep (${view})`, () => {
    for (const arch of Object.keys(ENEMY_ARCHETYPES)) {
      it(`${arch}: tells before every attack, recovers after, fair shot speed`, () => {
        const defs = [def("x", arch, { aggression: 5, speed: 5, power: 3, minion: arch === "spawner" ? "m" : "" }), def("m", "walker")];
        const g = arena(view, room(view), defs);
        mortal(g);
        const p = g.player;
        const flying = arch === "flyer" || arch === "orbiter";
        const ex = p.x + (DIST[arch] ?? 5);
        const ey = view === "side" ? (flying ? p.y - 2 : p.y) : p.y;
        const e = spawnEnemy(g, "x", ex, ey, false)!;
        e.uid = "x0";
        const tellAt: number[] = [];
        let visible = 0;
        const attacks: { at: number; visibleSince: number }[] = [];
        let maxShot = 0;
        let lastTell = -1;
        let visSinceTell = 0;
        steps(g, 900, (i, ev) => {
          if (e.telegraphs.length) visSinceTell++;
          for (const x of ev) {
            if (x.t === "tell" && x.id === e.id) {
              if (lastTell < 0 || i - lastTell > 2) visSinceTell = 0;
              tellAt.push(i);
              lastTell = i;
            }
            let mine = false;
            if (x.t === "attack" && x.id === e.id && x.kind !== "heal") mine = true;
            if (x.t === "shoot") {
              const s = g.get(x.id) as Entity | undefined;
              if (s?.proj?.owner === e.id) {
                mine = true;
                maxShot = Math.max(maxShot, Math.hypot(s.vx, s.vy));
              }
            }
            if (x.t === "death" && x.id === e.id && arch === "exploder") mine = true;
            if (mine) attacks.push({ at: i, visibleSince: visSinceTell });
          }
          visible += e.telegraphs.length ? 1 : 0;
          // Keep the player alive and still; let the sweep run.
          return false;
        });
        const need = Math.floor(Math.max(FAIR.minTell, e.tellTime) * 60) - 1;
        // Side-view hoppers hurt on contact only; their shockwave landing is a top-view attack.
        if (ATTACKERS.has(arch) && !(view === "side" && arch === "hopper")) expect(attacks.length, `${arch} never attacked`).toBeGreaterThan(0);
        for (const a of attacks) {
          const before = tellAt.filter((t) => t <= a.at);
          expect(before.length, `${arch} attacked at ${a.at} without a tell`).toBeGreaterThan(0);
          // The tell that opened this attack: the first of the latest cluster of tells.
          let k = before.length - 1;
          while (k > 0 && before[k]! - before[k - 1]! <= 2) k--;
          expect(a.at - before[k]!, `${arch} attack at ${a.at} came too soon after its tell`).toBeGreaterThanOrEqual(need);
          expect(a.visibleSince, `${arch} telegraph not visible through the tell`).toBeGreaterThanOrEqual(need - 1);
          const next = tellAt.find((t) => t > a.at + 2);
          if (next !== undefined) expect(next - a.at, `${arch} attacked again with no recovery`).toBeGreaterThanOrEqual(15);
        }
        const ps = view === "side" ? t5(SIDE.runSpeed, g.spec.player.speed) : t5(TOP.moveSpeed, g.spec.player.speed);
        expect(maxShot).toBeLessThanOrEqual(ps * FAIR.maxProjectileSpeedRatio + 1e-6);
        void visible;
      });
    }
  });
}
