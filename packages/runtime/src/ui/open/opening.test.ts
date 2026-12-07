/**
 * #29: an open world's first minute shows one teaching or announcement overlay at a time,
 * most important first: the goal card, then the act banner, then the opening lesson; a hint
 * waits behind a card. Real sim and world, the real HUD components and notice queue.
 */
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { NO_INPUT, STORY, type Sim } from "@gen/spec";
import { HudContext, type HudCtx } from "../context";
import { BRIEFING_MS, Notices } from "../notices";
import { Banners, HintView } from "../play/NoticeViews";
import { ClarityHud } from "./flesh/ClarityHud";
import { StoryHud } from "./flesh/StoryHud";
import { handleOpenEvents } from "./status";

const spec = OPEN_FIXTURES.open_saltmarrow!;
const world = buildWorld(spec, 1);

/** Classes of the overlays that teach or announce (the persistent mission panel and the prompt stack are not counted). */
const OVERLAYS = ["gx-brief", "gx-banner", "gx-objcard", "gx-ow-actbanner", "gx-cl-lesson", "gx-hint"];

function setup() {
  let now = 0;
  const notices = Object.assign(new Notices(() => now), { cardsHoldHints: true });
  const sim: Sim = createSim({ spec, world, seed: 1, autostart: true });
  notices.observe({ mode: "title" });
  const step = (ticks: number) => {
    for (let i = 0; i < ticks; i++) {
      sim.step(NO_INPUT);
      now += 1000 / 60;
      const ev = sim.drainEvents();
      notices.observe(sim.state);
      notices.handle(ev, spec);
      handleOpenEvents(notices, ev, spec, now);
      notices.tick();
    }
  };
  const ctx = (): HudCtx => ({
    spec, assets: { base: "", slots: {}, assets: {} }, state: sim.state, input: {} as never, game: null, kind: "keyboard", view: spec.meta.view,
    notices, relevant: 0, paused: false, send: () => {}, openHelp: () => {}, sound: () => {}, world,
    store: { getState: () => sim.state, drainEvents: () => [], subscribe: () => () => {} },
  });
  const shown = (): string[] => {
    const html = renderToStaticMarkup(createElement(HudContext.Provider, { value: ctx() },
      createElement(Banners), createElement(HintView), createElement(StoryHud, { quiet: false }), createElement(ClarityHud, { quiet: false })));
    return OVERLAYS.filter((c) => new RegExp(`class="[^"]*\\b${c}\\b`).test(html));
  };
  return { sim, notices, step, shown, advance: (ms: number) => step(Math.ceil(ms / (1000 / 60))) };
}

describe("the first minute of an open world (#29)", () => {
  it("shows the goal card alone first, then the act banner alone, then the lesson", () => {
    const t = setup();
    t.step(90);
    // The story announced act 1 and the tutorial has a lesson ready behind the card.
    expect(t.sim.state.open?.act?.n).toBe(1);
    expect(t.sim.state.open?.tutorial).toBeTruthy();
    expect(t.shown()).toEqual(["gx-brief"]);

    // A hint that arrives now waits behind the card.
    t.notices.handle([{ t: "hint", about: "map", text: "Press {map} for the map." }], spec);
    expect(t.shown()).toEqual(["gx-brief"]);

    const seen: string[][] = [];
    for (let ms = 0; ms < BRIEFING_MS + STORY.actBanner * 1000 + 20000; ms += 250) {
      t.advance(250);
      const s = t.shown();
      expect(s.length, s.join(",")).toBeLessThanOrEqual(1);
      if (s.length && seen.at(-1)?.[0] !== s[0]) seen.push(s);
    }
    const order = seen.map((s) => s[0]);
    // The act banner comes after the goal card, never under it, and the lesson after both.
    expect(order.indexOf("gx-ow-actbanner")).toBeGreaterThan(order.indexOf("gx-brief"));
    expect(order).toContain("gx-hint");
    expect(order.indexOf("gx-cl-lesson")).toBeGreaterThan(order.indexOf("gx-ow-actbanner"));
  });
});
