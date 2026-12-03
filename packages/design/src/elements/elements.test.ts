import { describe, expect, it } from "vitest";
import { ENEMY_ARCHETYPES, available } from "@gen/spec";
import { GENRES } from "../genre_ids";
import { findProtectedNames } from "../names";
import { BEHAVIOR_ELEMENTS, MINION_REF, behaviorElementById, elementForPrompt, selectBehaviorElements, validateBehaviorElement, validateLibrary, type BehaviorElement } from "./index";

type S = BehaviorElement["behavior"]["states"][number];
const step = (d: string, n = 0, ref = "", text = "") => ({ do: d, n, ref, text }) as S["enter"][number];
const tr = (to: string, when: string, n = 0) => ({ to, when, n, ref: "" }) as S["transitions"][number];

/** A sound element for the validator tests (not part of the library). */
const sample = (over: Partial<BehaviorElement> = {}): BehaviorElement => ({
  id: "test_skirmisher",
  kind: "behavior",
  title: "Skirmisher",
  summary: "Keeps its distance and shoots, then rushes in when hurt. Close the gap while it aims and hit it before it rushes.",
  archetypes: ["shooter", "chaser"],
  views: ["side", "top"],
  tags: ["ranged"],
  needs: [],
  behavior: {
    id: "test_skirmisher",
    states: [
      { id: "wait", enter: [step("stop")], tick: [], every: 1, transitions: [tr("shoot", "player_near", 8)] },
      { id: "shoot", enter: [step("move_away_from_player", 0.8)], tick: [step("shoot_at_player", 1)], every: 2, transitions: [tr("rush", "hp_below", 50)] },
      { id: "rush", enter: [step("say", 0, "", "It charges at you!"), step("move_toward_player", 1.3)], tick: [], every: 1, transitions: [] },
    ],
  },
  ...over,
});

describe("committed behaviour elements", () => {
  it("are all structurally sound with unique ids", () => {
    expect(validateLibrary(BEHAVIOR_ELEMENTS)).toEqual([]);
  });

  it("speak plainly and never name an existing game", () => {
    for (const e of BEHAVIOR_ELEMENTS) {
      const says = e.behavior.states.flatMap((s) => [...s.enter, ...s.tick]).map((x) => x.text).join("\n");
      expect(findProtectedNames([e.title, e.summary, says, elementForPrompt(e)].join("\n")), e.id).toEqual([]);
    }
  });

  it("tag genres only with real genre ids and name only enabled archetypes", () => {
    const arch = new Set<string>(available(ENEMY_ARCHETYPES));
    for (const e of BEHAVIOR_ELEMENTS) {
      for (const a of e.archetypes) expect(arch.has(a), `${e.id}: ${a}`).toBe(true);
      for (const t of e.tags) if (t.includes("_")) expect(GENRES as readonly string[], `${e.id}: ${t}`).toContain(t);
    }
  });
});

describe("validateBehaviorElement", () => {
  it("accepts a sound element", () => {
    expect(validateBehaviorElement(sample())).toEqual([]);
  });

  const bad: [string, (e: BehaviorElement) => void, RegExp][] = [
    ["a missing transition target", (e) => (e.behavior.states[0]!.transitions[0]!.to = "nowhere"), /no state "nowhere"/],
    ["an unreachable state", (e) => e.behavior.states.push({ id: "lost", enter: [], tick: [], every: 1, transitions: [] }), /"lost" can never be reached/],
    ["a permanent shield", (e) => e.behavior.states[2]!.enter.push(step("become_invulnerable")), /never vulnerable again|shielded or hidden for good/],
    ["a shield left only by hits", (e) => {
      e.behavior.states[1]!.enter.push(step("become_invulnerable"));
      e.behavior.states[2]!.enter.push(step("become_vulnerable"));
    }, /left only by hits/],
    ["an undeclared minion", (e) => e.behavior.states[2]!.enter.push(step("spawn_minion", 1, MINION_REF)), /does not declare the need/],
    ["a minion ref that is not the placeholder", (e) => {
      e.needs = ["minion"];
      e.behavior.states[2]!.enter.push(step("spawn_minion", 1, "rat"));
    }, /ref must be "\$minion"/],
    ["a global flag", (e) => e.behavior.states[2]!.enter.push(step("set_flag", 0, "angry")), /may not use set_flag/],
    ["a speed far above the archetype's", (e) => (e.behavior.states[2]!.enter[1]!.n = 4), /n must be 0.3 to 1.6/],
    ["rapid fire", (e) => (e.behavior.states[1]!.every = 0.5), /attacks on a tick faster/],
    ["an always loop", (e) => {
      e.behavior.states[1]!.transitions = [tr("rush", "always")];
      e.behavior.states[2]!.transitions = [tr("shoot", "always")];
    }, /loop/],
    ["a line said every tick", (e) => e.behavior.states[1]!.tick.push(step("say", 0, "", "Again!")), /say only on enter/],
    ["a protected name", (e) => (e.summary = "Moves like Pac-Man around the maze and shoots when you come close to it."), /names/],
    ["engine words in a line", (e) => (e.behavior.states[2]!.enter[0]!.text = "Entering state rush"), /engine words/],
    ["light reading without the dark tag", (e) => e.behavior.states[0]!.transitions.push(tr("rush", "in_dark")), /tagged "dark"/],
    ["a behaviour id that differs", (e) => (e.behavior.id = "other"), /must equal the element id/],
    ["an unknown archetype", (e) => (e.archetypes = ["dragon" as never]), /unknown archetype/],
  ];
  for (const [what, mut, re] of bad) {
    it(`rejects ${what}`, () => {
      const e = structuredClone(sample());
      mut(e);
      expect(validateBehaviorElement(e).join("\n")).toMatch(re);
    });
  }

  it("rejects duplicate ids across a library", () => {
    expect(validateLibrary([sample(), sample()]).join("\n")).toMatch(/duplicate id/);
  });
});

describe("selectBehaviorElements", () => {
  const lib: BehaviorElement[] = [
    sample({ id: "a_side", views: ["side"], archetypes: ["walker"], tags: ["ambush"] }),
    sample({ id: "b_both", archetypes: ["walker", "chaser"], tags: ["ranged", "dungeon_crawler"] }),
    sample({ id: "c_top", views: ["top"], archetypes: ["shooter"], tags: ["dark"] }),
    sample({ id: "d_minion", archetypes: ["walker"], tags: ["swarm"], needs: ["minion"] }),
  ];

  it("never offers an element for the other view or for archetypes the game lacks", () => {
    expect(selectBehaviorElements({ view: "top", archetypes: ["walker"], genres: [], tags: [] }, 9, lib).map((e) => e.id)).toEqual(["b_both", "d_minion"]);
    expect(selectBehaviorElements({ view: "side", archetypes: ["shooter"], genres: [], tags: [] }, 9, lib)).toEqual([]);
  });

  it("ranks archetype fit, then genre and tags, and keeps library order on ties", () => {
    const q = { view: "side" as const, archetypes: ["walker", "chaser"], genres: ["dungeon_crawler"], tags: [] };
    expect(selectBehaviorElements(q, 9, lib).map((e) => e.id)).toEqual(["b_both", "a_side", "d_minion"]);
    expect(selectBehaviorElements({ ...q, tags: ["swarm"] }, 2, lib).map((e) => e.id)).toEqual(["b_both", "d_minion"]);
  });

  it("skips elements that need a minion when the game has none to give", () => {
    expect(selectBehaviorElements({ view: "side", archetypes: ["walker"], genres: [], tags: [], minion: false }, 9, lib).map((e) => e.id)).not.toContain("d_minion");
  });

  it("offers an element that reads light only to a dark game", () => {
    const dark = sample({ id: "e_dark", archetypes: ["walker"], tags: ["dark"] });
    dark.behavior.states[0]!.transitions.push(tr("rush", "in_dark"));
    const q = { view: "side" as const, archetypes: ["walker"], genres: [], tags: [] as string[] };
    expect(selectBehaviorElements(q, 9, [dark])).toEqual([]);
    expect(selectBehaviorElements({ ...q, tags: ["dark"] }, 9, [dark]).map((e) => e.id)).toEqual(["e_dark"]);
  });

  it("is deterministic over the committed library", () => {
    for (const view of ["side", "top"] as const) {
      const q = { view, archetypes: available(ENEMY_ARCHETYPES), genres: ["action_platformer"], tags: ["dark"] };
      const a = selectBehaviorElements(q, 6).map((e) => e.id);
      expect(selectBehaviorElements(q, 6).map((e) => e.id)).toEqual(a);
      for (const id of a) expect(behaviorElementById(id)!.views).toContain(view);
    }
  });

  it("writes a prompt line with id, summary and archetypes", () => {
    const line = elementForPrompt(lib[3]!);
    expect(line).toContain("d_minion");
    expect(line).toContain("Goes on: walker.");
    expect(line).toMatch(/Needs a minion/);
  });
});
