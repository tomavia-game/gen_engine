/** G2: the open-world controls around the prompt stack: option keys, jump context, sneak toggle, Back. */
import { describe, expect, it } from "vitest";
import { Button, type EntityView, type GameSpec, type OpenView, type SimState } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { InputSource } from "../contracts";
import { entity, testState } from "../audio/testkit";
import { InputCore } from "./core";
import { readPads, type PadLike } from "./gamepad";
import { readFrame, type FrameContext } from "./camera";
import { Pad } from "./bindings";
import { openControlGroups } from "./reference";
import { relevantButtons } from "./relevance";
import { touchLayout } from "./touch";

const city = OPEN_FIXTURES.open_saltmarrow!;
const explorer: GameSpec = { ...city, open: { ...city.open!, explore: { ...(city.open!.explore ?? {}) } as never, life: { talk: true } as never } };

function state(open: Partial<OpenView> = {}, entities: EntityView[] = [entity({})], abilities: string[] = []): SimState {
  const s = testState({ entities, open: { markers: [], recipes: [], ...open } as unknown as OpenView });
  s.player.inventory = {};
  s.player.abilities = abilities;
  return s;
}
function pad(pressed: number[] = []): PadLike {
  return { connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i), value: pressed.includes(i) ? 1 : 0 })) };
}
const renderer: FrameContext["renderer"] = { view: () => ({ yaw: 0 }), screenToWorld: (x, y) => ({ x, y }) };
const core = () => new InputCore({ view: "top", twinStick: false, profile: "open" });
const frame = (c: InputCore, spec: GameSpec, s: SimState) => readFrame(c as unknown as InputSource, { renderer, state: s, spec });

const ped = { entity: 7, name: "Office worker", acts: [{ id: "talk", label: "Talk" }, { id: "rob", label: "Rob" }] };
const climb = { prompt: "climb", what: "the ladder", level: 0 };

describe("option keys", () => {
  it("T sends the stack's first option, and nothing when there is none", () => {
    const c = core();
    c.keyDown("KeyT");
    expect(frame(c, city, state({ nearby: ped } as never, [entity({}), entity({ id: 7, kind: "ped" })])).ui).toEqual({ type: "act", act: "rob" });
    c.keyUp("KeyT");
    c.keyDown("KeyT");
    expect(frame(c, city, state()).ui).toBeUndefined();
  });

  it("X on a pad is the option while one is shown on foot, and Attack otherwise", () => {
    const c = core();
    const s = state({ nearby: ped } as never, [entity({}), entity({ id: 7, kind: "ped" })]);
    frame(c, city, s); // sets the prompt context for the next pad read
    c.padUpdate(readPads([pad([Pad.X])], "top", "open"), 0);
    const f = frame(c, city, s);
    expect(f.ui).toEqual({ type: "act", act: "rob" });
    expect(f.buttons & Button.Attack).toBe(0);
    const d = core();
    frame(d, city, state());
    d.padUpdate(readPads([pad([Pad.X])], "top", "open"), 0);
    expect(frame(d, city, state()).buttons & Button.Attack).toBeTruthy();
  });
});

describe("jump", () => {
  it("Space and B jump while the prompt offers a climb, and dash otherwise", () => {
    const c = core();
    const s = state({ explore: climb } as never);
    frame(c, explorer, s);
    c.keyDown("Space");
    const f = frame(c, explorer, s);
    expect(f.buttons & Button.Jump).toBeTruthy();
    expect(f.buttons & Button.Dash).toBe(0);
    const d = core();
    frame(d, explorer, state());
    d.keyDown("Space");
    expect(frame(d, explorer, state()).buttons & Button.Dash).toBeTruthy();
    const p = core();
    frame(p, explorer, s);
    p.padUpdate(readPads([pad([Pad.B])], "top", "open"), 0);
    expect(frame(p, explorer, s).buttons & Button.Jump).toBeTruthy();
  });

  it("G jumps on foot in a game with climbing, and does nothing in one without", () => {
    const c = core();
    c.keyDown("KeyG");
    expect(frame(c, explorer, state()).buttons & Button.Jump).toBeTruthy();
    const d = core();
    d.keyDown("KeyG");
    expect(frame(d, { ...city, open: { ...city.open!, explore: undefined } }, state()).buttons & Button.Jump).toBe(0);
  });
});

describe("sneak", () => {
  it("Q and the left stick click toggle it, and getting in a vehicle ends it", () => {
    const c = core();
    c.keyDown("KeyQ");
    expect(c.sneaking).toBe(true);
    expect(frame(c, city, state()).buttons & Button.Sneak).toBeTruthy();
    c.keyUp("KeyQ");
    c.padUpdate(readPads([pad([Pad.LS])], "top", "open"), 0);
    expect(c.sneaking).toBe(false);
    c.padUpdate(readPads([pad()], "top", "open"), 10);
    c.padUpdate(readPads([pad([Pad.LS])], "top", "open"), 20);
    expect(c.sneaking).toBe(true);
    c.setDriving(true);
    expect(c.sneaking).toBe(false);
  });
});

describe("touch and help list", () => {
  it("shows Sneak with the ability, View in the top row, and Jump among the classic buttons", () => {
    const s = state({}, [entity({})], ["sneak"]);
    const layout = touchLayout(s, explorer);
    expect(layout.buttons.find((b) => b.id === "sneak")?.intent).toBe("sneak");
    expect(layout.top.map((t) => t.id)).toContain("view");
    expect(touchLayout(state(), explorer).buttons.find((b) => b.id === "sneak")).toBeUndefined();
    const bits = relevantButtons(explorer, s.player);
    expect(bits & Button.Jump).toBeTruthy();
    expect(bits & Button.Sneak).toBeTruthy();
  });

  it("keeps the foot extras clear of each other and of the classic slots, twin-stick or not", () => {
    const s = state({ arsenal: { weapons: ["a", "b"] } } as never, [entity({})], ["sneak"]);
    for (const spec of [explorer, { ...explorer, player: { ...explorer.player, aim: "twin_stick" } } as GameSpec]) {
      const at = touchLayout(s, spec).buttons.map((b) => b.at);
      expect(at).toHaveLength(3);
      const twin = spec.player.aim === "twin_stick";
      const classic: [number, number][] = twin
        ? [[2.8, 12.6], [7.4, 11.6], [11.9, 10.4], [15.9, 8.4], [17.0, 3.6]]
        : [[3.0, 10.2], [7.9, 8.6], [12.6, 7.0], [15.3, 2.9], [17.2, 8.2]];
      const all = [...at, ...classic];
      for (let i = 0; i < at.length; i++) {
        for (let j = 0; j < all.length; j++) if (i !== j) expect(Math.hypot(all[i]![0] - all[j]![0], all[i]![1] - all[j]![1])).toBeGreaterThan(3.9);
      }
    }
  });

  it("lists jump, sneak and the prompt choices only when the game has them", () => {
    const s = state({}, [entity({})], ["sneak"]);
    const rows = (spec: GameSpec, bits: number) => openControlGroups(spec, s, "keyboard", "top", bits, false).find((g) => g.title === "On foot")!.rows.map((r) => r.action);
    const full = rows(explorer, relevantButtons(explorer, s.player));
    expect(full).toEqual(expect.arrayContaining(["jump", "sneak", "option", "option2"]));
    const bare: GameSpec = { ...city, jobs: [], properties: [], open: { ...city.open!, explore: undefined, life: undefined } };
    const none = rows(bare, relevantButtons(bare, state().player));
    expect(none).not.toContain("jump");
    expect(none).not.toContain("sneak");
    expect(none).not.toContain("option");
  });
});
