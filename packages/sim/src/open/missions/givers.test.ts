/**
 * Reaching givers (#16): in an open world, E talks to the person the player is sent to,
 * and people win over a nearer sign; a vehicle delivered to a giver's door is moved off
 * the door once the player gets out.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Button, type GameSpec } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { run } from "../../testing";
import { live, openGame, openSpec, place, quest } from "../core/test-helpers";
import { setMissionDeps } from "./deps";
import { landmarkPoint } from "./places";

let driving: { id: number; ref: string; kind: string } | null = null;
let restore: (() => void) | null = null;
beforeEach(() => {
  driving = null;
  restore = setMissionDeps({ vehicle: () => driving, wanted: () => 0, seenBy: () => false });
});
afterEach(() => restore?.());

const CITY = "open_saltmarrow";

function game(mut?: (s: GameSpec) => void): Game {
  return openGame(openSpec(CITY, true, mut));
}

describe("E by a giver", () => {
  /** A sign half a tile from the player and a giver a full tile away. */
  function signBeside(g: Game): { npc: Entity; sign: Entity } {
    const npc = live(g).find((e) => e.kind === "npc" && e.active && e.alive)!;
    const sign = live(g).find((e) => e.kind === "object" && e.variant === "sign")!;
    expect(npc && sign).toBeTruthy();
    place(g, npc.x, npc.y + 1);
    sign.x = npc.x + 0.5;
    sign.y = npc.y + 1;
    return { npc, sign };
  }
  const press = (g: Game) => {
    run(g, 1, { buttons: Button.Interact });
    run(g, 2);
  };
  const withSign = (s: GameSpec) => {
    const n = s.npcs.find((x) => x.at)!;
    s.objects.push({ id: "notice", type: "sign", region: n.region, at: n.at, text: "Open late." } as GameSpec["objects"][number]);
  };

  it("talks to the person, not the nearer sign", () => {
    const g = game(withSign);
    const { npc } = signBeside(g);
    press(g);
    expect(g.state.mode).toBe("dialogue");
    expect(g.state.dialogue?.id).not.toBe("sign");
    expect(g.state.dialogue?.who).toBe(npc.ref);
  });

  it("a sign much nearer than any person still reads", () => {
    const g = game(withSign);
    const { npc, sign } = signBeside(g);
    place(g, sign.x, sign.y + 0.2);
    sign.y = g.player.y - 0.1;
    void npc;
    press(g);
    expect(g.state.dialogue?.id).toBe("sign");
  });
});

describe("E by the person the guide sends the player to", () => {
  it("is theirs even with another person standing much nearer (round B: the nearer one took E for two minutes)", () => {
    const g = game();
    const people = live(g).filter((e) => e.kind === "npc" && e.active && e.alive);
    const target = people[0]!;
    const other = people.find((e) => e !== target)!;
    expect(target && other).toBeTruthy();
    // The player a step from the target, the other person almost on top of the player.
    place(g, target.x, target.y + 1.1);
    other.x = g.player.x + 0.25;
    other.y = g.player.y;
    run(g, 2);
    const quests = g.d.state.quests as unknown as { state: string; target?: { entity: number; area: string } }[];
    quests.push({ ...(quests[0] ?? {}), state: "active", target: { entity: target.id, area: g.area.id } });
    run(g, 1, { buttons: Button.Interact });
    run(g, 2);
    expect(g.state.mode).toBe("dialogue");
    expect(g.state.dialogue?.who).toBe(target.ref);
  });
});

describe("a delivered vehicle", () => {
  it("moves off the giver's door once the player gets out", () => {
    const g = game((s) => {
      s.quests = [quest({
        id: "m", title: "Hot Van", desc: "Bring the van to Dix.", main: true, rewards: [],
        mission: { kind: "story", giver: "dix_halloran", reward: 1 },
        stages: [{ text: "Bring the van", objective: { type: "steal", ref: "courier_van", to: "dix_armory" }, begin: [{ do: "spawn_vehicle", ref: "courier_van", n: 1, at: "pier_four" }] }],
      })];
    });
    g.inject({ quests: { m: 0 } });
    run(g, 1);
    const van = live(g).find((e) => e.kind === "vehicle" && e.ref === "courier_van")!;
    expect(van).toBeTruthy();
    driving = { id: van.id, ref: "courier_van", kind: "heavy" };
    const door = landmarkPoint(g, "dix_armory")!;
    place(g, door.x, door.y);
    van.x = door.x;
    van.y = door.y;
    run(g, 3);
    expect(g.d.quests.find((q) => q.id === "m")!.state).toBe("done");
    // Still in it: it stays where it is.
    expect(Math.abs(van.x - door.x) + Math.abs(van.y - door.y)).toBeLessThan(0.01);
    driving = null;
    place(g, door.x + 2, door.y + 2);
    run(g, 2);
    const ex = g.area.exits.find((e) => e.toArea === "int_dix_armory")!;
    const cx = ex.rect.x + ex.rect.w / 2, cy = ex.rect.y + ex.rect.h / 2;
    expect(Math.hypot(van.x - cx, van.y - cy)).toBeGreaterThan(2);
    expect(Math.hypot(van.x - door.x, van.y - door.y)).toBeGreaterThan(2);
  });
});
