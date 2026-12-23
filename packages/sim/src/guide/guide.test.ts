/**
 * Wayfinding: instruction sentences for every objective type, quest targets in
 * and out of the current area, the guide working back through every gate kind
 * and item source, engine-written hints, and determinism.
 */
import { describe, expect, it } from "vitest";
import { Button, OBJECTIVES, Quest, available, type GameSpec, type Objective, type Room, type SimEvent, type Spawn } from "@gen/spec";
import { openSpec } from "../open/core/test-helpers";
import { openTestWorld } from "../open/core/testworld";
import { cityAdditions } from "../open/city/test-helpers";
import { setMissionDeps } from "../open/missions/deps";
import { FIXTURES } from "@gen/spec/fixtures";
import type { Entity } from "../entity";
import { Game } from "../game";
import { asciiWorld, run, stateHash } from "../testing";
import { bareSpec } from "../test-utils";
import { giveItem } from "../logic/items";
import { NAG_SECONDS } from "./index";
import { mineCell } from "../open/survival/mining";
import { worldCellsOf } from "../open/survival/layer";
import { indefinite, inPlace, plural } from "./words";

/* ------------------------------------------------------------- helpers */

const ROOM = `
  ######################
  #....................#
  #....................#
  #..P.................#
  #....................#
  #....................#
  ######################`;

type Gate = { kind: string; ref: string; n: number };
const sp = (uid: string, kind: Spawn["kind"], ref: string, x: number, y: number, extra: Partial<Spawn> = {}): Spawn => ({ uid, kind, ref, x: x + 0.5, y: y + 0.5, ...extra });
const ob = (uid: string, type: string, x: number, y: number, props: Spawn["props"] = {}): Spawn => sp(uid, "object", uid, x, y, { objectType: type, props });

interface Setup {
  objective?: Partial<Objective> & { type: Objective["type"] };
  /** Spawns in Lowmarsh Village (where the player starts) and on the Marsh Road (east of it). */
  here?: Spawn[];
  there?: Spawn[];
  /** Gate on the exit from the village to the road. */
  gate?: Gate;
  anchorsHere?: Record<string, { x: number; y: number }>;
  anchorsThere?: Record<string, { x: number; y: number }>;
  mut?: (s: GameSpec) => void;
  /** Lowmarsh's map and rooms (default ROOM, no rooms). */
  map?: string;
  rooms?: Room[];
}

const stage = (objective: Partial<Objective> & { type: Objective["type"] }) => ({ text: "Model text", objective: { ref: "", to: "", n: 1, ...objective }, then: [] });

function setup(o: Setup): Game {
  const spec = bareSpec("top", (s) => {
    s.items.push(
      { id: "lost_page", name: "Lost Page", kind: "quest", look: { tags: "page" }, desc: "", ref: "", n: 0 },
      { id: "rat_tail", name: "Rat Tail", kind: "collectible", look: { tags: "tail" }, desc: "", ref: "", n: 0 },
      { id: "snorkel", name: "Reed Snorkel", kind: "ability", look: { tags: "snorkel" }, desc: "", ref: "swim", n: 0 },
    );
    if (o.objective) s.quests = [{ id: "main", title: "The Route", desc: "", main: true, auto: true, stages: [stage(o.objective)], rewards: [], next: "" }];
    o.mut?.(s);
  });
  const world = asciiWorld({
    start: "lowmarsh",
    areas: {
      lowmarsh: {
        view: "top", map: o.map ?? ROOM, rooms: o.rooms, spawns: o.here ?? [], anchors: o.anchorsHere,
        exits: [{ id: "east", rect: { x: 20, y: 1, w: 1, h: 5 }, toArea: "marsh_road", toAnchor: "from:lowmarsh", gate: o.gate }],
      },
      marsh_road: {
        view: "top", map: ROOM, spawns: o.there ?? [], anchors: { "from:lowmarsh": { x: 2.5, y: 3.5 }, ...o.anchorsThere },
        exits: [{ id: "west", rect: { x: 0, y: 1, w: 1, h: 5 }, toArea: "lowmarsh", toAnchor: "from:marsh_road" }],
      },
    },
  });
  const g = new Game({ spec, world, seed: 1, autostart: true });
  run(g, 1);
  return g;
}

const quest = (g: Game) => g.state.quests.find((q) => q.id === "main")!;
const guide = (g: Game) => g.state.guide!;
const FEN = sp("fen", "npc", "baker_fen", 8, 3);
const SEDGE = sp("sedge", "npc", "hermit_sedge", 10, 3);

/* ----------------------------------------------------------- the words */

describe("words", () => {
  it("plurals, articles and places read as English", () => {
    expect(plural("Lost Page")).toBe("Lost Pages");
    expect(plural("Letter for Fen")).toBe("Letters for Fen");
    expect(plural("Heart Berry")).toBe("Heart Berries");
    expect(plural("Ember Boots")).toBe("Ember Boots");
    expect(plural("Moth")).toBe("Moths");
    expect(plural("Ice Wolf")).toBe("Ice Wolves");
    expect(indefinite("Ember Shard")).toBe("an Ember Shard");
    expect(indefinite("Marsh Slime")).toBe("a Marsh Slime");
    expect(indefinite("Stamps")).toBe("Stamps");
    expect(inPlace("The Marsh Road")).toBe("on the Marsh Road");
    expect(inPlace("Lowmarsh Village")).toBe("in Lowmarsh Village");
    expect(inPlace("Beacon Summit")).toBe("at Beacon Summit");
    expect(inPlace("The Mill Cellars")).toBe("in the Mill Cellars");
  });
});

/* -------------------------------------------- one sentence per objective */

describe("instructions", () => {
  const cases: Record<string, () => { g: Game; text: string | RegExp; label?: string }> = {
    talk: () => ({ g: setup({ objective: { type: "talk", ref: "baker_fen" }, here: [FEN], anchorsHere: { bakery: { x: 9, y: 3.5 } } }), text: "Talk to Fen at Fen's Bakery in Lowmarsh Village.", label: "Fen" }),
    deliver: () => ({
      g: setup({ objective: { type: "deliver", ref: "lost_page", to: "baker_fen", n: 3 }, here: [FEN], mut: (s) => (s.player.items = [{ item: "lost_page", n: 3 }]) }),
      text: "Bring 3 Lost Pages to Fen in Lowmarsh Village (0 of 3).", label: "Fen",
    }),
    collect: () => ({
      g: setup({ objective: { type: "collect", ref: "lost_page", n: 3 }, here: [sp("p1", "pickup", "lost_page", 6, 2), sp("p2", "pickup", "lost_page", 7, 2), sp("p3", "pickup", "lost_page", 8, 2)] }),
      text: "Collect 3 Lost Pages in Lowmarsh Village (0 of 3).", label: "the Lost Page",
    }),
    defeat: () => ({ g: setup({ objective: { type: "defeat", ref: "the_unread" }, there: [sp("b", "boss", "the_unread", 12, 3)] }), text: "Defeat the Unread on the Marsh Road. Take the east exit from Lowmarsh Village.", label: "the way to the Marsh Road" }),
    // A boss who is also a character is a person: no "the" (#92, "Defeat the Victor Krall").
    "defeat a person": () => ({
      g: setup({
        objective: { type: "defeat", ref: "the_unread" }, there: [sp("b", "boss", "the_unread", 12, 3)],
        mut: (s) => {
          s.bosses.find((b) => b.id === "the_unread")!.name = "Victor Krall";
          s.npcs.push({ ...structuredClone(s.npcs[0]!), id: "the_unread", name: "Victor Krall" });
        },
      }),
      text: "Defeat Victor Krall on the Marsh Road. Take the east exit from Lowmarsh Village.", label: "the way to the Marsh Road",
    }),
    activate: () => ({
      g: setup({
        objective: { type: "activate", ref: "reading_lantern" }, here: [sp("t", "object", "reading_lantern", 9, 3)],
        mut: (s) => s.objects.push({ id: "reading_lantern", type: "torch", name: "Reading Room lantern", region: "lowmarsh", at: "", item: "", flag: "lit", text: "", hidden: false }),
      }),
      text: "Light the Reading Room lantern in Lowmarsh Village.", label: "the Reading Room lantern",
    }),
    survive: () => ({ g: setup({ objective: { type: "survive", n: 60 } }), text: "Survive for 60 seconds." }),
    reach: () => ({ g: setup({ objective: { type: "reach", ref: "old_mill" }, anchorsThere: { old_mill: { x: 19, y: 1.5 } } }), text: "Reach the Old Mill in the northeast of the Marsh Road. Take the east exit from Lowmarsh Village.", label: "the way to the Marsh Road" }),
    choice: () => ({ g: setup({ objective: { type: "choice", ref: "chose_doubt" }, here: [SEDGE] }), text: "Talk to Sedge in Lowmarsh Village and choose \"Maybe some letters shouldn't arrive.\"", label: "Sedge" }),
    defend: () => ({
      g: setup({
        objective: { type: "defend", ref: "lamp_post", n: 30 }, here: [sp("lp", "object", "lamp_post", 9, 3)],
        mut: (s) => s.objects.push({ id: "lamp_post", type: "pylon", name: "Lamp Post", region: "lowmarsh", at: "", item: "", flag: "", text: "", hidden: false }),
      }),
      text: "Protect the Lamp Post in Lowmarsh Village for 30 seconds.", label: "the Lamp Post",
    }),
    clear: () => ({
      g: setup({ objective: { type: "clear", ref: "lowmarsh" }, here: [sp("r1", "enemy", "mill_rat", 15, 1), sp("r2", "enemy", "mill_rat", 16, 5)], mut: (s) => (s.regions[0]!.enemies = [{ enemy: "mill_rat", weight: 1 }]) }),
      text: "Defeat every enemy in Lowmarsh Village (2 left).", label: "a Mill Rat",
    }),
  };

  // Open-world objectives, on the hand-built open world of a reference game.
  const open = (fixture: string, objective: Partial<Objective> & { type: Objective["type"] }, extra: Record<string, unknown> = {}, at?: string, dy = 1) => {
    const spec = openSpec(fixture, true, (s) => {
      s.quests = [Quest.parse({ id: "main", title: "The Job", main: true, auto: true, stages: [{ text: "Model text", objective, ...extra }] })];
    });
    const world = openTestWorld(spec, 1);
    if (at) {
      const a = world.areas.open!;
      const p = a.anchors[at]!;
      a.anchors.start = { x: p.x + 2, y: p.y + dy };
    }
    // Stand-ins for S3: a wanted level to lose.
    const restore = setMissionDeps({ wanted: () => 2 });
    const g = new Game({ spec, world, seed: 1, autostart: true });
    run(g, 1);
    restore();
    return g;
  };
  Object.assign(cases, {
    escape: () => ({ g: open("open_saltmarrow", { type: "escape", n: 1 }), text: "Lose the Harbor Watch: get out of sight and leave the search circle." }),
    chase: () => ({
      g: open("open_saltmarrow", { type: "chase", ref: "syndicate_driver", to: "lighthouse_point" }, { begin: [{ do: "spawn_enemy", ref: "syndicate_driver", n: 1, at: "glass_plaza" }] }, "glass_plaza"),
      text: "Take down the Syndicate Driver before they reach Lighthouse Point in Harbor Row.", label: "the Syndicate Driver",
    }),
    race: () => ({ g: open("open_saltmarrow", { type: "race", ref: "race_line", to: "lighthouse_point", n: 3 }, {}, "race_line", 12), text: "Race to checkpoint 1 of 3.", label: "checkpoint 1" }),
    escort: () => ({ g: open("open_saltmarrow", { type: "escort", ref: "ines_larkspur", to: "gull_hall" }, {}, "larkspur_house"), text: "Take Ines Larkspur to Gull Hall in Harbor Row.", label: "Gull Hall" }),
    steal: () => ({
      g: open("open_saltmarrow", { type: "steal", ref: "courier_van", to: "rooks_garage" }, { begin: [{ do: "spawn_vehicle", ref: "courier_van", n: 1, at: "pier_four" }] }),
      text: "Steal the Courier Van at Pier Four in Harbor Row.", label: "the Courier Van",
    }),
    destroy: () => ({ g: open("open_saltmarrow", { type: "destroy", ref: "relay_box", n: 3 }, {}, "relay_yard"), text: "Smash 3 Relay Boxes at Relay Yard in the Cinder Yards (0 of 3).", label: "the Relay Box" }),
    gather: () => ({ g: open("open_sundered_vale", { type: "gather", ref: "oak_log", n: 3 }), text: "Chop 3 Oak Logs in Greenhollow.", label: "Greenhollow" }),
    craft: () => ({ g: open("open_sundered_vale", { type: "craft", ref: "stone_pick" }), text: "Make a Stone Pick at a Workbench. You need 3 more Stone.", label: "Fennick's Clearing" }),
    build: () => ({ g: open("open_sundered_vale", { type: "build", ref: "plank_wall", n: 10 }), text: "Place 10 Plank Walls at Fennick's Clearing.", label: "Fennick's Clearing" }),
    drive: () => ({ g: open("open_saltmarrow", { type: "drive", to: "palm_gazebo" }), text: "Drive to Palm Gazebo in Palm Heights. Get in a vehicle first.", label: "Palm Gazebo" }),
    tail: () => ({ g: open("open_saltmarrow", { type: "tail", ref: "ines_larkspur", to: "palm_gazebo" }, {}, "larkspur_house", 10), text: "Follow Ines Larkspur to Palm Gazebo in Palm Heights without being seen.", label: "Ines Larkspur" }),
  });

  // C1 city depth (packages/sim/src/open/city): a side job and a property on the city fixture.
  const city = (objective: Partial<Objective> & { type: Objective["type"] }) => {
    const spec = openSpec("open_saltmarrow", true, (s) => {
      cityAdditions(s);
      s.quests = [Quest.parse({ id: "main", title: "The Job", main: true, auto: true, stages: [{ text: "Model text", objective }] })];
    });
    const g = new Game({ spec, world: openTestWorld(spec, 1), seed: 1, autostart: true });
    run(g, 1);
    return g;
  };
  Object.assign(cases, {
    job: () => ({ g: city({ type: "job", ref: "cab_fares", n: 3 }), text: "Go to Gull Cabs in the Old Quarter to start Cab Fares (0 of 3).", label: "Gull Cabs" }),
    buy: () => ({ g: city({ type: "buy", ref: "quay_loft" }), text: "Earn 360 more chits with Cab Fares at Gull Cabs in the Old Quarter.", label: "Gull Cabs" }),
  });

  it("covers every objective type in the vocabulary", () => {
    // Every enabled objective. The docs/FLESHOUT.md objectives are disabled until their work
    // package implements them and adds a case here (or a test of its own instruction).
    // Open-world-only objectives tested with their own instruction: tame (open/wild/animals.test.ts),
    // discover (open/explore/explore.test.ts).
    const own = new Set(["tame", "discover"]);
    for (const id of available(OBJECTIVES)) if (!own.has(id)) expect(cases[id], id).toBeDefined();
  });

  for (const [type, make] of Object.entries(cases)) {
    it(`${type}: one plain sentence from names and places`, () => {
      const { g, text, label } = make();
      const q = quest(g);
      expect(q.instruction).toEqual(text);
      if (label) expect(q.target?.label).toBe(label);
      expect(q.instruction).not.toMatch(/_|Model text/);
    });
  }

  it("counts progress and keeps the target on a live enemy", () => {
    const g = setup({ objective: { type: "defeat", ref: "mill_rat", n: 3 }, here: [sp("r1", "enemy", "mill_rat", 14, 3), sp("r2", "enemy", "mill_rat", 16, 3), sp("r3", "enemy", "mill_rat", 18, 3)] });
    expect(quest(g).instruction).toBe("Defeat 3 Mill Rats in Lowmarsh Village (0 of 3).");
    const t = quest(g).target!;
    expect(t.label).toBe("a Mill Rat");
    const rat = (g.state.entities as Entity[]).find((e) => e.id === t.entity)!;
    expect(rat.ref).toBe("mill_rat");
    rat.x -= 1;
    run(g, 1);
    expect(quest(g).target!.x).toBeCloseTo(rat.x);
  });

  /**
   * Three rooms in one area, side by side: the player's (x 1 to 6), a middle one (x 7 to 13) and an east one (x 14 to 20).
   * The doorways at (7, 3) and (14, 3) are gaps in the walls; a door object put there shuts them.
   */
  const ROOMS3 = `
  ######################
  #......#......#......#
  #......#......#......#
  #..P..................
  #......#......#......#
  #......#......#......#
  ######################`;
  const rooms3: Room[] = [
    { id: "west", rect: { x: 0, y: 0, w: 7, h: 7 } },
    { id: "middle", rect: { x: 7, y: 0, w: 7, h: 7 } },
    { id: "east", rect: { x: 14, y: 0, w: 8, h: 7 } },
  ] as Room[];
  const other = (s: GameSpec) => { s.enemies.push({ ...s.enemies.find((e) => e.id === "mill_rat")!, id: "bog_rat", name: "Bog Rat" }); };
  const clearDoor = (uid: string, x: number) => ob(uid, "door", x, 3, { gate: { kind: "clear", ref: "", n: 1 } });
  const walled = (here: Spawn[]) => setup({ objective: { type: "defeat", ref: "mill_rat" }, here, mut: other, map: ROOMS3, rooms: rooms3 });

  it("a door held shut by enemies that are not the ones asked for: the step is to clear them, and the reason says the door opens then", () => {
    // From a stored generated game: the last two guards stood behind a door that opens when the room is clear,
    // one gunner who was no objective target kept it shut, and the guide pointed through the wall at a guard.
    // Here the Mill Rat asked for is in the east room, past the middle room's door, which a Bog Rat holds shut.
    const g = walled([clearDoor("d1", 7), sp("h", "enemy", "bog_rat", 10, 3), sp("w", "enemy", "mill_rat", 18, 3)]);
    expect(guide(g).instruction).toBe("Defeat the enemies here.");
    expect(guide(g).reason).toBe("The door opens when the enemies nearby are defeated.");
    // With one of the wanted enemies among those holding the door, hunting them is clearing it: no detour.
    const own = walled([clearDoor("d1", 7), sp("h", "enemy", "bog_rat", 10, 3), sp("w", "enemy", "mill_rat", 11, 3)]);
    expect(guide(own).instruction).toMatch(/Mill Rat/);
    expect(guide(own).reason).toBe("");
  });

  it("an asked-for foe the player can walk to now keeps the step, whatever other door is held shut", () => {
    // (1) The Mill Rat is in the player's own room; the middle room's door is held by a Bog Rat.
    const g1 = walled([clearDoor("d1", 7), sp("h", "enemy", "bog_rat", 10, 3), sp("w", "enemy", "mill_rat", 5, 3)]);
    expect(guide(g1).instruction).toBe("Defeat a Mill Rat in Lowmarsh Village.");
    const t1 = quest(g1).target!;
    expect((g1.state.entities as Entity[]).find((e) => e.id === t1.entity)?.ref).toBe("mill_rat");
    // (2) The Mill Rat is in the middle room, through an open doorway; the east room's door is held by a Bog Rat.
    // Before the walking reach, "at hand" meant the player's own room, so this step became that other door.
    const g2 = walled([clearDoor("d2", 14), sp("h", "enemy", "bog_rat", 17, 3), sp("w", "enemy", "mill_rat", 10, 3)]);
    expect(guide(g2).instruction).toBe("Defeat a Mill Rat in Lowmarsh Village.");
    expect(guide(g2).reason).toBe("");
    const t2 = quest(g2).target!;
    expect((g2.state.entities as Entity[]).find((e) => e.id === t2.entity)?.ref).toBe("mill_rat");
  });

  it("clearing a region names its boss once the boss is all that is left", () => {
    // A clear is done only when the region's boss is down too. A generated finale wrote "clear the tower"
    // and then "defeat the boss"; with the guards gone the first stage showed no target at all.
    const boss = (s: GameSpec) => {
      s.regions[0]!.enemies = [{ enemy: "mill_rat", weight: 1 }];
      s.regions[0]!.boss = "the_unread";
    };
    const both = setup({ objective: { type: "clear", ref: "lowmarsh" }, here: [sp("r1", "enemy", "mill_rat", 15, 1), sp("b", "boss", "the_unread", 14, 3)], mut: boss });
    expect(quest(both).instruction).toBe("Defeat every enemy in Lowmarsh Village (1 left).");
    expect(quest(both).target?.label).toBe("a Mill Rat");
    const last = setup({ objective: { type: "clear", ref: "lowmarsh" }, here: [sp("b", "boss", "the_unread", 14, 3)], mut: boss });
    expect(quest(last).instruction).toBe("Defeat the Unread in Lowmarsh Village.");
    expect(quest(last).target?.label).toBe("the Unread");
  });

  it("collect progress counts what is held, and the quest event carries the instruction", () => {
    const g = setup({ objective: { type: "collect", ref: "lost_page", n: 3 }, here: [sp("p1", "pickup", "lost_page", 6, 2), sp("p2", "pickup", "lost_page", 9, 2)] });
    expect(quest(g).instruction).toBe("Collect 3 Lost Pages (0 of 3). 2 are in Lowmarsh Village.");
    g.inject({ items: { lost_page: 1 } });
    run(g, 1);
    expect(quest(g).instruction).toBe("Collect 3 Lost Pages in Lowmarsh Village (1 of 3).");
    const spec = structuredClone(g.spec);
    const g2 = new Game({ spec, world: g.world, seed: 1 });
    const ev = run(g2, 1, { ui: { type: "start" } });
    const started = ev.find((e) => e.t === "quest") as Extract<SimEvent, { t: "quest" }>;
    expect(started.text).toBe("Collect 3 Lost Pages (0 of 3). 2 are in Lowmarsh Village.");
  });

  it("presents a decision as the player's when every answer completes it", () => {
    const g = setup({
      objective: { type: "choice", ref: "decided" },
      here: [SEDGE],
      mut: (s) => {
        // Both answers at Sedge's question now complete the stage.
        const node = s.dialogues.flatMap((d) => d.nodes).find((n) => n.choices.some((c) => c.do.some((a) => a.do === "set_flag" && a.ref === "chose_doubt")))!;
        expect(node.choices.length).toBeGreaterThan(1);
        for (const c of node.choices) c.do.push({ do: "set_flag", ref: "decided", n: 0, at: "", text: "" });
      },
    });
    expect(quest(g).instruction).toBe("Talk to Sedge in Lowmarsh Village and make your choice.");
  });

  it("never names the right answer when another answer loses the game (a mystery's accusation, #272)", () => {
    const losing = (paged: boolean) => setup({
      objective: { type: "choice", ref: "chose_doubt" },
      here: [SEDGE],
      mut: (s) => {
        const d = s.dialogues.find((x) => x.nodes.some((n) => n.choices.some((c) => c.do.some((a) => a.do === "set_flag" && a.ref === "chose_doubt"))))!;
        const node = d.nodes.find((n) => n.choices.some((c) => c.do.some((a) => a.do === "set_flag" && a.ref === "chose_doubt")))!;
        const wrong = { text: "It was the miller.", next: "end", if: [], do: [{ do: "lose" as const, ref: "", n: 0, at: "", text: "The miller is not the one. Try again." }] };
        if (!paged) { node.choices = [node.choices.find((c) => c.do.some((a) => a.ref === "chose_doubt"))!, wrong]; return; }
        // The wrong answer on the question's second page, as compile lays out more than four answers.
        node.choices = [node.choices.find((c) => c.do.some((a) => a.ref === "chose_doubt"))!, { text: "Someone else", next: `${node.id}_2`, if: [], do: [] }];
        d.nodes.push({ ...node, id: `${node.id}_2`, do: [], choices: [wrong, { text: "Someone else", next: node.id, if: [], do: [] }] });
      },
    });
    for (const paged of [false, true]) {
      const line = quest(losing(paged)).instruction;
      expect(line).toBe("Talk to Sedge in Lowmarsh Village and make your choice.");
      expect(line).not.toContain("letters");
    }
  });

  it("points at the exit toward a target in another area, then at the target once there", () => {
    const g = setup({ objective: { type: "talk", ref: "hermit_sedge" }, there: [SEDGE] });
    expect(quest(g).instruction).toBe("Talk to Sedge on the Marsh Road. Take the east exit from Lowmarsh Village.");
    expect(quest(g).target).toMatchObject({ area: "lowmarsh", label: "the way to the Marsh Road", x: 20.5 });
    run(g, 200, { moveX: 1 });
    expect(g.state.areaId).toBe("marsh_road");
    expect(quest(g).instruction).toBe("Talk to Sedge on the Marsh Road.");
    expect(quest(g).target).toMatchObject({ area: "marsh_road", label: "Sedge" });
  });
});

/* ------------------------------------------------ the guide works back */

describe("guide", () => {
  const talkThere = { type: "talk" as const, ref: "hermit_sedge" };

  const gates: Record<string, () => { g: Game; text: string; reason: string; label: string }> = {
    key: () => ({ g: setup({ objective: talkThere, there: [SEDGE], gate: { kind: "key", ref: "cellar_key", n: 1 }, here: [ob("c", "chest", 9, 3, { item: "cellar_key" })] }), text: "Open the chest in Lowmarsh Village to get the Cellar Key.", reason: "The way to the Marsh Road needs the Cellar Key.", label: "the chest" }),
    items: () => ({ g: setup({ objective: talkThere, there: [SEDGE], gate: { kind: "items", ref: "lost_page", n: 2 }, here: [sp("p1", "pickup", "lost_page", 6, 2), sp("p2", "pickup", "lost_page", 9, 2)] }), text: "Collect 2 more Lost Pages in Lowmarsh Village.", reason: "The way to the Marsh Road needs 2 Lost Pages. You have 0.", label: "the Lost Page" }),
    ability: () => ({ g: setup({ objective: talkThere, there: [SEDGE], gate: { kind: "ability", ref: "swim", n: 1 }, here: [ob("c", "chest", 9, 3, { item: "snorkel" })] }), text: "Open the chest in Lowmarsh Village to get the Reed Snorkel.", reason: "The way to the Marsh Road needs the ability to swim.", label: "the chest" }),
    "flag (switch)": () => ({ g: setup({ objective: talkThere, there: [SEDGE], gate: { kind: "flag", ref: "sluice", n: 1 }, here: [ob("s", "switch", 9, 3, { flag: "sluice" })] }), text: "Use the switch in Lowmarsh Village.", reason: "The way to the Marsh Road opens with a switch.", label: "the switch" }),
    "flag (plate and block)": () => ({ g: setup({ objective: talkThere, there: [SEDGE], gate: { kind: "flag", ref: "sluice", n: 1 }, here: [ob("pl", "pressure_plate", 9, 3, { flag: "sluice" }), ob("pb", "push_block", 12, 4)] }), text: "Push the block onto the pressure plate in Lowmarsh Village.", reason: "The way to the Marsh Road opens while its pressure plate is held down.", label: "the pressure plate" }),
    "flag (dialogue)": () => ({ g: setup({ objective: talkThere, there: [SEDGE], gate: { kind: "flag", ref: "fen_delivered", n: 1 }, here: [FEN] }), text: "Talk to Fen in Lowmarsh Village.", reason: "The way to the Marsh Road opens after you talk to Fen.", label: "Fen" }),
    quest: () => ({
      g: setup({
        objective: talkThere, there: [SEDGE], gate: { kind: "quest", ref: "errand", n: 1 }, here: [sp("ode", "npc", "postmaster_ode", 9, 3)],
        mut: (s) => s.quests.push({ id: "errand", title: "Errand", desc: "", main: false, auto: true, stages: [stage({ type: "talk", ref: "postmaster_ode" })], rewards: [], next: "" }),
      }),
      text: "Talk to Postmaster Ode in Lowmarsh Village.", reason: "The way to the Marsh Road opens when you finish Errand.", label: "Postmaster Ode",
    }),
    boss: () => ({ g: setup({ objective: talkThere, there: [SEDGE], gate: { kind: "boss", ref: "the_unread", n: 1 }, here: [sp("b", "boss", "the_unread", 14, 3)] }), text: "Defeat the Unread in Lowmarsh Village.", reason: "The way to the Marsh Road opens once the Unread is defeated.", label: "the Unread" }),
  };

  for (const [kind, make] of Object.entries(gates)) {
    it(`works back through a ${kind} gate`, () => {
      const { g, text, reason, label } = make();
      expect(guide(g).instruction).toBe(text);
      expect(guide(g).reason).toBe(reason);
      expect(guide(g).target?.label).toBe(label);
      expect(guide(g).target?.area).toBe("lowmarsh");
      // The stage itself still says what the quest wants.
      expect(quest(g).instruction).toBe("Talk to Sedge on the Marsh Road. Take the east exit from Lowmarsh Village.");
    });
  }

  it("works back through a tool gate on an open world's district crossing", () => {
    const spec = openSpec("open_sundered_vale", true, (s) => {
      s.quests = [Quest.parse({ id: "main", title: "Down", main: true, auto: true, stages: [{ text: "Model text", objective: { type: "reach", ref: "deepdelve" } }] })];
    });
    const make = (items: Record<string, number>) => {
      const g = new Game({ spec, world: openTestWorld(spec, 1), seed: 1, autostart: true });
      g.inject({ items });
      return g;
    };
    const has = make({ stone_pick: 1 });
    expect(quest(has).instruction).toBe("Reach the Deepdelve.");
    expect(guide(has)).toMatchObject({ instruction: "Break the Ironroot Seal at Delve Mouth with a Stone Pick.", reason: "The way to the Deepdelve is through the Ironroot Seal at Delve Mouth." });
    const lacks = make({ stone: 3, plank: 2, workbench_item: 1 });
    expect(guide(lacks)).toMatchObject({ instruction: "Place the Workbench at Fennick's Clearing.", reason: "Making a Stone Pick needs a Workbench." });
    const bare = make({});
    expect(guide(bare).instruction).not.toBe("");
    expect(guide(bare).instruction).not.toMatch(/_/);
    // Once the district has been reached the crossing counts as open.
    has.d.regionsSeen.push("deepdelve");
    has.inject({});
    expect(guide(has).instruction).toBe("Reach the Deepdelve.");
  });

  it("far from home, a station in the bag is put down where the player stands; near home, at home", () => {
    const spec = openSpec("open_sundered_vale", true, (s) => {
      s.quests = [Quest.parse({ id: "main", title: "Down", main: true, auto: true, stages: [{ text: "Model text", objective: { type: "reach", ref: "deepdelve" } }] })];
    });
    const g = new Game({ spec, world: openTestWorld(spec, 1), seed: 1, autostart: true });
    g.inject({ items: { stone: 3, plank: 2, workbench_item: 1 } });
    const home = g.world.areas.open!.anchors[spec.open!.home]!;
    expect(g.state.areaId).toBe("open");
    // Near home: unchanged, with home as the target.
    g.player.x = home.x + 2;
    g.player.y = home.y;
    g.inject({});
    expect(guide(g)).toMatchObject({ instruction: "Place the Workbench at Fennick's Clearing." });
    expect(guide(g).target).toMatchObject({ area: "open", label: "Fennick's Clearing" });
    // Farther than BLOCKS.stationWalk (40): no walk back, and no spot to walk to.
    g.player.x = home.x + 45;
    g.player.y = home.y;
    g.inject({});
    expect(guide(g)).toMatchObject({ instruction: "Place the Workbench here.", reason: "Making a Stone Pick needs a Workbench." });
    expect(guide(g).target ?? null).toBeNull();
  });

  it("a seal three blocks thick stays the way until a channel through it is mined", () => {
    const spec = openSpec("open_sundered_vale", true, (s) => {
      s.quests = [Quest.parse({ id: "main", title: "Down", main: true, auto: true, stages: [{ text: "Model text", objective: { type: "reach", ref: "deepdelve" } }] })];
    });
    const world = openTestWorld(spec, 1);
    // A wall across open ground near the start: solid barrier on both ends, six seal tiles three thick in the middle.
    world.blocks = ["", "delve_seal"];
    const a = Object.values(world.areas).find((x) => x.open)!;
    a.open!.block = new Array(a.w * a.h).fill(0);
    const st = a.anchors.start!;
    const x0 = Math.floor(st.x) + 2;
    const y0 = Math.floor(st.y) + 3;
    const wall: number[] = [];
    for (let y = y0; y < y0 + 3; y++) for (let x = x0 - 5; x < x0 + 11; x++) {
      const c = y * a.w + x;
      a.tiles[c] = 1;
      if (x >= x0 && x < x0 + 6) (a.open!.block[c] = 1), wall.push(c);
    }
    const g = new Game({ spec, world, seed: 1, autostart: true });
    g.inject({ items: { stone_pick: 1 } });
    run(g, 1);
    expect(guide(g).instruction).toMatch(/^Break the Ironroot Seal .*with a Stone Pick\.$/);
    // One layer of one column: still sealed.
    mineCell(g, y0 * a.w + x0 + 2);
    g.d.guideDirty = true;
    run(g, 1);
    expect(guide(g).instruction).toMatch(/^Break the Ironroot Seal/);
    // Two layers: still sealed.
    mineCell(g, (y0 + 1) * a.w + x0 + 2);
    g.d.guideDirty = true;
    run(g, 1);
    expect(guide(g).instruction).toMatch(/^Break the Ironroot Seal/);
    // Through: the way is open.
    mineCell(g, (y0 + 2) * a.w + x0 + 2);
    g.d.guideDirty = true;
    run(g, 1);
    expect(guide(g).instruction).toBe("Reach the Deepdelve.");
    expect(wall.length).toBe(18);
  });

  it("works back through an open world's mission chain to the next giver", () => {
    const g = new Game({ spec: openSpec("open_saltmarrow"), world: openTestWorld(openSpec("open_saltmarrow"), 1), seed: 1, autostart: true });
    run(g, 1);
    expect(guide(g)).toMatchObject({ instruction: "Talk to Rook at Rook's Garage in the Old Quarter.", reason: "Rook offers Wheels of Your Own." });
    expect(guide(g).target?.label).toBe("Rook");
  });

  it("is the stage itself, with no reason, when nothing is in the way", () => {
    const g = setup({ objective: talkThere, there: [SEDGE] });
    expect(guide(g)).toMatchObject({ instruction: quest(g).instruction, reason: "" });
  });

  it("finds a locked door between the player and the target inside one area", () => {
    const map = `
      ######################
      #.........#..........#
      #.........#..........#
      #..P......D......S...#
      #.........#..........#
      #.........#..........#
      ######################`;
    const spec = bareSpec("top", (s) => (s.quests = [{ id: "main", title: "Q", desc: "", main: true, auto: true, stages: [stage({ type: "talk", ref: "hermit_sedge" })], rewards: [], next: "" }]));
    const world = asciiWorld({
      id: "lowmarsh", view: "top", map,
      legend: {
        D: { spawn: { kind: "object", ref: "cellar_door", objectType: "door", props: { gate: { kind: "key", ref: "wax_key", n: 1 } } } },
        S: { spawn: { kind: "npc", ref: "hermit_sedge" } },
      },
      spawns: [ob("c", "chest", 5, 1, { item: "wax_key" })],
    });
    const g = new Game({ spec, world, seed: 1, autostart: true });
    run(g, 1);
    expect(guide(g).instruction).toBe("Open the chest in Lowmarsh Village to get the Wax Key.");
    expect(guide(g).reason).toBe("A door on the way needs the Wax Key.");
    g.inject({ items: { wax_key: 1 } });
    expect(guide(g).instruction).toBe("Talk to Sedge in Lowmarsh Village.");
    expect(guide(g).reason).toBe("");
  });

  const sources: Record<string, () => { g: Game; text: string; reason?: string }> = {
    "a chest": () => ({ g: setup({ objective: { type: "collect", ref: "lost_page" }, here: [ob("c", "chest", 9, 3, { item: "lost_page" })] }), text: "Open the chest in Lowmarsh Village to get the Lost Page." }),
    "a pickup elsewhere": () => ({ g: setup({ objective: { type: "collect", ref: "lost_page" }, there: [sp("p", "pickup", "lost_page", 9, 3)] }), text: "Pick up the Lost Page on the Marsh Road. Take the east exit from Lowmarsh Village." }),
    "a dialogue": () => ({ g: setup({ objective: { type: "collect", ref: "cellar_key" }, here: [SEDGE] }), text: "Talk to Sedge in Lowmarsh Village to get the Cellar Key." }),
    "a shop": () => ({ g: setup({ objective: { type: "collect", ref: "flare_kit" }, here: [FEN], mut: (s) => (s.player.items = [{ item: "glim", n: 25 }]) }), text: "Buy the Flare Kit from Fen in Lowmarsh Village for 20 Glim." }),
    "a shop, short of money": () => ({
      g: setup({ objective: { type: "collect", ref: "flare_kit" }, here: [FEN, sp("g1", "pickup", "glim", 5, 1), sp("g2", "pickup", "glim", 6, 1)] }),
      text: "Collect 20 more Glim. 2 are in Lowmarsh Village.", reason: "The Flare Kit costs 20 Glim and you have 0.",
    }),
    "a quest reward": () => ({
      g: setup({
        objective: { type: "collect", ref: "lost_page" }, here: [sp("ode", "npc", "postmaster_ode", 9, 3)],
        mut: (s) => s.quests.push({ id: "errand", title: "Errand", desc: "", main: false, auto: true, stages: [stage({ type: "talk", ref: "postmaster_ode" })], rewards: [{ do: "give_item", ref: "lost_page", n: 1, at: "", text: "" }], next: "" }),
      }),
      text: "Talk to Postmaster Ode in Lowmarsh Village.", reason: "Errand gives you the Lost Page.",
    }),
    "an enemy drop": () => ({
      g: setup({ objective: { type: "collect", ref: "rat_tail" }, here: [sp("r", "enemy", "mill_rat", 14, 3)], mut: (s) => (s.enemies.find((e) => e.id === "mill_rat")!.drops = [{ item: "rat_tail", chance: 1 }]) }),
      text: "Defeat a Mill Rat in Lowmarsh Village to get a Rat Tail.",
    }),
    "a boss drop": () => ({ g: setup({ objective: { type: "collect", ref: "last_letter" }, there: [sp("b", "boss", "the_unread", 12, 3)] }), text: "Defeat the Unread on the Marsh Road to get the Last Letter. Take the east exit from Lowmarsh Village." }),
    "a rule": () => ({
      g: setup({
        objective: { type: "collect", ref: "lost_page" }, anchorsThere: { old_mill: { x: 12, y: 3 } },
        mut: (s) => s.rules.push({ id: "found", on: "enter_landmark", ref: "old_mill", n: 0, if: [], do: [{ do: "give_item", ref: "lost_page", n: 1, at: "", text: "" }], once: true }),
      }),
      text: "Reach the Old Mill on the Marsh Road. Take the east exit from Lowmarsh Village.",
    }),
  };

  for (const [what, make] of Object.entries(sources)) {
    it(`gets an item from ${what}`, () => {
      const { g, text, reason } = make();
      expect(guide(g).instruction).toBe(text);
      if (reason !== undefined) expect(guide(g).reason).toBe(reason);
    });
  }

  it("asks for the item a delivery needs before sending the player to the recipient", () => {
    const g = setup({ objective: { type: "deliver", ref: "lost_page", to: "baker_fen" }, here: [FEN, ob("c", "chest", 14, 3, { item: "lost_page" })] });
    expect(guide(g).instruction).toBe("Open the chest in Lowmarsh Village to get the Lost Page.");
    expect(guide(g).reason).toBe("Fen is waiting for the Lost Page.");
    expect(quest(g).instruction).toBe("Bring the Lost Page to Fen in Lowmarsh Village.");
  });

  it("a side quest's delivery names where to get the item until it is held (#319)", () => {
    const side = (here: Spawn[], held = 0) => setup({
      objective: { type: "talk", ref: "baker_fen" }, here: [FEN, ...here], there: [SEDGE],
      mut: (s) => {
        s.quests.push({ id: "errand", title: "An Errand", desc: "", main: false, auto: true, stages: [stage({ type: "deliver", ref: "lost_page", to: "hermit_sedge" })], rewards: [], next: "" });
        if (held) s.player.items = [{ item: "lost_page", n: held }];
      },
    });
    const line = (g: Game) => g.state.quests.find((q) => q.id === "errand")!.instruction;
    const chest = [ob("c", "chest", 14, 3, { item: "lost_page" })];
    expect(line(side(chest))).toBe("Open the chest in Lowmarsh Village to get the Lost Page.");
    expect(line(side(chest, 1))).toBe("Bring the Lost Page to Sedge on the Marsh Road. Take the east exit from Lowmarsh Village.");
    expect(line(side([]))).toBe("Bring the Lost Page to Sedge on the Marsh Road. Take the east exit from Lowmarsh Village.");
    expect(guide(side(chest)).instruction).toBe("Talk to Fen in Lowmarsh Village.");
    expect(quest(side(chest)).instruction).toBe("Talk to Fen in Lowmarsh Village.");
  });

  it("falls back to the stage when nothing can be worked out, and never loops on a cycle", () => {
    // The chest with the key sits behind the gate the key opens: no way in, no endless recursion.
    const g = setup({ objective: { type: "talk", ref: "hermit_sedge" }, there: [SEDGE, ob("c", "chest", 9, 3, { item: "cellar_key" })], gate: { kind: "key", ref: "cellar_key", n: 1 } });
    expect(guide(g).instruction).toBe("Talk to Sedge on the Marsh Road. Take the east exit from Lowmarsh Village.");
  });

  it("is null on the title screen and after the end", () => {
    const g = new Game({ spec: FIXTURES.top_lanternfox!, world: setup({}).world, seed: 1 });
    expect(g.state.mode).toBe("title");
    expect(g.state.guide).toBeNull();
    const g2 = setup({ objective: { type: "talk", ref: "baker_fen" }, here: [FEN] });
    expect(g2.state.guide).not.toBeNull();
    g2.inject({ flags: {} });
    g2.d.state.mode = "won";
    run(g2, 1);
    expect(g2.state.guide).toBeNull();
  });
});

/* ------------------------------------------------------------- hints */

describe("hints", () => {
  const hints = (ev: SimEvent[]) => ev.filter((e): e is Extract<SimEvent, { t: "hint" }> => e.t === "hint");

  it("are written by the engine with control tokens, spaced out, ignoring the spec's hint text", () => {
    const spec = structuredClone(FIXTURES.side_emberwake!);
    spec.text.intro = [];
    const g = new Game({ spec, world: asciiWorld({ view: "side", map: ROOM.replace(/\.\.P/, "..P") }), seed: 1 });
    const ev = run(g, 1, { ui: { type: "start" } }).concat(run(g, 60 * 12));
    const hs = hints(ev);
    expect(hs[0]).toMatchObject({ about: "move", text: "Use {move} to run and {jump} to jump. Hold {jump} to jump higher." });
    expect(hs.find((h) => h.about === "wall_jump")?.text).toBe("Jump into a wall to slide down it, then press {jump} to kick off it.");
    for (const h of hs) expect(spec.text.hints.map((x) => x.text)).not.toContain(h.text);
  });

  it("explain each new ability and weapon as it is gained", () => {
    const g = setup({});
    const ev = [] as SimEvent[];
    g.inject({ abilities: ["swim"] });
    ev.push(...g.drainEvents());
    expect(hints(ev).find((h) => h.about === "swim")?.text).toBe("You can swim now. Walk into water to cross it.");
    g.inject({});
    giveItem(g, "flare_kit", 1);
    expect(hints(g.drainEvents()).find((h) => h.about === "weapon:flare_burst")?.text).toBe("Press {secondary} to fire the Flare Burst.");
  });

  it("say what a locked door needs", () => {
    const g = setup({ gate: { kind: "key", ref: "cellar_key", n: 1 } });
    const ev = run(g, 200, { moveX: 1 });
    expect(hints(ev).some((h) => h.about === "locked" && h.text === "This way needs the Cellar Key.")).toBe(true);
  });

  it("restate the guide once after a long time without getting closer", () => {
    const g = setup({ objective: { type: "talk", ref: "hermit_sedge" }, there: [SEDGE] });
    let ev = run(g, 60 * (NAG_SECONDS - 2));
    expect(hints(ev).some((h) => h.about === "guide")).toBe(false);
    ev = run(g, 60 * 4);
    expect(hints(ev).filter((h) => h.about === "guide").map((h) => h.text)).toEqual(["Talk to Sedge on the Marsh Road. Take the east exit from Lowmarsh Village."]);
    ev = run(g, 60 * (NAG_SECONDS + 5));
    expect(hints(ev).some((h) => h.about === "guide")).toBe(false);
  });

  it("offer the quick item when health runs low", () => {
    const g = setup({ mut: (s) => (s.items.push({ id: "tea", name: "Tea", kind: "consumable", look: { tags: "tea" }, desc: "", ref: "", n: 50 }), (s.player.items = [{ item: "tea", n: 1 }])) });
    g.inject({ items: { tea: 1 } });
    g.state.player.quickItem = "tea";
    g.player.hp = g.player.maxHp * 0.2;
    expect(hints(run(g, 2)).find((h) => h.about === "low_hp")?.text).toBe("Your health is low. Press {item} to use a Tea.");
  });
});

/* ------------------------------------------------------- determinism */

describe("determinism", () => {
  it("identical inputs give identical states, and a loaded save continues identically", () => {
    const make = () => setup({ objective: { type: "talk", ref: "hermit_sedge" }, there: [SEDGE], gate: { kind: "key", ref: "cellar_key", n: 1 }, here: [ob("c", "chest", 9, 3, { item: "cellar_key" })] });
    const a = make();
    const b = make();
    const script = (g: Game, i: number) => run(g, 1, { moveX: i % 200 < 120 ? 1 : -0.3, moveY: i % 50 < 10 ? 0.5 : 0, buttons: i % 37 === 0 ? Button.Interact : 0 });
    for (let i = 0; i < 900; i++) {
      script(a, i);
      script(b, i);
    }
    expect(stateHash(a)).toBe(stateHash(b));
    const saved = a.save();
    const c = make();
    c.load(saved);
    for (let i = 900; i < 1500; i++) {
      script(a, i);
      script(c, i);
    }
    expect(stateHash(c)).toBe(stateHash(a));
    expect(a.state.guide).toEqual(c.state.guide);
  });

  it("banners name the region", () => {
    const g = setup({ objective: { type: "talk", ref: "hermit_sedge" }, there: [SEDGE] });
    const ev = run(g, 200, { moveX: 1 });
    expect(ev.find((e) => e.t === "banner")).toMatchObject({ text: "The Marsh Road" });
  });
});
