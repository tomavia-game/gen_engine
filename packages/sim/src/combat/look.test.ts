/**
 * F1 (docs/FLESHOUT.md): `InputFrame.look`, the heading of a chase or first-person camera.
 *
 * - Absent, the sim is byte for byte what it was: a recorded input stream on both open
 *   reference games ends in a state hash recorded before the look code existed, and the
 *   same stream with `look: undefined` written into every frame ends in the same hash.
 * - Present, the player faces and aims along it in every aim mode (movement strafes),
 *   interact prefers what is in front, and a replay with look is deterministic.
 */
import { describe, expect, it } from "vitest";
import { Button, CAMERA, Flag, type GameSpec, type InputFrame } from "@gen/spec";
import { Game } from "../game";
import { stateHash } from "../testing";
import { inputs, openGame, openSpec } from "../open/core/test-helpers";
import { spawnEnemy, spawnNpc } from "../spawn";
import { aimDir } from "./aim";

/**
 * The hash this stream ends in. First recorded before `look` was read anywhere in the sim, which
 * proved the look code changes nothing when the key is absent; recorded again when the other
 * docs/FLESHOUT.md systems (tutorial, stealth, life and the rest) joined the open-world state, and
 * for the city when the prompt began to show only what the Interact press goes to (a car and a person
 * both in reach: one of them is flagged, not both), and again for the city when hostile spawns moved out past
 * every camera's view (core/safety.ts hostileClear: an ambient enemy no longer appears 30 to 32 tiles away),
 * and again for the city when the driving model changed (front-loaded thrust, speed-sensitive steering, glancing
 * wall contacts and spins from off-centre hits: the stream's traffic drives differently; stream C, driving),
 * and for the survival game when the mechanics parity round (sim/src/parity) changed its numbers: slower
 * hunger, an earlier dusk warning, stronger tools from tier 3 and the top-view soft lock.
 * and again for the city when the person the guide sends the player to began to take every Interact press in
 * reach and a given vehicle to park clear of doorways (stream C, study round B).
 * and again for the city when a gun began to arrive loaded (#130: the stream's starting gun has rounds now).
 * and for the city when the to-do list stopped saying a job named for its place twice ("Start Gull Cabs at Gull Cabs",
 * issue #76: only that line's text changed, checked by recording with the old todo.ts; alone it gives 694517520).
 * The city value is that one again (694517520) since the vehicle speed floor and the doorway parking ship off
 * (they are rules of simulation version 3 now, which this fixture does not carry): without them this tree records exactly the to-do line's value,
 * so the Interact rule and the loaded gun, which stay on, do not move this stream. With the floor at 1.5 and the
 * parking at 2 it records 2875241135. The boss body rule (a game's meta.sim 2; these specs have none) does not move either hash.
 * A change here means the open-world simulation changed: record it again on purpose.
 */
const GOLDEN: Record<string, number> = { open_saltmarrow: 694517520, open_sundered_vale: 2864712925 };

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
      // Moving east while facing south: the walk did not turn the player.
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
    // One npc a tile behind (west), another 1.6 tiles in front (east).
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
