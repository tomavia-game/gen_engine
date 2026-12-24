import { describe, expect, it } from "vitest";
import { Button, SIM_ACTIVATE_FRESH, SIM_VERSION, type GameSpec } from "@gen/spec";
import type { Game } from "../../game";
import { startQuest } from "../../logic/quests";
import { run } from "../../testing";
import { live, openGame, openSpec, place, quest } from "../core/test-helpers";

const job = (id: string) => ({
  id, title: "Bell Job", desc: "Ring the bell.", main: true, stages: [{ text: "Ring the bell", objective: { type: "activate", ref: "depot_bell" } }], mission: { kind: "story", giver: "rook_tamsin", reward: 1 },
});

function game(sim: number | undefined, item = ""): Game {
  return openGame(openSpec("open_saltmarrow", true, (s: GameSpec) => {
    if (sim) s.meta.sim = sim;
    else delete s.meta.sim;
    const benny = s.npcs.find((n) => n.id === "benny_quill")!;
    s.objects.push({ id: "depot_bell", type: "altar", name: "Depot Bell", region: benny.region, at: benny.at ?? "", item, flag: "", text: "", hidden: false });
    s.quests = [quest(job("m")), quest(job("n"))];
  }));
}

function ring(g: Game): void {
  const sp = g.area.spawns.find((s) => s.kind === "object" && s.ref === "depot_bell")!;
  place(g, sp.x + 0.8, sp.y);
  run(g, 3);
  const e = live(g).find((x) => x.kind === "object" && x.ref === "depot_bell")!;
  place(g, e.x + 0.8, e.y);
  run(g, 2);
  run(g, 1, { buttons: Button.Interact });
  run(g, 2);
}

const start = (g: Game, id: string) => {
  g.d.pl.interactBuf = 0;
  startQuest(g, id);
  run(g, 2);
};
const state = (g: Game, id: string) => g.d.quests.find((q) => q.id === id)!.state;
const uses = (g: Game) => g.d.used.depot_bell ?? 0;

describe("a mission stage that asks for an altar the player has used (SIM_ACTIVATE_FRESH)", () => {
  it("is played: the stage waits, the guide points at the altar, and using it again passes the stage without taking its item twice", () => {
    expect(SIM_VERSION).toBeGreaterThanOrEqual(SIM_ACTIVATE_FRESH);
    const g = game(SIM_ACTIVATE_FRESH, "pistol_ammo");
    g.inject({ items: { pistol_ammo: 5 } });
    ring(g);
    expect(uses(g)).toBe(1);
    const left = g.state.player.inventory.pistol_ammo;
    ring(g);
    expect(uses(g)).toBe(1);
    start(g, "m");
    expect(state(g, "m")).toBe("active");
    const view = g.state.quests.find((q) => q.id === "m")!;
    expect(view.instruction).toMatch(/Depot Bell/);
    expect(view.target).not.toBeNull();
    ring(g);
    expect(state(g, "m")).toBe("done");
    expect(uses(g)).toBe(2);
    expect(g.state.player.inventory.pistol_ammo).toBe(left);
    start(g, "n");
    expect(state(g, "n")).toBe("active");
    ring(g);
    expect(state(g, "n")).toBe("done");
  });

  it("an altar used for the first time in the stage passes it as before", () => {
    const g = game(SIM_ACTIVATE_FRESH);
    start(g, "m");
    ring(g);
    expect(state(g, "m")).toBe("done");
    expect(uses(g)).toBe(1);
  });

  it("a game stored before the rule plays as it was proved: the stage is met when it begins", () => {
    for (const sim of [undefined, SIM_ACTIVATE_FRESH - 1]) {
      const g = game(sim);
      ring(g);
      start(g, "m");
      expect(state(g, "m")).toBe("done");
      ring(g);
      expect(uses(g)).toBe(1);
    }
  });
});
