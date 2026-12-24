import { describe, expect, it } from "vitest";
import { Button, CAMERA, Flag, type GameSpec, type InputFrame } from "@gen/spec";
import { Game } from "../game";
import { playHash, stateHash } from "../testing";
import { inputs, openGame, openSpec } from "../open/core/test-helpers";
import { spawnEnemy, spawnNpc } from "../spawn";
import { aimDir } from "./aim";

const GOLDEN: Record<string, number> = { open_saltmarrow: 3052056358, open_sundered_vale: 416662979 };
const GOLDEN_PLAY: Record<string, number> = { open_saltmarrow: 1431547529, open_sundered_vale: 792779658 };

function replay(id: string, frame: (t: number) => InputFrame, ticks = 900): Game {
  const g = openGame(openSpec(id, true), {}, 3);
  for (let t = 0; t < ticks; t++) {
    g.step(frame(t));
    g.drainEvents();
  }
  return g;
}

const stream = (seed: number) => {
  const f = inputs(seed);
  return (t: number): InputFrame => {
    const a = f(t);
    return { ...a, aimX: 0, aimY: 0, buttons: a.buttons | (t % 97 === 0 ? Button.Interact : 0) };
  };
};

describe("look absent: the old behaviour exactly", () => {
  for (const id of Object.keys(GOLDEN)) {
    it(`${id}: a recorded stream ends in the recorded hash, with or without a look key`, () => {
      const plain = stateHash(replay(id, stream(7)));
      const s = stream(7);
      const keyed = stateHash(replay(id, (t) => ({ ...s(t), look: undefined })));
      expect(keyed).toBe(plain);
      expect(plain).toBe(GOLDEN[id]);
    });

    it(`${id}: the same stream ends in the recorded play, whatever the wording of the guide`, () => {
      expect(playHash(replay(id, stream(7)))).toBe(GOLDEN_PLAY[id]);
    });
  }
});

describe("look present", () => {
  const facingSpec = (aim: GameSpec["player"]["aim"]) => openSpec("open_sundered_vale", true, (s) => (s.player.aim = aim));

  it("the player faces the look heading while walking another way (strafe), in every aim mode", () => {
    for (const aim of ["facing", "twin_stick", "auto"] as const) {
      const g = openGame(facingSpec(aim), {}, 1);
      const look = Math.PI / 2;
      for (let t = 0; t < 30; t++) g.step({ moveX: 1, moveY: 0, aimX: 0, aimY: 0, buttons: 0, look });
      expect(g.player.dir).toBeCloseTo(look, 5);
      expect(g.player.vx).toBeGreaterThan(0.5);
      expect(aimDir(g, 6)).toBeCloseTo(look, 5);
    }
  });

  it("twin-stick aim from a stick or mouse gives way to the look heading", () => {
    const g = openGame(facingSpec("twin_stick"), {}, 1);
    g.step({ moveX: 0, moveY: 0, aimX: 1, aimY: 0, buttons: 0, look: Math.PI });
    expect(aimDir(g, 6)).toBeCloseTo(Math.PI, 5);
  });

  it("a hostile just off the crosshair is aimed at (aim assist inside CAMERA.assist)", () => {
    const g = openGame(facingSpec("facing"), {}, 1);
    g.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0, look: 0 });
    const p = g.player;
    const off = CAMERA.assist * 0.6;
    const e = spawnEnemy(g, g.spec.enemies[0]!.id, p.x + Math.cos(off) * 4, p.y + Math.sin(off) * 4, false);
    if (!e) throw new Error("spawned");
    g.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0, look: 0 });
    expect(aimDir(g, 8)).toBeCloseTo(Math.atan2(e.y - p.y, e.x - p.x), 3);
  });

  it("interact prefers what is in front over something nearer behind", () => {
    const g = openGame(openSpec("open_saltmarrow", true), {}, 1);
    g.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 });
    const p = g.player;
    const ref = g.spec.npcs[0]!.id;
    const a = spawnNpc(g, ref, p.x - 1, p.y);
    const b = spawnNpc(g, ref, p.x + 1.6, p.y);
    if (!a || !b) throw new Error("spawned");
    const pick = (look?: number) => {
      g.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0, ...(look === undefined ? {} : { look }) });
      return (g.state.entities as Game["player"][]).find((e) => e.flags & Flag.Interactable)?.id;
    };
    expect(pick()).toBe(a.id);
    expect(pick(0)).toBe(b.id);
    expect(pick(Math.PI)).toBe(a.id);
  });

  it("a replay with look is deterministic", () => {
    const withLook = () => {
      const s = stream(11);
      return (t: number): InputFrame => ({ ...s(t), look: ((t % 360) * Math.PI) / 180 });
    };
    for (const id of Object.keys(GOLDEN)) expect(stateHash(replay(id, withLook(), 600))).toBe(stateHash(replay(id, withLook(), 600)));
  });
});
