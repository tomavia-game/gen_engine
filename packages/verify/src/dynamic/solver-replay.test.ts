/**
 * The solver's softlock path played in the sim (round B's detective hotel, 2026-12-14).
 * - The claim the solver made before it modelled early hand-ins: from the start, talk to Lucy Crane
 *   holding the Pawn Ticket. Played in the sim, she is handed the ticket for the later "show it to
 *   Lucy" stage and the find stage passes: the claim is outranked.
 * - A real softlock: without that later stage nothing is owed to Lucy, her conversation takes the
 *   ticket, and the find stage stays open: the claim stands.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { buildModel } from "../solver/model";
import { search } from "../solver/search";
import { replaySoftlock, softlockPath } from "./solver-replay";

const load = () => parseSpec(JSON.parse(readFileSync(new URL("../solver/fixtures/detective-handin.json", import.meta.url), "utf8")));
const FIND_TICKET = { quest: "find_pearls", stage: 3 };

describe("replaying the solver's softlock path in the sim", () => {
  it("the old wrong claim (talk to Lucy holding the ticket) is played and the find stage passes", () => {
    const spec = load();
    expect(softlockPath(spec)).toBeNull();
    const root = search(buildModel(spec)).nodes[0]!;
    expect(root.s.count("pawn_ticket")).toBe(1);
    const after = root.s.clone();
    after.items.set("pawn_ticket", 0);
    const r = replaySoftlock(spec, buildWorld(spec, 1), 1, FIND_TICKET, [root, { s: after, parent: 0, label: "talk to lucy_crane", succ: [] }]);
    expect(r.driven, r.note).toBe(true);
    expect(r.completed, r.note).toBe(true);
  }, 60_000);

  it("a real order-of-play softlock is played and the stage stays open, so the claim stands", () => {
    const spec = load();
    const q = spec.quests.find((x) => x.id === "find_pearls")!;
    q.stages = q.stages.filter((st) => !(st.objective.type === "deliver" && st.objective.ref === "pawn_ticket"));
    const r = replaySoftlock(spec, buildWorld(spec, 1), 1, FIND_TICKET);
    expect(r.steps).toEqual(["talk to lucy_crane"]);
    expect(r.driven, r.note).toBe(true);
    expect(r.completed, r.note).toBe(false);
  }, 60_000);

  it("a step it cannot play leaves the claim standing", () => {
    const spec = load();
    const root = search(buildModel(spec)).nodes[0]!;
    const r = replaySoftlock(spec, buildWorld(spec, 1), 1, FIND_TICKET, [root, { s: root.s.clone(), parent: 0, label: "defeat boss night_porter", succ: [] }]);
    expect(r.driven).toBe(false);
  }, 60_000);

  it("1b: a path whose closure took an item on the way (an event the replay does not force) is not played, so the claim stands", () => {
    const spec = load();
    const root = search(buildModel(spec)).nodes[0]!;
    expect(root.s.count("lantern")).toBe(1);
    // After talking to Lucy the solver's state has lost the lantern: nothing in the talk takes it, so an
    // event of the closure did (as a landmark rule that takes an item would).
    const after = root.s.clone();
    after.items.set("lantern", 0);
    const r = replaySoftlock(spec, buildWorld(spec, 1), 1, FIND_TICKET, [root, { s: after, parent: 0, label: "talk to lucy_crane", succ: [] }]);
    expect(r.driven).toBe(false);
    expect(r.note).toMatch(/loses lantern on the way/);
  }, 60_000);
});
