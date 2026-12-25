import { describe, expect, it } from "vitest";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HUD_GAUGES, HUD_KIT_IDS, type GameSpec, type HudKitId, type ShapeView, type SimEvent, type SimState } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import type { InputKind, InputSource } from "../../contracts";
import { HudStoreImpl } from "../../player/hudStore";
import { HudContext, type HudCtx } from "../context";
import { Director } from "../director";
import { KitHud } from "../kits/KitHud";
import { kitRuntime } from "../kits/runtime";
import { Notices } from "../notices";
import { PlayHud } from "../play/PlayHud";
import { PowerMeter, beatPhase, duelOf, powerWord } from "../play/Power";
import { EndScreen, OTHER_ENDINGS } from "../screens/Menus";
import { BoardPanel, hasBoard } from "./Board";
import { BuildMenu } from "./ShapeStrip";
import { CASE, CLOCK, ENDING, HEIST, HOLD, REGARD, power } from "./testSamples";
import { clockLeft, cluesShort, momentAt, peopleShown } from "./words";

const spec = FIXTURES.side_emberwake as GameSpec;
const signed = { ...spec, signature: { name: "Ceiling Walk", power: "gravity_flip", use: "tap", limit: "charges" } } as unknown as GameSpec;

function state(patch: Partial<SimState> = {}): SimState {
  return {
    tick: 0, mode: "playing", areaId: spec.regions[0]!.id, roomId: "",
    entities: [{ id: 1, kind: "player", ref: "player", x: 30, y: 22, z: 0, vx: 0, vy: 0, w: 1, h: 1, facing: 1, dir: 0, anim: "idle", animT: 0, hp: 1, maxHp: 1, flags: 0, hurtT: 99, scale: 1, telegraphs: [], variant: "", light: 0 }],
    player: { entity: 1, hp: 80, maxHp: 100, abilities: [], inventory: {}, weapons: { primary: "", secondary: "", special: "" }, cooldowns: { attack: 1, secondary: 1, special: 1, dash: 1 }, level: 1, xp: 0, xpNext: 10, upgrades: {}, quickItem: "" },
    quests: [], dialogue: null, draft: [], shop: null, boss: null, camera: { x: 0, y: 0, bounds: null }, flags: {}, vars: {}, wave: null,
    lighting: "day", weather: "none", music: "", timeScale: 1, stats: { ticks: 0, deaths: 0, kills: 0, damageDealt: 0, damageTaken: 0, itemsCollected: 0, secretsFound: 0 },
    timeLeft: -1, guide: null, ...patch,
  };
}

function ctx(s: SimState, kit: HudKitId, kind: InputKind = "keyboard", of: GameSpec = spec): HudCtx {
  const input = { kind, read: () => ({}), onKindChange: () => () => {}, pushUi: () => {}, consumePause: () => false, destroy: () => {} } as unknown as InputSource;
  const notices = new Notices(() => 0);
  return {
    spec: of, assets: { base: "", slots: {}, assets: {} }, state: s, input, game: null, kind, view: of.meta.view, notices, director: new Director({ spec: of, now: () => 0 }),
    relevant: 0, paused: false, send: () => {}, store: { getState: () => s, drainEvents: () => [], subscribe: () => () => {} }, openHelp: () => {}, openBoard: () => {},
    sound: () => {}, kit: kitRuntime(of, { touch: kind === "touch", force: kit }),
  };
}

const draw = (c: HudCtx, el: ReactElement) => renderToStaticMarkup(createElement(HudContext.Provider, { value: c }, el));
const hud = (c: HudCtx) => draw(c, c.kit?.def.id === "classic" ? createElement(PlayHud, { onPause: () => {} }) : createElement(KitHud, { onPause: () => {}, captions: [] }));

describe("the power on the screen", () => {
  it("every kit shows its name, what is left and whether it can be used", () => {
    for (const id of HUD_KIT_IDS) for (const kind of ["keyboard", "touch"] as const) {
      const html = hud(ctx(state({ power: power() }), id, kind, signed));
      expect(html, `${id} ${kind}`).toContain("Ceiling Walk");
      expect(html, `${id} ${kind}`).toContain("2 of 3 left");
      expect(html, `${id} ${kind}`).toContain('data-power="gravity_flip"');
    }
  });

  it("a game without one shows nothing", () => {
    for (const id of HUD_KIT_IDS) expect(hud(ctx(state(), id)), id).not.toContain("gx-pw");
  });

  it("says in one word where it stands", () => {
    expect(powerWord(power({ on: true }))).toBe("On");
    expect(powerWord(power())).toBe("Ready");
    expect(powerWord(power({ ready: false, charges: { n: 0, of: 3 } }))).toBe("Used up");
    expect(powerWord(power({ ready: false, limit: "cooldown", fill: 0.4 }))).toBe("Coming back");
    expect(powerWord(power({ ready: false, limit: "meter", fill: 0 }))).toBe("Empty");
  });

  it("a beat closes in on the moment and marks it", () => {
    const beat = (beatIn: number) => power({ use: "beat", limit: "free", beatIn, beatEvery: 2 });
    expect(beatPhase(beat(1))).toEqual({ through: 0.5, now: false });
    expect(beatPhase(beat(0.1))!.now).toBe(true);
    const html = hud(ctx(state({ power: beat(0.1) }), "made", "keyboard", signed));
    expect(html).toContain("gx-pw-beat is-now");
  });

  it("each form of gauge is its own drawing", () => {
    const c = ctx(state({ power: power({ limit: "meter", fill: 0.6 }) }), "made", "keyboard", signed);
    const drawn = HUD_GAUGES.filter((g) => g !== "count").map((form) => draw(c, createElement(PowerMeter, { form })).replace(/\d+(\.\d+)?/g, "#"));
    expect(new Set(drawn).size).toBe(HUD_GAUGES.length - 1);
  });

  it("names the second power, and shows a rival's guard", () => {
    const c = ctx(state({ power: { ...power({ second: { power: "recall" } }), duel: { hp: 20, maxHp: 40, open: true, x: 0, y: 0 } } as never }), "made", "keyboard", signed);
    expect(hud(c)).toContain("Also going back");
    expect(hud(c)).toContain("Its guard is down");
    expect(duelOf(power())).toBeNull();
  });
});

describe("the shape on the screen", () => {
  const strips: [ShapeView, string[]][] = [
    [HEIST, ["Choose a way in", "1 of 2 things learned"]], [CLOCK, ["2:40", "Until the bridges close", "Radio Hill closes"]],
    [CASE, ["You can name somebody"]], [HOLD, ["They come in", "to build with", "Start now"]],
  ];

  it("every kit keeps it in play, on a keyboard and on a touch screen", () => {
    for (const id of HUD_KIT_IDS) for (const kind of ["keyboard", "touch"] as const) for (const [shape, words] of strips) {
      const html = hud(ctx(state({ shape }), id, kind));
      for (const w of words) expect(html, `${id} ${kind} ${shape.kind}`).toContain(w);
    }
  });

  it("a game without one shows nothing", () => {
    for (const id of HUD_KIT_IDS) expect(hud(ctx(state(), id)), id).not.toContain("sh-strip");
    expect(hasBoard(state())).toBe(false);
  });

  it("the plan lists what is known, hides what is not and says what a way in needs", () => {
    const html = draw(ctx(state({ shape: HEIST }), "made"), createElement(BoardPanel, { onClose: () => {} }));
    expect(html).toContain("One guard after two.");
    expect(html).not.toContain("Hidden camera");
    expect(html).toContain("You need the Glass cutter.");
    expect(html.match(/aria-disabled="true"/g)).toHaveLength(1);
  });

  it("the time shows what was stopped, what happened and what comes next", () => {
    const html = draw(ctx(state({ shape: CLOCK }), "made"), createElement(BoardPanel, { onClose: () => {} }));
    for (const w of ["You stopped it", "It happened", "In 0:40"]) expect(html).toContain(w);
    expect(html).not.toContain("Start the day again");
    expect(draw(ctx(state({ shape: { ...CLOCK, mode: "loop" } }), "made"), createElement(BoardPanel, { onClose: () => {} }))).toContain("Start the day again");
    expect(clockLeft(CLOCK)).toBe(160);
    expect(momentAt(CLOCK, 90)).toBe(0.25);
  });

  it("the case pins each clue to who it points at or clears, and only lets you name somebody when you can", () => {
    const board = (shape: ShapeView) => draw(ctx(state({ shape }), "made"), createElement(BoardPanel, { onClose: () => {} }));
    expect(board(CASE)).toContain("Points to Joss Harrow");
    expect(board(CASE)).toContain("Clears Vera Lind");
    expect(board(CASE)).toContain("Pick the person you think did it.");
    expect(board({ ...CASE, here: false })).toContain("Go and say who did it.");
    const early = { ...CASE, ready: false, need: 4 };
    expect(cluesShort(early)).toBe(2);
    expect(board(early)).toContain("Find 2 more clues before you name somebody.");
    expect(board({ ...CASE, named: "b" })).toContain("You named Joss Harrow.");
  });

  it("the defence shows the pads, where they come from and what you can afford", () => {
    const html = draw(ctx(state({ shape: HOLD }), "made"), createElement(BoardPanel, { onClose: () => {} }));
    for (const w of ["Round <span", "They come from here", "Flood light", "Start round 2"]) expect(html).toContain(w);
    const menu = draw(ctx(state({ shape: HOLD }), "made"), createElement(BuildMenu));
    expect(menu).toContain("Build here");
    expect(menu.match(/aria-disabled="true"/g)).toHaveLength(1);
    expect(draw(ctx(state({ shape: { ...HOLD, at: "" } }), "made"), createElement(BuildMenu))).toBe("");
  });
});

describe("people, scars and endings", () => {
  it("lists who remembers what, strongest first, and leaves out who has no opinion", () => {
    expect(peopleShown(REGARD).map((r) => r.npc)).toEqual(["cole", "nell"]);
    const html = draw(ctx(state({ regard: REGARD }), "tactical"), createElement(BoardPanel, { onClose: () => {} }));
    expect(html).toContain("You brought back the keys.");
    expect(html).toContain("Hates you");
  });

  it("a notice of each kind gets from the game to the screen", () => {
    const start = state();
    const live = new HudStoreImpl(start);
    const sent: SimEvent[] = [
      { t: "remember", npc: "nell", name: "Nell", n: 2, because: "" }, { t: "scar", id: "s", region: spec.regions[0]!.id, kind: "burned", text: "" }, { t: "shape", what: "clue", id: "boots", text: "Wet boots" },
    ];
    live.publish(start, sent, true);
    expect(live.drainEvents()).toEqual(sent);
  });

  it("tells the player about each in one notice", () => {
    const said = (e: SimEvent): string => {
      const n = new Notices(() => 0);
      n.handle([e], spec);
      const shown = [...n.visible("major"), ...n.visible("minor")];
      expect(shown).toHaveLength(1);
      return `${shown[0]!.title} | ${shown[0]!.body ?? shown[0]!.sub ?? ""}`;
    };
    expect(said({ t: "remember", npc: "nell", name: "Nell", n: 2, because: "You brought back the keys." })).toBe("You brought back the keys. | Nell is on your side");
    expect(said({ t: "scar", id: "s", region: spec.regions[0]!.id, kind: "burned", text: "" })).toBe(`${spec.regions[0]!.name} | Burned`);
    expect(said({ t: "shape", what: "approach", id: "shaft", text: "The lift shaft is open." })).toBe("Your way in | The lift shaft is open.");
    expect(said({ t: "shape", what: "round", id: "2", text: "Attack 2 of 5 is coming." })).toBe("Attack 2 of 5 is coming. | ");
  });

  it("every kit's last screen says how it ended, why, and that it can end in other ways, without naming one", () => {
    const many = { ...spec, endings: [{ id: "mixed", title: "The wrong man" }, { id: "other", title: "The right man" }] } as unknown as GameSpec;
    for (const id of HUD_KIT_IDS) {
      const html = draw(ctx(state({ mode: "won", ending: ENDING }), id, "keyboard", many), createElement(EndScreen, { active: true, onRestart: () => {} }));
      for (const w of [ENDING.title, ...ENDING.why, OTHER_ENDINGS]) expect(html, id).toContain(w);
      expect(html, id).not.toContain("The right man");
      expect(draw(ctx(state({ mode: "won", ending: ENDING }), id), createElement(EndScreen, { active: true, onRestart: () => {} })), id).not.toContain(OTHER_ENDINGS);
    }
  });
});
