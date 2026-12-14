/**
 * bomb_lob in side view: every bomb comes down on a mark. A mark the arc could not reach under the speed cap
 * used to be shown where no bomb landed (the bomb fell short, on ground nobody was warned about); seen on a
 * boss drawn at twice the size, whose second bomb burst next to a player standing between the two marks.
 */
import { describe, expect, it } from "vitest";
import { NO_INPUT } from "@gen/spec";
import type { Entity } from "../entity";
import { atk, bossFight } from "./dodge-kit";
import { BOMB_BLAST } from "./patterns/bomb_lob";

function landings(scale: number, playerX: number) {
  const { g, boss } = bossFight("side", [{ untilHpPct: 0, attacks: [atk("bomb_lob", { power: 4 })], bark: "" }], {
    mut: (s) => {
      s.player.abilities = [];
      s.player.speed = 1;
      s.player.jump = 1;
      s.bosses[0]!.look.scale = scale;
    },
  });
  g.player.hp = g.player.maxHp = 1e6;
  const marks: number[] = [];
  const bursts: number[] = [];
  const seen = new Set<number>();
  for (let i = 0; i < 900; i++) {
    g.player.x = playerX;
    g.player.vx = 0;
    g.step(NO_INPUT);
    g.drainEvents();
    for (const t of boss.telegraphs) if (t.shape === "circle" && !marks.some((m) => Math.abs(m - t.x) < 1e-6)) marks.push(t.x);
    for (const e of g.state.entities as Entity[]) {
      if (e.kind === "zone" && e.variant === "explosion" && !seen.has(e.id)) {
        seen.add(e.id);
        bursts.push(e.x);
      }
    }
  }
  return { marks, bursts };
}

describe("bomb_lob marks where its bombs land (side view)", () => {
  for (const scale of [1, 2]) {
    for (const px of [2.5, 11]) {
      it(`scale ${scale}, player at x ${px}: every burst is on a mark`, () => {
        const { marks, bursts } = landings(scale, px);
        expect(bursts.length).toBeGreaterThanOrEqual(3);
        for (const x of bursts) {
          const near = Math.min(...marks.map((m) => Math.abs(m - x)));
          expect(near, `a bomb burst at x ${x.toFixed(2)}, ${near.toFixed(2)} from the nearest mark`).toBeLessThan(BOMB_BLAST / 2);
        }
      });
    }
  }
});
