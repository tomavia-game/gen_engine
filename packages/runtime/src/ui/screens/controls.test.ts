import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FIXTURES } from "@gen/spec/fixtures";
import { Button, NO_INPUT, controlsOf, type GameSpec } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import type { ControlsChoice, HudStore, InputKind, InputSource } from "../../contracts";
import { Hud } from "../index";
import { HudContext, type HudCtx } from "../context";
import { ControlsScreen, type ControlsScreenProps } from "./Controls";
import { TouchControls } from "../TouchControls";
import { relevantButtons } from "../../input/relevance";
import { memoryControls } from "../../../dev-ui/controlsMock";

const top = FIXTURES.top_lanternfox!;
const side = FIXTURES.side_emberwake!;

function pauseHtml(spec: GameSpec, controls?: ControlsChoice): string {
  const world = buildWorld(spec, 1);
  const sim = createSim({ spec, world, seed: 1, autostart: true });
  sim.step(NO_INPUT);
  const store: HudStore = { getState: () => sim.state, drainEvents: () => [], subscribe: () => () => {} };
  const input = { kind: "keyboard", read: () => NO_INPUT, onKindChange: () => () => {}, pushUi: () => {}, consumePause: () => false, destroy: () => {} } as unknown as InputSource;
  return renderToStaticMarkup(createElement(Hud, {
    store, spec, assets: { base: "", slots: {}, assets: {} }, input, paused: true, onPauseToggle: () => {}, onRestart: () => {}, onVolume: () => {}, controls,
  }));
}

function ctx(spec: GameSpec, controls: ControlsChoice | undefined, kind: InputKind = "keyboard", game: unknown = null): HudCtx {
  const world = buildWorld(spec, 1);
  const sim = createSim({ spec, world, seed: 1, autostart: true });
  sim.step(NO_INPUT);
  return {
    spec, assets: { base: "", slots: {}, assets: {} }, state: sim.state, input: {} as InputSource, game: game as HudCtx["game"], kind, view: spec.meta.view,
    notices: {} as HudCtx["notices"], relevant: Button.Jump | Button.Attack | Button.Interact | Button.Dash, paused: true, send: () => {},
    store: {} as HudStore, openHelp: () => {}, sound: () => {}, controls,
  };
}

const screen = (spec: GameSpec, controls: ControlsChoice, props: Partial<ControlsScreenProps> = {}, kind: InputKind = "keyboard") =>
  renderToStaticMarkup(createElement(HudContext.Provider, { value: ctx(spec, controls, kind) }, createElement(ControlsScreen, { onBack: () => {}, ...props })));

describe("pause menu and the Controls button", () => {
  it("without controls the pause menu is exactly as before; with them it only gains the button", () => {
    const plain = pauseHtml(top);
    expect(plain).not.toContain("data-gx-controls-open");
    const withControls = pauseHtml(top, memoryControls("top"));
    const button = withControls.match(/<button[^>]*data-gx-controls-open[^>]*>.*?<\/button>/)?.[0];
    expect(button).toBeTruthy();
    expect(button).toContain("Controls");
    expect(withControls.replace(button!, "")).toBe(plain);
  });
});

describe("the power among the controls", () => {
  const signed = { ...side, signature: { name: "Ceiling Walk", rule: "", power: "gravity_flip", use: "tap", limit: "cooldown", twists: [], finale: "mastery", strength: 3 } } as unknown as GameSpec;
  const touch = (spec: GameSpec) => {
    const c = ctx(spec, undefined, "touch", { twinStick: false, touch: {} });
    return renderToStaticMarkup(createElement(HudContext.Provider, { value: { ...c, relevant: relevantButtons(spec, c.state.player) } }, createElement(TouchControls)));
  };

  it("a game with one has a row and a touch button with the power's name; another game has neither", () => {
    const row = screen(signed, memoryControls("side", { game: controlsOf("side", signed) }));
    expect(row).toContain('data-gx-ctl-row="power"');
    expect(row).toContain("Ceiling Walk");
    expect(screen(side, memoryControls("side"))).not.toContain('data-gx-ctl-row="power"');
    expect(touch(signed)).toContain('data-action="power"');
    expect(touch(signed)).toContain("Ceiling Walk");
    expect(touch(side)).not.toContain('data-action="power"');
  });

  it("a power that works by itself on a beat has no button", () => {
    const beat = { ...signed, signature: { ...signed.signature!, use: "beat" } } as GameSpec;
    expect(touch(beat)).not.toContain('data-action="power"');
  });
});

describe("the Controls screen", () => {
  it("opens on the device in use with rows, change buttons, presets and reset", () => {
    const html = screen(side, memoryControls("side"));
    expect(html).toContain('data-gx-ctl="keyboard"');
    expect(html).toContain('data-gx-ctl-tab="gamepad"');
    expect(html).toContain('data-gx-ctl-row="jump"');
    expect(html).toContain('data-gx-ctl-change="jump"');
    expect(html).toContain('data-gx-ctl-add="jump"');
    expect(html).toContain('data-gx-ctl-remove="attack:Mouse0"');
    expect(html).toContain('data-gx-ctl-preset="arrows"');
    expect(html).toMatch(/data-gx-ctl-preset="wasd" aria-pressed="true"/);
    expect(html).toMatch(/data-gx-ctl-reset="" aria-disabled="true"/);
    expect(html).not.toContain("data-gx-ctl-save");
    expect(html).toContain("Choose Change on a row, then press the new key.");
  });

  it("the controller tab lists pad buttons and the fixed stick row", () => {
    const html = screen(side, memoryControls("side"), {}, "gamepad");
    expect(html).toContain('data-gx-ctl="gamepad"');
    expect(html).toContain('data-gx-ctl-row="move" data-gx-ctl-editable="0"');
    expect(html).toContain("Left stick");
    expect(html).toContain('data-gx-ctl-preset="pad_swapped"');
  });

  it("an open world lists driving rows that follow the foot keys", () => {
    const city = FIXTURES.open_saltmarrow!;
    const html = screen(city, memoryControls("open"));
    expect(html).toContain('data-gx-ctl-row="accelerate" data-gx-ctl-editable="0"');
    expect(html).toContain("Same as Move up.");
    expect(html).not.toContain('data-gx-ctl-change="accelerate"');
  });

  it("shows a running capture on its row", () => {
    const html = screen(side, memoryControls("side"), { initial: { capture: { action: "jump", slot: 0 }, status: { text: "Press the new key or mouse button for Jump. Press Escape to stop." } } });
    expect(html).toContain('data-gx-ctl-capture="jump"');
    expect(html).toMatch(/data-gx-ctl-row="jump"[^]*?Press a key/);
    expect(html).not.toContain('data-gx-ctl-change="jump"');
    expect(html).toContain("Press Escape to stop.");
  });

  it("a refused edit shows its message as a bad status", () => {
    const html = screen(side, memoryControls("side"), { initial: { status: { text: "Jump needs a key.", bad: true } } });
    expect(html).toMatch(/data-gx-ctl-status="bad"[^>]*>Jump needs a key\./);
  });

  it("player changes show in the rows, the preset marks and reset", () => {
    const c = memoryControls("side");
    c.set({ keyboard: { jump: ["KeyE"], interact: ["Space"] } });
    const html = screen(side, c);
    expect(html).toMatch(/data-gx-ctl-row="jump"[^]*?<span class="gx-key">E<\/span>/);
    expect(html).not.toMatch(/data-gx-ctl-preset="wasd" aria-pressed="true"/);
    expect(html).toMatch(/data-gx-ctl-reset="" aria-disabled="false"/);
  });

  it("the touch tab offers stick side and button size", () => {
    const c = memoryControls("top", { player: { touch: { stick: "right" } } });
    const html = screen(top, c, {}, "touch");
    expect(html).toContain('data-gx-ctl="touch"');
    expect(html).toMatch(/data-gx-ctl-stick="right" aria-pressed="true"/);
    expect(html).toMatch(/data-gx-ctl-size="medium" aria-pressed="true"/);
    expect(html).toContain('data-gx-ctl-size="large"');
  });

  it("the creator gets the save button with its explanation", () => {
    const c = memoryControls("side", { creator: async () => ({ ok: true, message: "Saved." }) });
    const html = screen(side, c);
    expect(html).toContain("data-gx-ctl-save");
    expect(html).toContain("Save as this game&#x27;s controls");
    expect(html).toContain("This publishes a new version of the game. Everyone who plays it gets these controls.");
  });
});

describe("touch controls follow the touch options", () => {
  const touchGame = { twinStick: false, touch: {} };
  const html = (controls?: ControlsChoice) =>
    renderToStaticMarkup(createElement(HudContext.Provider, { value: ctx(side, controls, "touch", touchGame) }, createElement(TouchControls)));

  it("default: stick on the left, buttons from the right corner, as before", () => {
    const plain = html();
    expect(plain).toContain("gx-tzone is-left");
    expect(plain).toContain("right:calc(var(--gx-er) + 4.4em)");
    expect(html(memoryControls("side"))).toBe(plain);
  });

  it("stick on the right and large buttons: mirrored and scaled", () => {
    const m = html(memoryControls("side", { player: { touch: { stick: "right", size: "large" } } }));
    expect(m).toContain("gx-tzone is-right");
    expect(m).not.toContain("gx-tzone is-left");
    expect(m).toContain("left:calc(var(--gx-el) + 5.28em)");
    expect(m).not.toContain("var(--gx-er)");
  });
});
