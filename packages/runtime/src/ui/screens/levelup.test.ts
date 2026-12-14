/**
 * The level-up draft says which input takes a card (a playthrough of a generated game found the
 * screen had no hint): the confirm key or button, or "Tap" on a touch screen.
 */
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FIXTURES } from "@gen/spec/fixtures";
import { NO_INPUT } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import type { HudStore, InputKind, InputSource } from "../../contracts";
import { HudContext, type HudCtx } from "../context";
import { LevelUpScreen } from "./Menus";

const spec = FIXTURES.side_emberwake!;

function html(kind: InputKind, draft: string[]): string {
  const sim = createSim({ spec, world: buildWorld(spec, 1), seed: 1, autostart: true });
  sim.step(NO_INPUT);
  const ctx: HudCtx = {
    spec, assets: { base: "", slots: {}, assets: {} }, state: { ...sim.state, draft }, input: {} as InputSource, game: null as HudCtx["game"], kind, view: spec.meta.view,
    notices: {} as HudCtx["notices"], relevant: 0, paused: false, send: () => {}, store: {} as HudStore, openHelp: () => {}, sound: () => {},
  };
  return renderToStaticMarkup(createElement(HudContext.Provider, { value: ctx }, createElement(LevelUpScreen, { active: true, onPause: () => {} })));
}

describe("level-up draft", () => {
  const draft = [spec.upgrades[0]!.id, spec.upgrades[0]!.id];
  const hint = (h: string) => h.match(/<div[^>]*data-testid="levelup-hint"[^>]*>(.*?)<\/div>/)?.[1] ?? "";

  it("has upgrades to offer in the fixture", () => expect(draft.length).toBe(2));

  it("names the confirm key on a keyboard and the button on a gamepad", () => {
    const kb = hint(html("keyboard", draft));
    expect(kb).toContain("Choose an upgrade.");
    expect(kb).toMatch(/Press .*gx-key.* to take it/);
    expect(hint(html("gamepad", draft))).toMatch(/Press .*gx-pad.* to take it/);
  });

  it("says Tap on a touch screen", () => {
    expect(hint(html("touch", draft))).toContain("Tap to take it");
  });

  it("shows nothing without a draft", () => expect(html("keyboard", [])).toBe(""));
});
