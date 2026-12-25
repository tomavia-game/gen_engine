import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, Tile } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../static";
import type { Bot } from "./bot";
import { TopNav } from "./nav-top";
import { planHints } from "./shared";
import { playthrough } from "./playtest";

const FIELD = [
  "###############",
  "#.............#",
  "#.%%%...%%%%..#",
  "#..............",
  "#..............",
  "#.%.%....%%%..#",
  "#.............#",
  "###############",
];

function field() {
  const w = FIELD[0]!.length;
  const h = FIELD.length;
  const tiles = FIELD.flatMap((r) => [...r].map((c) => (c === "#" ? Tile.Solid : c === "%" ? Tile.Hazard : Tile.Empty)));
  const me = { x: 14.5, y: 3.5 };
  const solidAt = (x: number, y: number) => tiles[Math.floor(y) * w + Math.floor(x)] === Tile.Solid;
  const bot = {
    tick: 0, area: { w, h, tiles, view: "top" }, sim: { solidAt, state: { entities: [] } }, me: () => me,
    doorSignature: () => "", doorCells: () => new Map(), canPassGate: () => true, canFight: () => false, hasAbility: () => false, reportBlockers: () => {},
  };
  const onSpikes = () => [[-0.2, -0.15], [0.2, -0.15], [-0.2, 0.15], [0.2, 0.15]].some(([ox, oy]) => tiles[Math.floor(me.y + oy!) * w + Math.floor(me.x + ox!)] === Tile.Hazard);
  return { bot, me, onSpikes, nav: new TopNav(bot as unknown as Bot) };
}

function walk({ bot, me, nav, onSpikes }: ReturnType<typeof field>, until: () => boolean = () => false) {
  let touched = 0;
  for (const end = bot.tick + 1200; bot.tick < end; bot.tick++) {
    const d = nav.drive(3.5, 1.5, 0.4);
    if (d.kind === "arrived" || until()) return { arrived: d.kind === "arrived", touched };
    if (d.kind !== "move") continue;
    me.x += d.input.moveX * 0.1;
    me.y += d.input.moveY * 0.1;
    if (onSpikes()) touched++;
  }
  return { arrived: false, touched };
}

describe("top-view spike rooms with a free lane (#99)", () => {
  it("the bot does not cut a spike's corner on the way through a lane", () => {
    expect(walk(field())).toEqual({ arrived: true, touched: 0 });
  });

  it.each([8.5, 9.5, 10.5])("put back by a hazard to x %s, the bot plans again instead of walking straight at its old waypoint", (x) => {
    const f = field();
    expect(walk(f, () => f.me.y < 2.1).arrived).toBe(false);
    f.me.x = x;
    f.me.y = 3.2;
    expect(walk(f)).toEqual({ arrived: true, touched: 0 });
  });

  it("museum-night: no skill falls on the spikes of the Grand Galleries or the Lower Vault", () => {
    const raw = JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-23/bundles/museum-night.json", import.meta.url), "utf8"));
    const st = runStatic(parseSpec(raw.spec), {});
    const seed = st.spec.meta.seed;
    for (const skill of ["low", "mid", "high"] as const) {
      const { run } = playthrough(st.spec, buildWorld(st.spec, seed), { seed, skill, balance: raw.balance, hints: planHints({ static: st }) });
      expect(run.result.outcome, skill).toBe("won");
      expect(Object.values(run.regions).flatMap((r) => r.hurt!.falls.filter((f) => f.hazard === "spikes")), skill).toEqual([]);
    }
  }, 60_000);
});
