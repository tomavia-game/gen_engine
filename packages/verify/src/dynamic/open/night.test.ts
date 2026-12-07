/**
 * Home before dark, played by the bot (issue: in a survival world the dusk warning came too late
 * and the guide kept pointing away from home). On the generated survival reference world the bot
 * sets out on a mission that leads far from home late in the day, following only the engine's
 * guide: the warning turns it round in time, and it is under shelter when night falls.
 */
import { describe, expect, it } from "vitest";
import { CLOCK, parseSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { createSim } from "@gen/sim";
import type { Game } from "@gen/sim/game";
import { sheltered } from "@gen/sim/open/core/night";
import { dayLength } from "@gen/sim/open/core/clock";
import { missionPlan } from "../../open/plan";
import { OpenBot } from "./bot";
import { guideDirector } from "./director";
import { startInjection, startPlacement } from "./playtest";

describe("the bot following the guide at dusk on a survival world", () => {
  for (const seed of [1, 2]) {
    it(`seed ${seed}: sets out for the Deepdelve late in the day and is sheltered when night falls`, () => {
      const spec = parseSpec(structuredClone(OPEN_FIXTURES.open_sundered_vale!));
      const world = buildWorld(spec, seed);
      const start = missionPlan(spec).missions.find((m) => m.quest === "q4_iron")!;
      const sim = createSim({ spec, world, seed, autostart: true });
      const g = sim as unknown as Game;
      const inj = startInjection(spec, start);
      const at = startPlacement(spec, world, start)!;
      inj.area = at.area;
      inj.pos = at.pos;
      // The mission is running (its first stage leads far from home), and night is two minutes away.
      inj.quests = { ...(inj.quests ?? {}), q4_iron: 0 };
      inj.hour = CLOCK.night - (120 * 24) / dayLength(g);
      inj.godMode = true;
      sim.inject(inj);
      sim.drainEvents();
      const bot = new OpenBot(sim, spec, { seed, softlockSeconds: 200 });
      bot.director = guideDirector;
      let farthest = 0;
      let warned = false;
      let turned = false;
      const home = world.areas.open!.open!.pois.find((p) => p.id === spec.open!.home)!;
      const res = bot.run(() => {
        const st = sim.state;
        if (st.areaId === "open") farthest = Math.max(farthest, Math.hypot(g.player.x - home.x, g.player.y - home.y));
        if (/^Go back to /.test(st.guide?.instruction ?? "")) turned = true;
        warned ||= turned;
        return st.open?.clock.phase === "night";
      }, 200);
      expect(res.outcome, res.stuck?.note).toBe("done");
      expect(warned, "the guide sent the bot home").toBe(true);
      expect(farthest, "the mission took the bot away from home first").toBeGreaterThan(30);
      expect(sim.state.areaId !== "open" || sheltered(g, g.player.x, g.player.y), `at night at (${g.player.x.toFixed(0)}, ${g.player.y.toFixed(0)}), home at (${home.x}, ${home.y})`).toBe(true);
    }, 120_000);
  }
});
