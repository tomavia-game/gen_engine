/** L1 life HUD and 3D helpers: which control does which act, what the strip and card say, bubble wrapping and size. */
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { Flag, type CompanionView, type EntityView, type GameSpec, type NearbyView, type SimState, type UiCommand } from "@gen/spec";
import { HudContext, type HudCtx } from "../../context";
import { Notices } from "../../notices";
import type { InputSource } from "../../../contracts";
import { LifeHud } from "./LifeHud";
import { actForKey, promptActs, stripOrder, timeLeftText } from "./life";
import { bubbleScale, wrapBubble } from "../../../render3d/open/flesh/lifeText";

const city = OPEN_FIXTURES.open_saltmarrow!;

const ent = (id: number, kind: EntityView["kind"], flags = 0): EntityView => ({ id, kind, ref: "x", x: 0, y: 0, z: 0, vx: 0, vy: 0, w: 1, h: 1, facing: 1, dir: 0, anim: "idle", animT: 0, hp: 1, maxHp: 1, flags, hurtT: 99, scale: 1, telegraphs: [], variant: "", light: 0 } as EntityView);

function stateWith(open: Record<string, unknown>, entities: EntityView[] = []): SimState {
  return { entities, open: { markers: [], ...open } } as unknown as SimState;
}

function ctx(spec: GameSpec, s: SimState, sent: UiCommand[] = []): HudCtx {
  const input = { kind: "keyboard", read: () => ({}), onKindChange: () => () => {}, pushUi: () => {}, consumePause: () => false, destroy: () => {} } as unknown as InputSource;
  return {
    spec, assets: { base: "", slots: {}, assets: {} }, state: s, input, game: null, kind: "keyboard", view: spec.meta.view, notices: new Notices(() => 0),
    relevant: 0, paused: false, send: (c) => sent.push(c), store: { getState: () => s, drainEvents: () => [], subscribe: () => () => {} }, openHelp: () => {},
    sound: () => {},
  };
}
const render = (c: HudCtx, quiet = false) => renderToStaticMarkup(createElement(HudContext.Provider, { value: c }, createElement(LifeHud, { quiet })));

const ped: NearbyView = { entity: 7, name: "Office worker", acts: [{ id: "talk", label: "Talk to the office worker" }, { id: "rob", label: "Rob the office worker" }] };
const rook: NearbyView = { entity: 9, name: "Rook", acts: [{ id: "talk", label: "Talk to Rook" }, { id: "wait", label: "Tell Rook to wait here" }, { id: "dismiss", label: "Part ways with Rook" }] };

describe("nearby prompt", () => {
  it("puts the first act on Interact and the next ones on T and U", () => {
    const acts = promptActs(stateWith({}, [ent(7, "ped")]), ped);
    expect(acts.map((a) => [a.id, a.control])).toEqual([["talk", "interact"], ["rob", "T"]]);
    expect(actForKey(acts, "KeyT")).toBe("rob");
    expect(actForKey(acts, "KeyU")).toBe("");
  });

  it("leaves out the first act when the core's own prompt already offers Interact for that character", () => {
    const acts = promptActs(stateWith({}, [ent(9, "npc", Flag.Interactable)]), rook);
    expect(acts.map((a) => [a.id, a.control])).toEqual([["wait", "T"], ["dismiss", "U"]]);
  });

  it("renders the name and every act as a button with its control", () => {
    const html = render(ctx(city, stateWith({ nearby: ped, companions: [], event: null }, [ent(7, "ped")])));
    expect(html).toContain("Office worker");
    expect(html).toContain("Talk to the office worker");
    expect(html).toContain("Rob the office worker");
    expect(html).toMatch(/<button[^>]*gx-life-act/);
    expect(html).toContain(">T<");
  });

  it("shows nothing while quiet, and nothing at all in a game without life views", () => {
    expect(render(ctx(city, stateWith({ nearby: ped }, [ent(7, "ped")])), true)).not.toContain("Office worker");
    expect(render(ctx(city, stateWith({})))).toBe("");
  });
});

describe("companion strip and event card", () => {
  const comps: CompanionView[] = [
    { npc: "rook_tamsin", name: "Rook", entity: 3, hp: 20, maxHp: 40, state: "follow" },
    { npc: "ines_larkspur", name: "Ines Larkspur", entity: 4, hp: 0, maxHp: 40, state: "down" },
  ];

  it("lists each companion with health and state, and one order for all", () => {
    const html = render(ctx(city, stateWith({ companions: comps, nearby: null, event: null })));
    expect(html).toContain("Rook");
    expect(html).toContain("Following");
    expect(html).toContain("Down: go and help them up");
    expect(html).toContain("width:50%");
    expect(html).toContain("All wait here");
    expect(stripOrder([{ ...comps[0]!, state: "wait" }])).toEqual({ id: "follow", label: "Rook, follow me" });
    expect(stripOrder([comps[1]!])).toBeNull();
  });

  it("shows the engine's event text and the time left; only the timer while quiet", () => {
    const event = { kind: "mugging", text: "Someone is being robbed to the north in Harbor Row. Stop the thief.", x: 1, y: 2, timeLeft: 64.2 };
    const html = render(ctx(city, stateWith({ event, companions: [], nearby: null })));
    expect(html).toContain("Street event");
    expect(html).toContain(event.text);
    expect(html).toContain("1:05");
    const quiet = render(ctx(city, stateWith({ event, companions: [], nearby: null })), true);
    expect(quiet).not.toContain(event.text);
    expect(quiet).toContain("1:05");
    expect(timeLeftText(5)).toBe("0:05");
  });
});

describe("3D bubbles", () => {
  it("wrap to at most three short lines", () => {
    expect(wrapBubble("Rents went up again.")).toEqual(["Rents went up again."]);
    const long = wrapBubble("The trams are late again and nobody at the depot will say why, so we all walk to the harbor in the rain.");
    expect(long.length).toBe(3);
    expect(long.every((l) => l.length <= 27)).toBe(true);
    expect(long[2]!.endsWith("…")).toBe(true);
  });

  it("keep a readable size from a street-level camera and from far overhead", () => {
    expect(bubbleScale(2)).toBeCloseTo(0.55);
    expect(bubbleScale(30)).toBeGreaterThan(bubbleScale(10));
    expect(bubbleScale(500)).toBe(3.2);
  });
});
