/** A player's controls per game in the browser, on top of the game's own (player/controls.ts). */
import { describe, expect, it } from "vitest";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { ControlsSpec, GameSpec, ResolvedControls } from "@gen/spec";
import { PlayerControls, controlsKey, fitPlayerControls, type ControlsStorage } from "./controls";

const side: GameSpec = FIXTURES.side_emberwake!;
const city: GameSpec = OPEN_FIXTURES.open_saltmarrow!;

function memory(): ControlsStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
}

describe("player controls", () => {
  it("keys the store per game, like the browser save", () => {
    expect(controlsKey(side, "abc")).toBe("gx.controls:gen:save:abc");
    expect(controlsKey(side, "abc")).not.toBe(controlsKey(side, "abd"));
    expect(controlsKey(side)).not.toBe(controlsKey(city));
  });

  it("stores a clean change, applies it, notifies, and loads it in the next run", () => {
    const storage = memory();
    const applied: ResolvedControls[] = [];
    const pc = new PlayerControls({ spec: side, gameId: "g1", storage, apply: (r) => applied.push(r) });
    pc.apply();
    expect(applied[0]!.keyboard.jump).toEqual(["Space"]);
    let told = 0;
    const off = pc.choice.subscribe(() => told++);
    expect(pc.choice.set({ keyboard: { jump: ["KeyZ"] } })).toEqual([]);
    expect(told).toBe(1);
    expect(applied[1]!.keyboard.jump).toEqual(["KeyZ"]);
    expect(pc.choice.resolved().keyboard.jump).toEqual(["KeyZ"]);
    expect(JSON.parse(storage.map.get(controlsKey(side, "g1"))!)).toEqual({ keyboard: { jump: ["KeyZ"] } });
    off();
    pc.choice.set({});
    expect(told).toBe(1);
    expect(storage.map.has(controlsKey(side, "g1"))).toBe(false);

    pc.choice.set({ keyboard: { jump: ["KeyZ"] } });
    const next = new PlayerControls({ spec: side, gameId: "g1", storage });
    expect(next.choice.player()).toEqual({ keyboard: { jump: ["KeyZ"] } });
    // Another game keeps its own.
    expect(new PlayerControls({ spec: side, gameId: "g2", storage }).choice.player()).toEqual({});
  });

  it("refuses a set with issues and changes nothing", () => {
    const storage = memory();
    const pc = new PlayerControls({ spec: side, storage });
    const issues = pc.choice.set({ keyboard: { jump: ["KeyJ"] } });
    expect(issues.map((i) => i.code)).toContain("conflict");
    expect(pc.choice.player()).toEqual({});
    expect(storage.map.size).toBe(0);
    // Checked on top of the game's own: the game moved attack to Z, so Z is taken.
    const game: GameSpec = { ...side, controls: { keyboard: { attack: ["KeyZ", "Mouse0"] } } };
    const g = new PlayerControls({ spec: game, storage });
    expect(g.choice.set({ keyboard: { jump: ["KeyZ"] } }).map((i) => i.code)).toContain("conflict");
    expect(g.choice.set({ keyboard: { jump: ["KeyJ"] } })).toEqual([]);
  });

  it("fits a stale or conflicting stored value, dropping the player's entries and never the game's", () => {
    const storage = memory();
    const game: GameSpec = { ...side, controls: { keyboard: { attack: ["KeyZ", "Mouse0"] } } };
    // Stored before the creator moved attack to Z: the player's jump on Z now clashes.
    storage.setItem(controlsKey(game, "g"), JSON.stringify({ keyboard: { jump: ["KeyZ"], item: ["KeyO"], reload: ["KeyR"] }, gamepad: { bogus: ["A"] } }));
    const pc = new PlayerControls({ spec: game, gameId: "g", storage });
    expect(pc.choice.game()).toEqual({ keyboard: { attack: ["KeyZ", "Mouse0"] } });
    // jump dropped (conflict), reload dropped (not a side-view action), bogus dropped; item kept.
    expect(pc.choice.player()).toEqual({ keyboard: { item: ["KeyO"] } });
    expect(pc.choice.resolved().keyboard.attack).toEqual(["KeyZ", "Mouse0"]);
    // Garbage in storage means no changes.
    storage.setItem(controlsKey(game, "h"), "{not json");
    expect(new PlayerControls({ spec: game, gameId: "h", storage }).choice.player()).toEqual({});
    storage.setItem(controlsKey(game, "i"), JSON.stringify({ keyboard: "nope" }));
    expect(new PlayerControls({ spec: game, gameId: "i", storage }).choice.player()).toEqual({});
  });

  it("lets a player put back a default the game changed", () => {
    const game: ControlsSpec = { keyboard: { jump: ["KeyZ"] }, touch: { stick: "right" } };
    expect(fitPlayerControls("side", game, { keyboard: { jump: ["Space"] }, touch: { stick: "left" } })).toEqual({ keyboard: { jump: ["Space"] }, touch: { stick: "left" } });
    // ...and an entry equal to the game's says nothing.
    expect(fitPlayerControls("side", game, { keyboard: { jump: ["KeyZ"] } })).toEqual({});
    const pc = new PlayerControls({ spec: { ...side, controls: game }, storage: null });
    expect(pc.choice.set({ keyboard: { jump: ["Space"] } })).toEqual([]);
    expect(pc.choice.resolved().keyboard.jump).toEqual(["Space"]);
    expect(pc.choice.resolved().touch.stick).toBe("right");
  });

  it("drops a game's bindings the kind does not have (an open world's keys on a side-view game)", () => {
    const pc = new PlayerControls({ spec: { ...side, controls: { keyboard: { reload: ["KeyT"], jump: ["KeyZ"] } } }, storage: null });
    expect(pc.choice.game()).toEqual({ keyboard: { jump: ["KeyZ"] } });
  });

  it("works with storage blocked: the change lasts for the session", () => {
    const blocked: ControlsStorage = {
      getItem: () => { throw new Error("blocked"); },
      setItem: () => { throw new Error("blocked"); },
      removeItem: () => { throw new Error("blocked"); },
    };
    const pc = new PlayerControls({ spec: city, storage: blocked });
    expect(pc.choice.set({ keyboard: { interact: ["KeyO"] } })).toEqual([]);
    expect(pc.choice.resolved().keyboard.interact).toEqual(["KeyO"]);
  });

  it("offers saveAsGame only to the creator, with the game's and the player's together, sparse", async () => {
    expect(new PlayerControls({ spec: city, storage: null }).choice.saveAsGame).toBeUndefined();
    const sent: ControlsSpec[] = [];
    const pc = new PlayerControls({
      spec: { ...city, controls: { keyboard: { map: ["KeyN"] } } },
      storage: null,
      onSaveControls: async (c) => {
        sent.push(c);
        return { ok: true, message: "Saved." };
      },
    });
    pc.choice.set({ keyboard: { interact: ["KeyO"], reload: ["KeyR"] }, touch: { size: "large" } });
    expect(await pc.choice.saveAsGame!()).toEqual({ ok: true, message: "Saved." });
    expect(sent).toEqual([{ keyboard: { map: ["KeyN"], interact: ["KeyO"] }, touch: { size: "large" } }]);
  });

  it("summarises which actions changed, without keys, and delegates capture", () => {
    let asked = "";
    const pc = new PlayerControls({
      spec: { ...side, controls: { gamepad: { dash: ["RB"], secondary: ["B"] } } },
      storage: null,
      capture: (d) => {
        asked = d;
        return () => {};
      },
    });
    pc.choice.set({ keyboard: { jump: ["KeyZ"] } });
    expect(pc.summary()).toEqual({
      kind: "side",
      game: { keyboard: [], gamepad: ["secondary", "dash"], touch: false },
      player: { keyboard: ["jump"], gamepad: [], touch: false },
    });
    pc.choice.capture("gamepad", () => {});
    expect(asked).toBe("gamepad");
  });
});
