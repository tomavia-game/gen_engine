/**
 * A hidden pickup stays hidden until a reveal (the detective case of 2026-12-14: the First Draft, a clue Kit's
 * conversation reveals, lay in plain sight from the start, so a player could skip the questioning and hold the
 * item that turned Kit's conversation to its "found" line for good).
 */
import { describe, expect, it } from "vitest";
import type { Spawn } from "@gen/spec";
import type { Entity } from "../entity";
import { ACTION_IMPLS } from "../logic";
import { run } from "../testing";
import { bareSpec, game, world } from "../test-utils";

const ROOM = `
  ##############################
  #............................#
  #...P........................#
  #............................#
  ##############################`;

describe("hidden pickups", () => {
  function setup() {
    const spec = bareSpec("top");
    const item = spec.items[0]!.id;
    spec.objects.push({ id: "draft_pickup", type: "pickup", name: "Draft", region: "marsh_road", at: "", item, flag: "", text: "", hidden: true });
    const sp: Spawn = { uid: "o9", kind: "object", ref: "draft_pickup", x: 10.5, y: 2.5, props: { item, hidden: true } };
    const g = game(spec, world({ map: ROOM, spawns: [sp] }, "top"));
    return { g, item };
  }
  const pickups = (g: ReturnType<typeof setup>["g"], item: string) => (g.state.entities as Entity[]).filter((e) => e.kind === "pickup" && e.ref === item && e.alive);

  it("is not there to pick up before its reveal, and is after it", () => {
    const { g, item } = setup();
    expect(pickups(g, item)).toEqual([]);
    ACTION_IMPLS.reveal!(g, { do: "reveal", ref: "draft_pickup", n: 0, at: "", text: "" });
    run(g, 2);
    const [p] = pickups(g, item);
    expect(p).toBeDefined();
    expect(Math.abs(p!.x - 10.5) + Math.abs(p!.y - 2.5)).toBeLessThan(0.01);
  });
});
