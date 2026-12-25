import { describe, expect, it } from "vitest";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { HudKitId, SimState, UiCommand } from "@gen/spec";
import { shapeFixtures } from "@gen/spec/fixtures/shapes";
import { RealSim, realGame, type RealGame } from "../../../dev-ui/realGames";
import type { InputSource } from "../../contracts";
import { HudContext, type HudCtx } from "../context";
import { Director } from "../director";
import { KitHud } from "../kits/KitHud";
import { kitRuntime } from "../kits/runtime";
import { Notices } from "../notices";
import { PlayHud } from "../play/PlayHud";
import { EndScreen } from "../screens/Menus";
import { BoardPanel } from "./Board";

const KITS: readonly HudKitId[] = ["classic", "made"];

function draw(game: RealGame, state: SimState, kit: HudKitId, el: ReactElement): string {
  const { spec, world } = game;
  const input = { kind: "keyboard", read: () => ({}), onKindChange: () => () => {}, pushUi: () => {}, consumePause: () => false, destroy: () => {} } as unknown as InputSource;
  const value: HudCtx = {
    spec, world, assets: { base: "", slots: {}, assets: {} }, state, input, game: null, kind: "keyboard", view: spec.meta.view, notices: new Notices(() => 0), director: new Director({ spec, now: () => 0 }),
    relevant: 0, paused: false, send: () => {}, store: { getState: () => state, drainEvents: () => [], subscribe: () => () => {} }, openHelp: () => {}, openBoard: () => {}, sound: () => {}, kit: kitRuntime(spec, { touch: false, force: kit }),
  };
  return renderToStaticMarkup(createElement(HudContext.Provider, { value }, el));
}

const board = (g: RealGame, s: SimState, kit: HudKitId) => draw(g, s, kit, createElement(BoardPanel, { onClose: () => {} }));
const inPlay = (g: RealGame, s: SimState, kit: HudKitId) => draw(g, s, kit, kit === "classic" ? createElement(PlayHud, { onPause: () => {} }) : createElement(KitHud, { onPause: () => {}, captions: [] }));

function open(name: keyof typeof shapeFixtures, moment: string) {
  const game = realGame(name, moment)!;
  const sim = new RealSim(game);
  const heard: string[] = [];
  const notices = new Notices(() => 0);
  const tell = (ui: UiCommand | undefined, ticks = 1) => {
    for (let i = 0; i < ticks; i++) sim.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0, ...(i === 0 && ui ? { ui } : {}) } as Parameters<RealSim["step"]>[0]);
    const events = sim.store.drainEvents();
    notices.handle(events, game.spec);
    heard.push(...events.flatMap((e) => (e.t === "shape" ? [e.text] : [])));
  };
  return { game, sim, tell, heard, notices };
}

describe("the boards of real shaped games", () => {
  it("every one draws its strip and its board from the state the game sends", () => {
    for (const name of Object.keys(shapeFixtures) as (keyof typeof shapeFixtures)[]) for (const kit of KITS) {
      const g = realGame(name, "start")!;
      expect(inPlay(g, g.state, kit), `${name} ${kit}`).toContain("sh-strip");
      expect(board(g, g.state, kit), `${name} ${kit}`).toContain(`data-board="${g.spec.shape!.kind}"`);
    }
  });

  it("a way in is chosen, the others go, and the alarm names the way out", () => {
    const { game, sim, tell, heard } = open("heist_top", "scouted");
    expect(board(game, sim.state, "made")).toContain("You need the White Coat.");
    tell({ type: "approach", id: "coal_hatch" });
    expect(heard).toContain("Coal Hatch: this is the way in now. Every other way is shut.");
    const job = board(game, sim.state, "made");
    expect(job).toContain("Your way in");
    expect(job).not.toContain("Front Door");
    const out = realGame("heist_top", "out")!;
    const fled = board(out, out.state, "made");
    expect(fled).toContain("Your way out");
    expect(fled).not.toContain("Coal Hatch");
  });

  it("somebody is named to the person who hears it, and the ending says what was done", () => {
    const early = realGame("case_top", "some")!;
    expect(board(early, early.state, "made")).toContain("Find 1 more clue before you name somebody.");
    const { game, sim, tell } = open("case_top", "ready");
    expect(board(game, sim.state, "made")).toContain("Pick the person you think did it.");
    tell({ type: "accuse", npc: "runa" }, 600);
    expect(sim.state.mode).toBe("won");
    const html = draw(game, sim.state, "made", createElement(EndScreen, { active: true, onRestart: () => {} }));
    expect(html).toContain(sim.state.ending!.title);
    expect(sim.state.ending!.why.length).toBeGreaterThan(0);
    for (const line of sim.state.ending!.why) expect(html).toContain(line.replace(/'/g, "&#x27;"));
  });

  it("a build goes up, reads as built, and the attack is announced", () => {
    const { game, sim, tell, heard } = open("hold_top", "start");
    const shape = sim.state.shape;
    if (shape?.kind !== "hold") throw new Error("not a hold");
    expect(board(game, sim.state, "made")).toContain("Keep this standing");
    tell({ type: "raise", pad: shape.at, build: "palisade" });
    expect(board(game, sim.state, "made")).toContain("It is built here and nothing is broken.");
    tell({ type: "begin_round" });
    expect(heard).toEqual(["Palisade is up.", "Attack 1 of 5 is coming."]);
  });

  it("a day in a loop starts again from the board", () => {
    const { game, sim, tell } = open("loop_top", "start");
    expect(board(game, sim.state, "made")).toContain("Start the day again");
    tell({ type: "begin_round" }, 120);
    expect(board(game, sim.state, "made")).toContain("Day 2");
    const once = realGame("clock_top", "start")!;
    expect(board(once, once.state, "made")).not.toContain("Start the day again");
  });
});
