/**
 * #30: the 2D screens and HUD: the intro pager shows no line twice (nor the goal the title and
 * the goal card already show), one modal card at a time with none left over after a restart,
 * and the last few enemies of a wave are marked.
 */
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FIXTURES } from "@gen/spec/fixtures";
import { NO_INPUT, type GameSpec, type SimState } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import type { HudStore, InputSource } from "../../contracts";
import { Hud } from "../index";
import { introLines } from "../objectives";
import { modalStack, modeModal } from "./modal";
import { WAVE_MARK, waveStragglers } from "../play/WaveMarkers";
import { entity, testState } from "../../audio/testkit";

const top = FIXTURES.top_lanternfox!;

describe("intro pager (#30)", () => {
  it("skips the goal sentence, repeats and blank lines", () => {
    const spec: GameSpec = {
      ...top,
      text: {
        ...top.text,
        goal: "Ring the three bells to wake the valley.",
        intro: ["Ring the three bells to wake the valley", "The valley sleeps.", "", "the valley sleeps!", "Start at the mill."],
      },
    };
    expect(introLines(spec)).toEqual(["The valley sleeps.", "Start at the mill."]);
    // The goal said again in other words (a generated game's first intro line) is dropped too;
    // a setting line that shares a few of its names stays.
    const restated: GameSpec = {
      ...top,
      text: {
        ...top.text,
        goal: "Defeat Chief Varg in Bandit Hideout, then reach the Village Square in Brightvale Village.",
        intro: [
          "Defeat Chief Varg in Bandit Hideout and bring the peace back to Brightvale Village.",
          "Varg holds the Bandit Hideout east of Brightvale Village.",
          "Start at the Village Square.",
        ],
      },
    };
    expect(introLines(restated)).toEqual(["Varg holds the Bandit Hideout east of Brightvale Village.", "Start at the Village Square."]);
    const lines = introLines(top);
    expect(new Set(lines.map((l) => l.toLowerCase())).size).toBe(lines.length);
  });
});

describe("one modal card at a time (#30)", () => {
  const modes: SimState["mode"][] = ["title", "intro", "playing", "transition", "dialogue", "shop", "levelup", "dead", "won", "lost", "menu", "offer", "failed", "sleep"];

  it("each mode has at most its own card, and the pause menu replaces a full-screen end or death card", () => {
    for (const m of modes) {
      for (const paused of [false, true]) {
        for (const help of [false, true]) {
          const stack = modalStack(m, paused, help && paused);
          expect(new Set(stack).size, `${m}`).toBe(stack.length);
          expect(stack.filter((x) => x === "pause" || x === "help").length).toBe(paused ? 1 : 0);
          if (paused && (m === "dead" || m === "won" || m === "lost")) expect(stack).toEqual([help ? "help" : "pause"]);
        }
      }
    }
    expect(modeModal("won")).toBe("end");
    expect(modeModal("playing")).toBeNull();
  });

  it("after a restart no end card is mounted", () => {
    const world = buildWorld(top, 1);
    let sim = createSim({ spec: top, world, seed: 1, autostart: true });
    const store: HudStore = { getState: () => sim.state, drainEvents: () => [], subscribe: () => () => {} };
    const input = { kind: "keyboard", read: () => NO_INPUT, onKindChange: () => () => {}, pushUi: () => {}, consumePause: () => false, destroy: () => {} } as unknown as InputSource;
    const html = (paused = false) => renderToStaticMarkup(createElement(Hud, {
      store, spec: top, assets: { base: "", slots: {}, assets: {} }, input, paused, onPauseToggle: () => {}, onRestart: () => {}, onVolume: () => {},
    }));
    const cards = (h: string) => (h.match(/role="dialog"/g) ?? []).length;
    sim.step(NO_INPUT);
    (sim.state as { mode: SimState["mode"] }).mode = "lost";
    expect(html()).toContain("gx-end");
    expect(cards(html())).toBe(1);
    // Paused over the end card: only the pause menu.
    expect(html(true)).not.toContain("gx-end");
    // Restart: a new run starts on the title, with no end card.
    sim = createSim({ spec: top, world, seed: 1 });
    expect(sim.state.mode).toBe("title");
    expect(html()).not.toContain("gx-end");
    expect(cards(html())).toBe(1);
  });
});

describe("the last enemies of a wave (#30)", () => {
  const wave = (ids: number[]) => testState({
    wave: { n: 1, of: 2, remaining: ids.length, nextIn: 0, ids },
    entities: [entity({}), ...[10, 11, 12, 13, 14].map((id) => entity({ id, kind: "enemy", ref: "rat", x: id, y: 3, hp: 5 }))],
  });

  it("marks each one when three or fewer remain, none before", () => {
    expect(waveStragglers(wave([10, 11, 12, 13]))).toEqual([]);
    for (const n of [1, 2, 3]) {
      const ids = [10, 11, 12].slice(0, n);
      expect(n).toBeLessThanOrEqual(WAVE_MARK);
      expect(waveStragglers(wave(ids)).map((e) => e.id)).toEqual(ids);
    }
    expect(waveStragglers({ ...wave([10]), mode: "dialogue" })).toEqual([]);
    expect(waveStragglers({ ...wave([]), wave: null })).toEqual([]);
  });

  it("marks the last foes of a room the player is shut in, too", () => {
    const shut = (ids: number[]) => ({ ...wave([]), wave: null, sealFoes: ids });
    expect(waveStragglers(shut([10, 11, 12, 13]))).toEqual([]);
    expect(waveStragglers(shut([12])).map((e) => e.id)).toEqual([12]);
    expect(waveStragglers(shut([11, 13])).map((e) => e.id)).toEqual([11, 13]);
  });
});
