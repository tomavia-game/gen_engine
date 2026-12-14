/**
 * #126: in a side-view boss fight the boss bar and the bark caption go to the top centre, so
 * they never sit on the floor strip the 2D camera puts at the bottom of a locked boss room.
 * The browser check (scripts/boss-hud-check.mjs) proves it against the player's projected
 * position on the study's Tick Tock Climb fight; this pins the decision and where it renders.
 */
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FIXTURES } from "@gen/spec/fixtures";
import { NO_INPUT, type GameSpec, type SimState } from "@gen/spec";
import type { HudStore, InputKind, InputSource } from "../../contracts";
import { Hud } from "../index";
import { bossSlot } from "./layout";
import { testState } from "../../audio/testkit";

describe("bossSlot (#126)", () => {
  it("side view: top for every input; top view: bottom with keys or a pad, top on touch; open worlds: bottom", () => {
    for (const kind of ["keyboard", "gamepad", "touch"] as InputKind[]) expect(bossSlot("side", kind, false)).toBe("top");
    expect(bossSlot("top", "keyboard", false)).toBe("bottom");
    expect(bossSlot("top", "gamepad", false)).toBe("bottom");
    expect(bossSlot("top", "touch", false)).toBe("top");
    for (const kind of ["keyboard", "gamepad", "touch"] as InputKind[]) {
      expect(bossSlot("side", kind, true)).toBe("bottom");
      expect(bossSlot("top", kind, true)).toBe("bottom");
    }
  });
});

describe("where the boss bar renders (#126)", () => {
  const boss: SimState["boss"] = { ref: "owl", name: "Brass Owl", title: "Keeper", hp: 30, maxHp: 60, phase: 1, phases: 3 };
  const html = (spec: GameSpec, kind: InputKind) => {
    const state = testState({ boss });
    const store: HudStore = { getState: () => state, drainEvents: () => [], subscribe: () => () => {} };
    const input = { kind, read: () => NO_INPUT, onKindChange: () => () => {}, pushUi: () => {}, consumePause: () => false, destroy: () => {} } as unknown as InputSource;
    return renderToStaticMarkup(createElement(Hud, {
      store, spec, assets: { base: "", slots: {}, assets: {} }, input, paused: false, onPauseToggle: () => {}, onRestart: () => {}, onVolume: () => {},
    }));
  };
  /** The markup of the slot `cls` (its opening tag up to the next slot of the play layout). */
  const slot = (h: string, cls: string) => {
    const at = h.indexOf(`class="${cls}`);
    if (at < 0) return "";
    const rest = h.slice(at + 1);
    const next = rest.search(/class="gx-(tc|bc|center|br|tl|tr)[" ]/);
    return next < 0 ? rest : rest.slice(0, next);
  };

  it("side view with keys: in the top-centre column, marked has-boss; not in the bottom slot", () => {
    const h = html(FIXTURES.side_emberwake!, "keyboard");
    expect(h).toContain('class="gx-tc has-boss"');
    expect(slot(h, "gx-tc")).toContain("gx-boss");
    expect(slot(h, "gx-bc")).not.toContain("gx-boss");
  });

  it("top view with keys: in the bottom slot as before", () => {
    const h = html(FIXTURES.top_lanternfox!, "keyboard");
    expect(h).not.toContain("has-boss");
    expect(slot(h, "gx-bc")).toContain("gx-boss");
    expect(slot(h, "gx-tc")).not.toContain("gx-boss");
  });
});
