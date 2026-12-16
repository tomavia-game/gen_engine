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
import { Engine, search } from "../solver/search";
import { replaySoftlock, softlockPath } from "./solver-replay";

const load = () => parseSpec(JSON.parse(readFileSync(new URL("../solver/fixtures/detective-handin.json", import.meta.url), "utf8")));
const FIND_TICKET = { quest: "find_pearls", stage: 3 };

describe("replaying the solver's softlock path in the sim", () => {
  it("the old wrong claim (talk to Lucy holding the ticket) is played and the find stage passes", () => {
    const spec = load();
    expect(softlockPath(spec)).toBeNull();
    const root = search(buildModel(spec)).nodes[0]!;
    expect(root.s.count("pawn_ticket")).toBe(1);
    // The step as the solver takes it: the talk, then its closure (which does nothing more here).
    const e = new Engine(buildModel(spec));
    const after = e.talk(root.s.clone(), "lucy_crane").flatMap((x) => e.closure(x))[0]!;
    const r = replaySoftlock(spec, buildWorld(spec, 1), 1, FIND_TICKET, [root, { s: after, parent: 0, label: "talk to lucy_crane", succ: [] }]);
    expect(r.driven, r.note).toBe(true);
    expect(r.completed, r.note).toBe(true);
  }, 60_000);

  it("a real order-of-play softlock: played from the start's state it stays open; the solver's own path is not played at all, because the start's closure fires rules the replay does not force", () => {
    const spec = load();
    const q = spec.quests.find((x) => x.id === "find_pearls")!;
    q.stages = q.stages.filter((st) => !(st.objective.type === "deliver" && st.objective.ref === "pawn_ticket"));
    const own = replaySoftlock(spec, buildWorld(spec, 1), 1, FIND_TICKET);
    expect(own.steps).toEqual(["talk to lucy_crane"]);
    expect(own.driven).toBe(false);
    expect(own.note).toMatch(/^at the start its closure fires lantern_found/);
    const path = softlockPath(spec)!;
    const r = replaySoftlock(spec, buildWorld(spec, 1), 1, FIND_TICKET, path);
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
    expect(r.note).toMatch(/after "talk to lucy_crane" its closure reaches no state the path holds/);
  }, 60_000);

  it("a talk whose closure fires an enter_landmark rule that closes a gate: the claim stays an error", () => {
    // The reader's case: talking to Lucy opens the way to the Guest Wing (a flag gate on met_lucy); walking
    // onto Vera's Room there fires a rule that clears the flag and shuts the player out again. The solver's
    // eager closure walks onto it; the replay only talks, so the path cannot be played.
    const spec = load();
    const hall = spec.regions.find((r) => r.id === "front_hall")!;
    hall.connections = hall.connections.map((c) => (c.to === "guest_wing" ? { ...c, gate: { kind: "flag", ref: "met_lucy", n: 1 } } : c));
    spec.rules.push({ id: "shut_out", on: "enter_landmark", ref: "veras_room", n: 0, if: [], once: true, do: [{ do: "clear_flag", ref: "met_lucy", n: 0, at: "", text: "" }] } as unknown as typeof spec.rules[number]);
    const m = buildModel(spec);
    const root = search(m).nodes[0]!;
    expect(root.s.regions.has("guest_wing")).toBe(false);
    const e = new Engine(m);
    const after = e.talk(root.s.clone(), "lucy_crane").flatMap((x) => e.closure(x)).find((x) => x.regions.has("guest_wing"))!;
    expect(after).toBeDefined();
    const r = replaySoftlock(spec, buildWorld(spec, 1), 1, FIND_TICKET, [root, { s: after, parent: 0, label: "talk to lucy_crane", succ: [] }]);
    expect(r.driven).toBe(false);
    expect(r.note).toMatch(/its closure fires .*shut_out/);
  }, 60_000);
});
