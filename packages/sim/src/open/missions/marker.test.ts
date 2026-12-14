/**
 * The job marker (issue #156): Flag.Offering, which the renderers turn into the "!" over a person of an open
 * world, is on exactly the people with a mission to offer now: not on a companion without missions, not on a
 * giver whose next mission is still locked or who has nothing left, and on nobody while a mission runs.
 */
import { describe, expect, it } from "vitest";
import { Flag, type GameSpec } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { run } from "../../testing";
import { live, openGame, openSpec, place, quest } from "../core/test-helpers";
import { life } from "../life/data";
import { offersAt } from "./offers";

const job = (id: string, giver: string, requires: { kind: string; ref: string; n: number }[] = []) =>
  quest({ id, title: `Job ${id}`, desc: "A job.", main: false, stages: [{ text: "x", objective: { type: "drive", to: "palm_gazebo" } }], mission: { kind: "side", giver, reward: 1, requires } });

function game(mut?: (s: GameSpec) => void): Game {
  return openGame(openSpec("open_saltmarrow", true, (s) => {
    // Rook offers a job now; Dix's job waits on Rook's; Ines (a companion) gives none.
    s.quests = [job("rooks", "rook_tamsin"), job("dixs", "dix_halloran", [{ kind: "quest", ref: "rooks", n: 1 }])];
    s.open!.life = { talk: true, rob: false, events: 0, eventKinds: [], companions: [{ npc: "ines_larkspur", role: "fighter", weapon: "", after: "" }] };
    mut?.(s);
  }));
}

const people = (g: Game) => live(g).filter((e) => e.kind === "npc");
const offering = (e: Entity) => (e.flags & Flag.Offering) !== 0;

/** Every person carries the marker exactly when they offer a mission now. */
function agrees(g: Game): void {
  for (const e of people(g)) expect(offering(e), e.ref).toBe(offersAt(g, e.ref).length > 0);
}

describe("the job marker (issue #156)", () => {
  it("is on a giver with a mission available, not on a giver whose mission is locked", () => {
    const g = game();
    run(g, 2);
    const rook = people(g).find((e) => e.ref === "rook_tamsin")!;
    const dix = people(g).find((e) => e.ref === "dix_halloran")!;
    expect(offering(rook)).toBe(true);
    expect(offering(dix)).toBe(false);
    agrees(g);
  });

  it("is never on a following companion with no missions", () => {
    const g = game();
    g.inject({ companions: ["ines_larkspur"] });
    run(g, 2);
    const ines = g.get(life(g).comps[0]!.id)!;
    expect(ines.flags & Flag.Ally).toBeTruthy();
    place(g, ines.x + 1, ines.y);
    run(g, 2);
    expect(offering(ines)).toBe(false);
    agrees(g);
  });

  it("leaves a giver once their last mission is done, and is on nobody while a mission runs", () => {
    const g = game((s) => (s.quests = [job("rooks", "rook_tamsin")]));
    run(g, 2);
    g.inject({ quests: { rooks: 0 } });
    run(g, 2);
    for (const e of people(g)) expect(offering(e)).toBe(false);
    const q = g.d.quests.find((x) => x.id === "rooks")!;
    q.state = "done";
    run(g, 2);
    expect(offering(people(g).find((e) => e.ref === "rook_tamsin")!)).toBe(false);
    agrees(g);
  });
});
