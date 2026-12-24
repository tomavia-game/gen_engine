import { describe, expect, it } from "vitest";
import { Button, NO_INPUT, Tile, parseSpec, type InputFrame } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { Game } from "@gen/sim/game";
import type { Entity } from "@gen/sim/entity";
import { spawnEnemy } from "@gen/sim/spawn";
import { startQuest } from "@gen/sim/logic/quests";
import { OpenBot } from "./bot";
import { sneakNow } from "./sneak";
import { LOOKOUT } from "./lookout";

const QUEST = "m4_witness";

function scene(how: "lookout" | "straight") {
  const raw = structuredClone(OPEN_FIXTURES.open_saltmarrow!) as unknown as { quests: { id: string; stages: unknown[] }[]; player: { abilities: string[] } };
  raw.quests.find((q) => q.id === QUEST)!.stages = [
    { text: "Go to Gull Hall unseen", objective: { type: "reach", ref: "gull_hall" }, fail: [{ kind: "spotted", ref: "harbor_watch" }] },
  ];
  raw.player.abilities.push("sneak");
  const spec = parseSpec(raw);
  const world = buildWorld(spec, 1);
  for (const d of world.areas.open!.open!.districts) d.traffic = d.peds = 0;
  const g = new Game({ spec, world, seed: 1, autostart: true });
  g.inject({ godMode: true });
  for (const e of g.state.entities as Entity[]) if (e.kind === "vehicle" || e.kind === "ped" || e.kind === "enemy" || e.kind === "npc") g.remove(e);
  g.compact();
  const x0 = Math.floor(g.player.x) + 0.5;
  const y0 = Math.floor(g.player.y) + 0.5;
  for (let x = -2; x <= 40; x++) for (let y = -15; y <= 15; y++) g.grid.set(Math.floor(x0 + x), Math.floor(y0 + y), Tile.Empty);
  g.player.x = x0;
  g.player.y = y0;
  startQuest(g, QUEST);
  const cop = spawnEnemy(g, "watch_officer", x0 + 14, y0 - 4, false)!;
  const speed = 0.5;
  const place = (t: number) => {
    cop.x = x0 + 14;
    cop.y = y0 - 4 + speed * t;
    cop.vx = 0;
    cop.vy = speed;
    cop.stunT = 1e6;
  };
  place(0);
  g.drainEvents();
  const bot = new OpenBot(g, spec, { seed: 1 });
  bot.quest = QUEST;
  const east: InputFrame = { ...NO_INPUT, moveX: 1 };
  let spotted = false;
  let t = 0;
  for (; t < 40 * 60 && g.player.x < x0 + 30; t++) {
    place(t / 60);
    if (how === "lookout") bot.sim.step(east);
    else g.step(sneakNow(spec, g.state, QUEST) ? { ...east, buttons: east.buttons | Button.Sneak } : east);
    place((t + 1) / 60);

    for (const e of g.drainEvents()) if (e.t === "stealth" && e.state === "spotted") spotted = true;
    if (spotted) break;
    if (g.state.quests.find((q) => q.id === QUEST)?.state !== "active") break;
  }
  return { spotted, failed: g.state.quests.find((q) => q.id === QUEST)?.state !== "active", past: g.player.x - x0, seconds: t / 60, waited: bot.lookout.total / 60 };
}

describe("the bot waits out a patrol on its line in a stage that fails when seen", () => {
  it("walking straight on, the officer crossing ahead sees the player", () => {
    const r = scene("straight");
    expect(r.spotted, JSON.stringify(r)).toBe(true);
  }, 60_000);

  it("the bot stands short of the officer's sight, then walks past unseen, within the bound", () => {
    const r = scene("lookout");
    expect(r.spotted, JSON.stringify(r)).toBe(false);
    expect(r.failed, JSON.stringify(r)).toBe(false);
    expect(r.past, JSON.stringify(r)).toBeGreaterThanOrEqual(30);
    expect(r.waited, JSON.stringify(r)).toBeGreaterThan(0);
    expect(r.waited, JSON.stringify(r)).toBeLessThanOrEqual(LOOKOUT.wait);
  }, 60_000);
});
