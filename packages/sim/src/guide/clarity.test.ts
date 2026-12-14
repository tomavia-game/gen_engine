/**
 * K1 clarity in the guide: long mission chains, `how`, `progress` and `after`, the
 * tracked mission, and the `how` registry covering every objective type and gate kind an
 * open world can use.
 */
import { describe, expect, it } from "vitest";
import { GATE_KINDS, OBJECTIVES, available, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { Game } from "../game";
import { run } from "../testing";
import { openGame, openSpec, quest } from "../open/core/test-helpers";
import { asciiWorld } from "../testing";
import { HOW_GUIDES } from "./registry";
import "../open/register";

const CITY = "open_saltmarrow";
const VALE = "open_sundered_vale";

const guide = (g: Game) => g.state.guide!;

/** Saltmarrow with `n` story missions chained one after another, all from Rook, ending in a finale. */
function chain(n: number): GameSpec {
  return openSpec(CITY, true, (s) => {
    s.quests = [];
    for (let i = 0; i < n; i++) {
      s.quests.push(quest({
        id: `m${i}`, title: `Job ${i + 1}`, desc: "", main: true,
        stages: [{ text: "x", objective: { type: "drive", to: "palm_gazebo" } }],
        mission: { kind: i === n - 1 ? "finale" : "story", giver: "rook_tamsin", reward: 1, requires: i ? [{ kind: "quest", ref: `m${i - 1}` }] : [] },
      }));
    }
  });
}

describe("long story chains", () => {
  for (const n of [3, 7, 12, 30]) {
    it(`a chain of ${n} missions points at the next giver, never the win text`, () => {
      const g = openGame(chain(n));
      run(g, 1);
      expect(guide(g)).toMatchObject({ instruction: "Talk to Rook at Rook's Garage in the Old Quarter.", reason: "Rook offers Job 1." });
      // Half way along the chain the guide names the next one.
      const half = Math.floor(n / 2);
      for (let i = 0; i < half; i++) g.d.quests.find((q) => q.id === `m${i}`)!.state = "done";
      g.d.guideDirty = true;
      run(g, 1);
      expect(guide(g).reason).toBe(`Rook offers Job ${half + 1}.`);
    });
  }
});

describe("how, progress and after", () => {
  it("free roam: how says the control, after says what the mission's first step will be", () => {
    const g = openGame(openSpec(CITY));
    run(g, 1);
    const gd = guide(g);
    expect(gd.instruction).toBe("Talk to Rook at Rook's Garage in the Old Quarter.");
    expect(gd.how).toBe("Walk up to Rook and press {interact}.");
    expect(gd.after).toHaveLength(1);
    expect(gd.after![0]).toMatch(/^Wheels of Your Own: /);
  });

  it("during a stage: the objective's how, and the next stage or the end of the mission after it", () => {
    const spec = openSpec(CITY, true, (s) => {
      s.quests = [quest({
        id: "job", title: "Test Job", desc: "", main: true,
        stages: [
          { text: "x", objective: { type: "drive", to: "palm_gazebo" } },
          { text: "y", objective: { type: "talk", ref: "rook_tamsin" } },
        ],
        mission: { kind: "story", giver: "rook_tamsin", reward: 1 },
      })];
    });
    const g = openGame(spec);
    g.inject({ quests: { job: 0 } });
    run(g, 1);
    const gd = guide(g);
    // On foot the step is the ride itself (the player's scooter at home), and the reason names the drive.
    expect(gd.instruction).toMatch(/^Get on the Scooter /);
    expect(gd.reason).toMatch(/^The drive to Palm Gazebo .* needs a vehicle\.$/);
    expect(gd.how).toMatch(/\{interact\}/);
    // After the detour comes the stage itself.
    expect(gd.after).toEqual(["Drive to Palm Gazebo in Palm Heights. Get in a vehicle first."]);
    g.inject({ quests: { job: 1 } });
    run(g, 1);
    expect(guide(g).after).toEqual(["That finishes Test Job."]);
  });

  it("on the last step of the mission before the finale, says where the finale is taken (issue #152)", () => {
    const spec = openSpec(CITY, true, (s) => {
      s.quests = [
        quest({ id: "job", title: "Test Job", desc: "", main: true, stages: [{ text: "y", objective: { type: "talk", ref: "rook_tamsin" } }], mission: { kind: "story", giver: "rook_tamsin", reward: 1 } }),
        quest({ id: "end", title: "Last Job", desc: "", main: true, stages: [{ text: "z", objective: { type: "drive", to: "palm_gazebo" } }], mission: { kind: "finale", giver: "dix_halloran", reward: 1, requires: [{ kind: "quest", ref: "job", n: 1 }] } }),
      ];
    });
    const g = openGame(spec);
    g.inject({ quests: { job: 0 } });
    run(g, 1);
    const after = guide(g).after ?? [];
    expect(after[0]).toBe("That finishes Test Job.");
    expect(after[1]).toMatch(/^Last Job: Talk to Dix at Dix.s Armo.+\.$/);
  });

  it("a counted stage carries a live count", () => {
    const spec = openSpec(VALE, true, (s) => {
      s.quests = [quest({
        id: "wood", title: "Wood", desc: "", main: true,
        stages: [{ text: "x", objective: { type: "gather", ref: s.blocks!.find((b) => b.kind === "tree")!.drops[0]!.item, n: 6 } }],
        mission: { kind: "story", giver: "", at: s.open!.home, reward: 1 },
      })];
    });
    const g = openGame(spec);
    g.inject({ quests: { wood: 0 } });
    run(g, 1);
    expect(guide(g).progress).toEqual({ n: 0, of: 6 });
    expect(guide(g).how).toMatch(/\{attack\}/);
  });

  it("regional games get none of the open-world extras", () => {
    const spec = structuredClone(FIXTURES.top_lanternfox!);
    const g = new Game({ spec, world: asciiWorld({ view: "top", map: "#####\n#.P.#\n#####" }), seed: 1, autostart: true });
    run(g, 2);
    const gd = g.state.guide;
    if (gd) {
      expect(gd.how).toBeUndefined();
      expect(gd.after).toBeUndefined();
      expect(gd.progress).toBeUndefined();
    }
  });
});

describe("tracking", () => {
  it("track makes an available mission the one the guide follows; \"\" returns to the story", () => {
    const g = openGame(openSpec(CITY));
    g.d.quests.find((q) => q.id === "m1_wheels")!.state = "done";
    g.d.quests.find((q) => q.id === "m2_hot_cargo")!.state = "done";
    g.d.guideDirty = true;
    run(g, 1);
    const story = guide(g).instruction;
    const side = g.spec.quests.find((q) => q.mission?.kind === "side" && q.mission.giver === "captain_marrow")!;
    run(g, 1, { ui: { type: "track", quest: side.id } });
    expect(guide(g).instruction).toMatch(/^Talk to Captain Marrow/);
    expect(guide(g).reason).toBe(`Captain Marrow offers ${side.title}.`);
    run(g, 1, { ui: { type: "track", quest: "" } });
    expect(guide(g).instruction).toBe(story);
  });

  it("a mission that cannot be offered is not tracked", () => {
    const g = openGame(openSpec(CITY));
    run(g, 1);
    const before = guide(g).instruction;
    run(g, 1, { ui: { type: "track", quest: "m6_finale" } });
    expect(guide(g).instruction).toBe(before);
  });
});

describe("the how registry", () => {
  it("has a line for every objective type and gate kind an open world can use", () => {
    const missing: string[] = [];
    for (const id of available(OBJECTIVES, "top")) if (!HOW_GUIDES[id]) missing.push(id);
    for (const id of available(GATE_KINDS, "top")) if (!HOW_GUIDES[`gate:${id}`]) missing.push(`gate:${id}`);
    expect(missing).toEqual([]);
  });

  it("says how an object is used by what it is: a press, a walk onto it, or blows", () => {
    const g = openGame(openSpec(CITY));
    const how = (ref: string) => HOW_GUIDES.activate!({ g, o: { type: "activate", ref, to: "", n: 1 }, name: "", driving: false });
    expect(how("switch")).toMatch(/press \{interact\}/);
    expect(how("checkpoint")).toMatch(/^Walk onto it/);
    expect(how("pressure_plate")).toMatch(/^Walk onto it/);
    expect(how("breakable")).toMatch(/\{attack\}.*until it breaks/);
    // By the object's own type when the stage names an object id.
    const some = g.spec.objects.find((x) => x.type === "breakable" || x.type === "pylon");
    if (some) expect(how(some.id)).toMatch(/until it breaks/);
  });

  it("says a gated door opens by itself, with the key's name, and a plain door takes a press", () => {
    const spec = openSpec(CITY);
    const key = spec.items.find((i) => i.kind === "key") ?? spec.items[0]!;
    const base = { name: "Vault Door", look: { tags: "" }, region: spec.regions[0]!.id, at: "", item: "", flag: "", text: "", hidden: false };
    spec.objects.push({ ...base, id: "vault_door", type: "door", gate: { kind: "key", ref: key.id, n: 1 } } as (typeof spec.objects)[number]);
    spec.objects.push({ ...base, id: "flag_door", type: "door", gate: { kind: "flag", ref: "lever", n: 1 } } as (typeof spec.objects)[number]);
    spec.objects.push({ ...base, id: "shed_door", type: "door" } as (typeof spec.objects)[number]);
    const g = openGame(spec);
    const how = (ref: string) => HOW_GUIDES.activate!({ g, o: { type: "activate", ref, to: "", n: 1 }, name: "", driving: false });
    expect(how("vault_door")).toBe(`Walk up to it with the ${key.name}. It opens by itself.`);
    expect(how("flag_door")).toMatch(/^Walk up to it\. It opens by itself/);
    expect(how("shed_door")).toMatch(/press \{interact\}/);
  });

  it("names the control with a token in every line that asks for a button press", () => {
    const g = openGame(openSpec(CITY));
    for (const [key, fn] of Object.entries(HOW_GUIDES)) {
      const text = fn({ g, name: "Rook", driving: false });
      if (/\bpress\b/i.test(text)) expect(text, key).toMatch(/\{[a-z_]+\}/);
      expect(text, key).not.toMatch(/undefined|\[object/);
    }
  });
});
