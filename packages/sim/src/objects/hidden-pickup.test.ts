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
  function setup(revealedBySomething = true) {
    const spec = bareSpec("top");
    // A conversation or rule that reveals it (here a rule on a flag nobody sets; the test reveals by hand).
    if (revealedBySomething) spec.rules.push({ id: "show_draft", on: "flag_set", ref: "never", n: 0, if: [], once: true, do: [{ do: "reveal", ref: "draft_pickup", n: 0, at: "", text: "" }] });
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

  it("one that nothing reveals lies in the open from the start, as it always did", () => {
    const { g, item } = setup(false);
    expect(pickups(g, item).length).toBe(1);
  });
});
