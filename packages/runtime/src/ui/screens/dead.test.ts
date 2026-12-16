/** Round C, #224: the down card of a permadeath game offers no "Try again" (it did nothing; the run ends). */
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FIXTURES } from "@gen/spec/fixtures";
import { NO_INPUT, parseSpec, type GameSpec } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import type { HudStore, InputSource } from "../../contracts";
import { HudContext, type HudCtx } from "../context";
import { DeadScreen, PERMADEATH_DOWN, RUNS_DOWN } from "./Menus";

function html(spec: GameSpec): string {
  const sim = createSim({ spec, world: buildWorld(spec, 1), seed: 1, autostart: true });
  sim.step(NO_INPUT);
  const ctx: HudCtx = {
    spec, assets: { base: "", slots: {}, assets: {} }, state: { ...sim.state, mode: "dead" }, input: {} as InputSource, game: null as HudCtx["game"], kind: "keyboard", view: spec.meta.view,
    notices: {} as HudCtx["notices"], relevant: 0, paused: false, send: () => {}, store: {} as HudStore, openHelp: () => {}, sound: () => {},
  };
  return renderToStaticMarkup(createElement(HudContext.Provider, { value: ctx }, createElement(DeadScreen, { active: true })));
}

describe("the down card", () => {
  it("offers Try again in a game that respawns", () => {
    const h = html(parseSpec(FIXTURES.side_emberwake!));
    expect(h).toContain("Try again");
    expect(h).not.toContain(PERMADEATH_DOWN);
  });

  it("offers no button with one life, and says the run ends", () => {
    const s = parseSpec(FIXTURES.side_emberwake!);
    s.lose.death = "permadeath";
    const h = html(s);
    expect(h).not.toContain("Try again");
    expect(h).not.toContain("<button");
    expect(h).toContain(PERMADEATH_DOWN);
  });

  it("#220: with run worlds it says the next run starts in rebuilt rooms", () => {
    const s = parseSpec(FIXTURES.side_emberwake!);
    s.lose.death = "permadeath";
    s.meta.runs = 3;
    const h = html(s);
    expect(h).toContain(RUNS_DOWN);
    expect(h).not.toContain("<button");
  });
});
