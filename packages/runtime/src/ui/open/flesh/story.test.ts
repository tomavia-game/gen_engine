import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { OpenView, SimState, UiCommand } from "@gen/spec";
import { HudContext, type HudCtx } from "../../context";
import { Notices } from "../../notices";
import { StoryCall, StoryHud, StoryStealth, noticeLabel, tailLabel } from "./StoryHud";
import { handleOpenEvents } from "../status";

const spec = OPEN_FIXTURES.open_saltmarrow!;

function hud(open: Partial<OpenView> | undefined, paused = false, sent: UiCommand[] = []): HudCtx {
  const s = { mode: "playing", entities: [], open } as unknown as SimState;
  return {
    spec, assets: { base: "", slots: {}, assets: {} }, state: s, input: {} as never, game: null, kind: "keyboard", view: "top", notices: new Notices(() => 0),
    relevant: 0, paused, send: (c) => sent.push(c), store: { getState: () => s, drainEvents: () => [], subscribe: () => () => {} }, openHelp: () => {}, sound: () => {},
  };
}
const render = (c: HudCtx, quiet = false) => renderToStaticMarkup(createElement(HudContext.Provider, { value: c }, createElement(StoryHud, { quiet }), createElement(StoryCall, { quiet }), createElement(StoryStealth, { quiet })));

describe("story HUD", () => {
  it("shows nothing when the game has no story parts", () => {
    expect(render(hud(undefined))).toBe("");
    expect(render(hud({ act: null, call: null, stealth: null }))).toBe("");
  });

  it("shows the call card with its text and a control to put it away", () => {
    const html = render(hud({ call: { from: "rook_tamsin", name: "Rook Tamsin", text: "Meet me at the pier.", t: 3 } }));
    expect(html).toContain("Rook Tamsin");
    expect(html).toContain("Meet me at the pier.");
    expect(html).toContain("Hang up");
    expect(render(hud({ call: { from: "rook_tamsin", name: "Rook Tamsin", text: "Meet me.", t: 3 } }), true)).toBe("");
  });

  it("shows the act banner while its card has its turn, and a small chip on the map or pause screen", () => {
    const act = { n: 2, of: 3, title: "The Tower", intro: "Take the fight to the Syndicate.", banner: 4 };
    const c = hud({ act });
    handleOpenEvents(c.notices, [{ t: "act", n: 2, title: act.title, text: act.intro }], spec, 0);
    const html = render(c);
    expect(html).toContain("gx-ow-actbanner");
    expect(html).toContain("Act 2 of");
    expect(html).toContain("The Tower");
    expect(html).toContain("Take the fight to the Syndicate.");
    expect(render(hud({ act: { ...act, banner: 0 } }))).toBe("");
    expect(render(hud({ act: { ...act, banner: 0 } }), true)).toContain("gx-ow-actchip");
    expect(render(hud({ act: { ...act, banner: 0 } }, true))).toContain("Act 2 of 3");
  });

  it("keeps the act chip off an open dialogue: the talk has the bottom of the screen", () => {
    const act = { n: 1, of: 3, title: "The Docks", intro: "Find work.", banner: 0 };
    const c = hud({ act });
    (c.state as { mode: string }).mode = "dialogue";
    expect(render(c, true)).not.toContain("gx-ow-actchip");
    (c.state as { mode: string }).mode = "playing";
    expect(render(c, true)).toContain("gx-ow-actchip");
  });

  it("shows the notice meter and the tail gauge in plain words", () => {
    const html = render(hud({ stealth: { sneaking: true, notice: 0.8, tail: 1, target: 5, dist: 20, near: 5, far: 18, lost: 0.5 } }));
    expect(html).toContain("You are nearly seen");
    expect(html).toContain("Too far behind");
    expect(html).toContain("gx-ow-tailtrack");
    expect(noticeLabel({ sneaking: true, notice: 0 })).toBe("Nobody sees you");
    expect(noticeLabel({ sneaking: false, notice: 0.3 })).toBe("Someone is noticing you");
    expect(tailLabel({ sneaking: false, notice: 0, tail: -1 })).toBe("Too close");
    expect(tailLabel({ sneaking: false, notice: 0, tail: 0 })).toBe("Good distance");
    expect(render(hud({ stealth: { sneaking: false, notice: 0 } }))).toBe("");
  });
});
