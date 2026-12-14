/**
 * The stage rule (acts.ts): a mission stage asks for its act after it begins. Each case is one
 * a round A game shipped with: a talk to someone already talked to, a reach of a place already
 * seen, and an escape from the law begun with stars on and nobody in sight all passed in the
 * tick the stage began. Regional quests, quests without `mission` and stages saved before the
 * rule keep the whole-game memory.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Button, type Action, type GameSpec } from "@gen/spec";
import type { Game } from "../../game";
import { ACTION_IMPLS } from "../../logic";
import { run } from "../../testing";
import { live, openGame, openSpec, place, quest } from "../core/test-helpers";
import { missions } from "./data";
import { setMissionDeps } from "./deps";
import { landmarkPoint } from "./places";

let wanted = 0;
let seen = false;
let restore: (() => void) | null = null;
let savedWanted: ((g: Game, a: Action) => void) | undefined;

beforeEach(() => {
  wanted = 0;
  seen = false;
  restore = setMissionDeps({ vehicle: () => null, wanted: () => wanted, seenBy: () => seen });
  savedWanted = ACTION_IMPLS.add_wanted;
  ACTION_IMPLS.add_wanted = (_g, a) => void (wanted += a.n);
});

afterEach(() => {
  restore?.();
  if (savedWanted) ACTION_IMPLS.add_wanted = savedWanted;
  else delete ACTION_IMPLS.add_wanted;
});

const CITY = "open_saltmarrow";

function game(quests: Record<string, unknown>[], mut?: (s: GameSpec) => void): Game {
  return openGame(openSpec(CITY, true, (s) => {
    s.quests = quests.map((q) => quest(q));
    mut?.(s);
  }));
}

const mission = (id: string, stages: Record<string, unknown>[]) => ({
  id, title: "Test Job", desc: "A job for the test.", main: true, stages, mission: { kind: "story", giver: "rook_tamsin", reward: 1 },
});

const qstate = (g: Game, id: string) => g.d.quests.find((q) => q.id === id)!;
const view = (g: Game, id: string) => g.state.quests.find((q) => q.id === id)!;

function start(g: Game, id: string): void {
  g.inject({ quests: { [id]: 0 } });
  run(g, 1);
}

/** Walk up to Benny at the depot and talk to him (he has no dialogue or shop: he nods). */
function talkToBenny(g: Game): void {
  const sp = g.area.spawns.find((s) => s.kind === "npc" && s.ref === "benny_quill")!;
  place(g, sp.x + 0.8, sp.y);
  run(g, 60);
  // He may have stepped about since the world placed him: stand by where he is now.
  const b = live(g).find((e) => e.kind === "npc" && e.ref === "benny_quill")!;
  expect(b).toBeDefined();
  place(g, b.x + 0.8, b.y);
  run(g, 2);
  run(g, 1, { buttons: Button.Interact });
  run(g, 2);
}

const far = (g: Game) => {
  const gz = landmarkPoint(g, "glass_plaza")!;
  place(g, gz.x, gz.y);
};

describe("talk in a mission stage", () => {
  it("someone talked to before the stage began must be talked to again", () => {
    const g = game([mission("m", [{ text: "x", objective: { type: "talk", ref: "benny_quill" } }])]);
    talkToBenny(g);
    expect(g.d.talked).toContain("benny_quill");
    far(g);
    run(g, 2);
    start(g, "m");
    run(g, 30);
    expect(qstate(g, "m").state).toBe("active");
    // The guide still sends the player to him.
    expect(view(g, "m").instruction).toMatch(/Benny Quill/);
    expect(view(g, "m").target).not.toBeNull();
    talkToBenny(g);
    expect(qstate(g, "m").state).toBe("done");
  });

  it("a talk that completes one stage does not complete a second stage with the same person", () => {
    const g = game([mission("m", [
      { text: "x", objective: { type: "talk", ref: "benny_quill" } },
      { text: "y", objective: { type: "talk", ref: "benny_quill" } },
    ])]);
    start(g, "m");
    talkToBenny(g);
    expect(qstate(g, "m")).toMatchObject({ state: "active", stage: 1 });
    talkToBenny(g);
    expect(qstate(g, "m").state).toBe("done");
  });

  it("a quest without mission metadata keeps the old rule", () => {
    const g = game([{ id: "q", title: "Plain", desc: "A plain quest.", main: true, stages: [{ text: "x", objective: { type: "talk", ref: "benny_quill" } }] }]);
    talkToBenny(g);
    far(g);
    start(g, "q");
    run(g, 2);
    expect(qstate(g, "q").state).toBe("done");
  });

  it("a stage saved before the rule (no mark on its record) plays to the old rule", () => {
    const g = game([mission("m", [{ text: "x", objective: { type: "talk", ref: "benny_quill" } }, { text: "y", objective: { type: "talk", ref: "benny_quill" } }])]);
    start(g, "m");
    talkToBenny(g);
    expect(qstate(g, "m").stage).toBe(1);
    // A save of an engine without the rule: the record has no mark.
    const save = JSON.parse(g.save()) as { ow: { missions: { stages: Record<string, { c: Record<string, number> }> } } };
    const rec = save.ow?.missions?.stages?.m;
    expect(rec).toBeDefined();
    delete rec!.c.since;
    const h = game([mission("m", [{ text: "x", objective: { type: "talk", ref: "benny_quill" } }, { text: "y", objective: { type: "talk", ref: "benny_quill" } }])]);
    h.load(JSON.stringify(save));
    expect(missions(h).stages.m?.c.since).toBeUndefined();
    run(h, 2);
    expect(qstate(h, "m").state).toBe("done");
  });
});

describe("reach in a mission stage", () => {
  it("a place seen before the stage began counts only once the player is there again", () => {
    const g = game([mission("m", [{ text: "x", objective: { type: "reach", ref: "palm_gazebo" } }])]);
    const gz = landmarkPoint(g, "palm_gazebo")!;
    place(g, gz.x, gz.y);
    run(g, 20);
    expect(g.d.landmarksSeen).toContain("palm_gazebo");
    far(g);
    run(g, 2);
    start(g, "m");
    run(g, 30);
    expect(qstate(g, "m").state).toBe("active");
    expect(view(g, "m").instruction).toMatch(/Palm Gazebo/);
    expect(view(g, "m").target).toMatchObject({ area: gz.area });
    place(g, gz.x, gz.y);
    run(g, 2);
    expect(qstate(g, "m").state).toBe("done");
  });

  it("standing there when the stage begins counts", () => {
    const g = game([mission("m", [{ text: "x", objective: { type: "reach", ref: "palm_gazebo" } }])]);
    const gz = landmarkPoint(g, "palm_gazebo")!;
    place(g, gz.x, gz.y);
    start(g, "m");
    run(g, 2);
    expect(qstate(g, "m").state).toBe("done");
  });

  it("a district counts while the player is in it", () => {
    const g = game([mission("m", [{ text: "x", objective: { type: "reach", ref: "palm_heights" } }])]);
    far(g);
    start(g, "m");
    run(g, 5);
    expect(qstate(g, "m").state).toBe("active");
    const gz = landmarkPoint(g, "palm_gazebo")!;
    place(g, gz.x, gz.y);
    run(g, 2);
    expect(qstate(g, "m").state).toBe("done");
  });
});

describe("escape in a mission stage", () => {
  it("from the law, named as a faction: stars on and nobody in sight is not an escape", () => {
    const g = game([mission("m", [{ text: "x", objective: { type: "escape", ref: "harbor_watch", n: 1 }, begin: [{ do: "add_wanted", n: 3 }] }])]);
    start(g, "m");
    expect(wanted).toBe(3);
    run(g, 30);
    expect(qstate(g, "m").state).toBe("active");
    expect(view(g, "m").instruction).toBe("Lose the Harbor Watch: get out of sight and leave the search circle.");
    wanted = 0;
    run(g, 2);
    expect(qstate(g, "m").state).toBe("done");
  });

  it("from a gang: out of its sight is enough, stars or not", () => {
    const g = game([mission("m", [{ text: "x", objective: { type: "escape", ref: "nightjar" } }])]);
    wanted = 2;
    seen = true;
    start(g, "m");
    run(g, 10);
    expect(qstate(g, "m").state).toBe("active");
    seen = false;
    run(g, 2);
    expect(qstate(g, "m").state).toBe("done");
  });
});

describe("escort in a mission stage", () => {
  it("someone who already stands at the destination is reached when the player gets there too, not when the stage begins", () => {
    // Ines's own place is Larkspur House: an escort there passed at once (Milestone 2, "Escort Tam Ashby to Mags' Bar").
    const g = game([mission("m", [{ text: "x", objective: { type: "escort", ref: "ines_larkspur", to: "larkspur_house" } }])]);
    far(g);
    run(g, 2);
    start(g, "m");
    run(g, 30);
    expect(qstate(g, "m").state).toBe("active");
    const ines = live(g).find((e) => e.kind === "npc" && e.ref === "ines_larkspur");
    expect(ines).toBeDefined();
    place(g, ines!.x + 1, ines!.y);
    run(g, 5);
    expect(qstate(g, "m").state).toBe("done");
  });
});
