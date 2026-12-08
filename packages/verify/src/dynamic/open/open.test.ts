/**
 * The open-world bot's parts on real generated worlds: road routes, the local window,
 * the ladder's tiers, start injections, issue messages, and two short missions played
 * for real (a survival mission of gathering, crafting and building, and a city escort).
 * The long acceptance runs are in open.acceptance.test.ts.
 */
import { describe, expect, it } from "vitest";
import { Tile, districtAt, parseSpec, type Area, type GameSpec, type Sim } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../../open/plan";
import { RoadMap } from "./roads";
import { Window, windowPath } from "./window";
import { OpenNav } from "./nav";
import { OpenBot } from "./bot";
import { finaleGates, ladderHeld, ladderIssues, ladderTools, type LadderRun } from "./ladder";
import { countWorld } from "../count";
import { dropBalance, missionIssues, openPlaytests, playMission, startInjection, type MissionRun } from "./playtest";

const fixture = (n: string): GameSpec => parseSpec(OPEN_FIXTURES[n]);

describe("road routes", () => {
  it("join every pair of point-of-interest doors of the city without doubling back", () => {
    const spec = fixture("open_saltmarrow");
    const area = buildWorld(spec, 1).areas.open!;
    const roads = new RoadMap(area);
    const doors = area.open!.pois.filter((p) => p.door).map((p) => p.door!);
    for (const a of doors) for (const b of doors) {
      if (a === b) continue;
      const r = roads.route(a.x, a.y, b.x, b.y, "car");
      expect(r, `${a.x},${a.y} -> ${b.x},${b.y}`).not.toBeNull();
      expect(r!.points[0]).toEqual({ x: a.x, y: a.y });
      expect(r!.points[r!.points.length - 1]).toEqual({ x: b.x, y: b.y });
      expect(r!.length).toBeGreaterThanOrEqual(Math.hypot(a.x - b.x, a.y - b.y) - 1e-6);
    }
  });
});

describe("road routes by a district border", () => {
  it("end on the goal district's own roads when the ten nearest road points are all across the border", () => {
    // From a real run: a furnace put down in a meadow under the caves' wall. The route back to it ran from a
    // cave road straight at the wall, because every near road point was the caves' own.
    const area = buildWorld(fixture("open_sundered_vale"), 1).areas.open!;
    const roads = new RoadMap(area);
    const district = (q: { x: number; y: number }) => districtAt(area, q.x, q.y);
    const nodeDistrict = roads.nodes.map(district);
    const withRoads = new Set(nodeDistrict);
    const home = area.open!.pois.find((p) => p.kind === "home")!;
    let spots = 0;
    let across = 0;
    for (let y = 2; y < area.h - 2; y += 3) for (let x = 2; x < area.w - 2; x += 3) {
      if (area.tiles[y * area.w + x] !== Tile.Empty) continue;
      const at = { x: x + 0.5, y: y + 0.5 };
      const d = district(at);
      if (!d || !withRoads.has(d) || roads.nearest(at.x, at.y, 10, "foot").some((i) => nodeDistrict[i] === d)) continue;
      spots++;
      const r = roads.route(home.x, home.y, at.x, at.y, "foot");
      const last = r?.points[r.points.length - 2];
      if (!last || district(last) !== d) across++;
    }
    // The reference world has dozens of such spots; before the wider look more than half of their routes came
    // in across the border.
    expect(spots).toBeGreaterThan(20);
    expect(across).toBeLessThanOrEqual(spots / 10);
  });
});

describe("a long way round", () => {
  it("the tiles left along the road route shrink as the walker follows it", () => {
    // The measure of headway where the straight distance does not help (a route that loops round a wall).
    const spec = fixture("open_sundered_vale");
    const world = buildWorld(spec, 1);
    const a = world.areas.open!;
    const sim = createSim({ spec, world, seed: 1, autostart: true });
    const home = a.open!.pois.find((p) => p.kind === "home")!;
    const far = a.open!.pois.filter((p) => p.district !== home.district).sort((p, q) => Math.hypot(q.x - home.x, q.y - home.y) - Math.hypot(p.x - home.x, p.y - home.y))[0]!;
    const me = { x: home.door?.x ?? home.x, y: (home.door?.y ?? home.y) + 1 };
    const host = { sim, tick: 0, me: () => me, hasAbility: () => false, canFight: () => false };
    const nav = new OpenNav(host, a);
    expect(nav.routeLeft).toBeNull();
    const seen: number[] = [];
    for (let t = 0; t < 900; t++) {
      host.tick = t;
      const r = nav.drive(far.x, far.y, 1);
      if (r.kind !== "move") break;
      me.x += r.input.moveX * 0.08;
      me.y += r.input.moveY * 0.08;
      if (t % 150 === 149 && nav.routeLeft !== null) seen.push(nav.routeLeft);
    }
    expect(seen.length).toBeGreaterThan(3);
    for (let i = 1; i < seen.length; i++) expect(seen[i]!).toBeLessThan(seen[i - 1]!);
    expect(seen[0]! - seen[seen.length - 1]!).toBeGreaterThan(20);
  });

  it("the walk to a mission played on from the last one's end is not the mission's time, for one more cap at most", () => {
    const spec = fixture("open_sundered_vale");
    const world = buildWorld(spec, 1);
    const wait = (walkIn?: (sim: Sim) => boolean) => {
      const sim = createSim({ spec, world, seed: 1, autostart: true });
      sim.drainEvents();
      const bot = new OpenBot(sim, spec, { seed: 1 });
      const p = sim.state.entities.find((e) => e.kind === "player")!;
      bot.director = () => ({ goal: { kind: "hold", area: sim.state.areaId, x: p.x, y: p.y, why: "wait" }, label: "wait" });
      return bot.run(() => false, 5, walkIn ? () => walkIn(sim) : undefined);
    };
    expect(wait()).toMatchObject({ outcome: "timeout", seconds: 5 });
    // Never taken: the run ends after one more cap.
    expect(wait(() => true)).toMatchObject({ outcome: "timeout", seconds: 10 });
    // Taken three seconds in: the cap starts there.
    const start = createSim({ spec, world, seed: 1, autostart: true }).state.tick;
    const late = wait((sim) => sim.state.tick < start + 180);
    expect(late.outcome).toBe("timeout");
    expect(Math.abs(late.seconds - 8)).toBeLessThan(0.2);
  });
});

describe("window navigation", () => {
  const area = (rows: string[]): Area => ({
    id: "t", regionId: "t", view: "top", layout: "top_open", w: rows[0]!.length, h: rows.length,
    tiles: rows.join("").split("").map((c) => (c === "#" ? Tile.Solid : Tile.Empty)), mat: [], materials: [], rooms: [], spawns: [], decor: [], anchors: {}, exits: [],
    biome: "", palette: "", lighting: "", weather: "", backdrop: [], route: [],
  });
  const simFor = (a: Area) => ({ solidAt: (x: number, y: number) => a.tiles[Math.floor(y) * a.w + Math.floor(x)] === Tile.Solid }) as unknown as Sim;

  it("goes round a wall and reports the nearest reachable cell when the goal is walled off", () => {
    const a = area([
      "##########",
      "#....#...#",
      "#....#...#",
      "#....#...#",
      "#........#",
      "##########",
    ]);
    const win = new Window(a, simFor(a), 5, 3, 0, { swim: false, breakable: false });
    const p = windowPath(win, 1.5, 1.5, 8.5, 1.5, 0.5)!;
    expect(p.complete).toBe(true);
    expect(p.points.some((q) => q.y > 4)).toBe(true);
    const shut = area(["#######", "#..#..#", "#..#..#", "#######"]);
    const w2 = new Window(shut, simFor(shut), 3, 2, 0, { swim: false, breakable: false });
    const partial = windowPath(w2, 1.5, 1.5, 5.5, 1.5, 0.5)!;
    expect(partial.complete).toBe(false);
    expect(partial.points[partial.points.length - 1]!.x).toBe(2.5);
  });

  it("the walk up to someone beside a doorway stays off the doorway", () => {
    // The door (column 4 of the top row) lies on the straight line from the walker to the person just past it.
    const a = area(["##########", "#........#", "#........#", "#........#", "##########"]);
    a.exits = [{ id: "to_den", rect: { x: 4, y: 1, w: 1, h: 1 }, toArea: "den", toAnchor: "" }];
    const walk = (beside: boolean) => {
      const me = { x: 1.5, y: 1.5 };
      const host = { sim: { ...simFor(a), state: { entities: [] } } as unknown as Sim, tick: 0, me: () => me, hasAbility: () => false, canFight: () => false };
      const nav = new OpenNav(host, a);
      nav.beside = beside;
      let onDoor = false;
      for (let t = 0; t < 600; t++) {
        host.tick = t;
        const r = nav.drive(5.7, 1.5, 0.5);
        if (r.kind !== "move") break;
        me.x += r.input.moveX * 0.06;
        me.y += r.input.moveY * 0.06;
        if (me.x >= 4 && me.x <= 5 && me.y >= 1 && me.y <= 2) onDoor = true;
      }
      return { onDoor, left: Math.hypot(me.x - 5.7, me.y - 1.5) };
    };
    const shy = walk(true);
    expect(shy.onDoor).toBe(false);
    expect(shy.left).toBeLessThan(0.6);
    // A goal that is the doorway itself (a place to walk into) keeps it open, as before.
    expect(walk(false).onDoor).toBe(true);
  });

  it("does not pace beside a waypoint it stands on at the edge of a doorway's trigger", () => {
    // From a real run (city, seed 1, a tail on foot): the walker stood just above a shop door whose trigger
    // reaches half a tile into the street. The path's first waypoint was the centre of the walker's own cell,
    // inside the trigger's margin, so every step toward it was bent sideways off the doorway and it paced left
    // and right for ten seconds while the person it followed walked away.
    const rows = Array.from({ length: 18 }, (_, y) => {
      if (y === 0 || y === 17) return "################";
      if (y === 6) return "#.###.##.......#";
      if (y > 6) return "#.######.......#";
      return "#..............#";
    });
    const a = area(rows);
    a.exits = [{ id: "to_shop", rect: { x: 4.5, y: 5.6, w: 2, h: 1.4 }, toArea: "shop", toAnchor: "" }];
    const me = { x: 5.62, y: 5.05 };
    const host = { sim: { ...simFor(a), state: { entities: [] } } as unknown as Sim, tick: 0, me: () => me, hasAbility: () => false, canFight: () => false };
    const nav = new OpenNav(host, a);
    for (let t = 0; t < 600; t++) {
      host.tick = t;
      const r = nav.drive(11.8, 15.8, 1);
      if (r.kind !== "move") break;
      me.x += r.input.moveX * 0.06;
      me.y += r.input.moveY * 0.06;
    }
    expect(Math.hypot(me.x - 11.8, me.y - 15.8)).toBeLessThan(1.5);
  });
});

describe("plans and reports", () => {
  it("the survival ladder is the pick tiers its tool gates need", () => {
    expect(ladderTools(fixture("open_sundered_vale"))).toEqual(["wood_pick", "stone_pick", "iron_pick"]);
    expect(ladderTools(fixture("open_saltmarrow"))).toEqual([]);
    // Gates opened (the repair ladder's sure path removes them): no ladder left to prove, not every tool there is.
    const open = fixture("open_sundered_vale");
    for (const r of open.regions) for (const c of r.connections) if (c.gate?.kind === "tool") delete c.gate;
    expect(ladderTools(open)).toEqual([]);
  });

  it("two tools of one kind and tier are one rung, and either stands on it", () => {
    const spec = fixture("open_sundered_vale");
    const wood = spec.items.find((i) => i.id === "wood_pick")!;
    spec.items.push({ ...structuredClone(wood), id: "wooden_pick", name: "Wooden Pick" });
    spec.recipes!.push({ ...structuredClone(spec.recipes!.find((r) => r.item === "wood_pick")!), id: "r_wooden_pick", item: "wooden_pick" });
    expect(ladderTools(spec)).toEqual(["wood_pick", "stone_pick", "iron_pick"]);
    expect(ladderHeld(spec, { wooden_pick: 1 }, "wood_pick")).toBe(true);
    // A higher tier in the bag stands on the lower rungs too; a lower one does not reach up.
    expect(ladderHeld(spec, { iron_pick: 1 }, "stone_pick")).toBe(true);
    expect(ladderHeld(spec, { wood_pick: 1 }, "stone_pick")).toBe(false);
    expect(ladderHeld(spec, {}, "wood_pick")).toBe(false);
  });

  it("a slow ladder blocks only when a missing tool opens a gate on the way to the finale", () => {
    const spec = fixture("open_sundered_vale");
    const run: LadderRun = { outcome: "timeout", seconds: 1800, cpuMs: 0, deaths: 0, retries: 0, drove: 0, log: [], seed: 1, tiers: ["wood_pick", "stone_pick", "iron_pick"], reached: ["wood_pick", "stone_pick"], at: {}, missions: [] };
    expect(finaleGates(spec).length).toBeGreaterThan(0);
    expect(ladderIssues(spec, run)[0]).toMatchObject({ code: "playtest.open_ladder", severity: "error" });
    // The same climb when no gate on the finale's way asks for a pick: a warning.
    const side = fixture("open_sundered_vale");
    for (const r of side.regions) for (const c of r.connections) if (c.gate?.kind === "tool") delete c.gate;
    expect(finaleGates(side)).toEqual([]);
    expect(ladderIssues(side, run)[0]).toMatchObject({ code: "playtest.open_ladder", severity: "warn" });
  });

  it("a mission start holds the keys the plan made from mined materials", () => {
    const spec = fixture("open_sundered_vale");
    const m = missionPlan(spec).missions.find((x) => x.quest === "q6_hollow_king")!;
    expect(startInjection(spec, m).items?.sunkey).toBe(1);
  });

  it("issues name the mission, the stage, where and why", () => {
    const spec = fixture("open_saltmarrow");
    const run: MissionRun = {
      quest: "m5_relays", kind: "story", order: 4, seed: 1, outcome: "softlock", seconds: 70, cpuMs: 1, deaths: 0, retries: 0, drove: 0, log: [],
      stuck: { area: "open", x: 60, y: 88, district: "old_quarter", objective: "m5_relays stage 1 (Smash the three relay boxes): guide: Smash 3 Relay Boxes", note: "no progress for 60s" },
    };
    const [i] = missionIssues(spec, run);
    expect(i!.code).toBe("playtest.open_mission_stuck");
    expect(i!.severity).toBe("error");
    expect(i!.path).toBe(`quests[${spec.quests.findIndex((q) => q.id === "m5_relays")}].stages[0]`);
    expect(spec.quests.findIndex((q) => q.id === "m5_relays")).toBeGreaterThan(0);
    expect(i!.message).toMatch(/Cut the Wires.*Old Quarter.*Smash the three relay boxes.*no progress/);
    expect(missionIssues(spec, { ...run, kind: "activity" })[0]!.severity).toBe("warn");
    expect(missionIssues(spec, { ...run, outcome: "done" })).toEqual([]);
  });

  it("a boss whose balance failed its confirmation plays with the spec's numbers again", () => {
    const before = { won: true, seconds: 46, hpLostPct: 101, bossLeftPct: 0 };
    const after = { won: true, seconds: 56, hpLostPct: 39, bossLeftPct: 0 };
    const out = {
      balance: { "king.hp": 1.15, "king.damage": 1.62, "warden.hp": 0.8 } as Record<string, number>,
      bosses: [{ ref: "king", hp: 1.15, damage: 1.62, before, after, inWindow: true }, { ref: "warden", hp: 0.8, damage: 1, before, after, inWindow: true }],
    };
    dropBalance(out, ["king"]);
    expect(out.balance).toEqual({ "warden.hp": 0.8 });
    expect(out.bosses[0]).toEqual({ ref: "king", hp: 1, damage: 1, before, after: before, inWindow: false });
    expect(out.bosses[1]!.hp).toBe(0.8);
  });
});

describe("world counts in open worlds", () => {
  it("count what recipes make and blocks drop as renewable (a gate asking for a crafted item is not short)", () => {
    const spec = fixture("open_sundered_vale");
    const res = countWorld(spec, buildWorld(spec, 1));
    // Smelted (a recipe) and mined (a block drop): neither is ever short.
    expect(res.renewable.has("iron_ingot")).toBe(true);
    expect(res.renewable.has("iron_ore")).toBe(true);
    expect(res.shortfalls).toEqual([]);
  });
});

describe("missions played for real", () => {
  it("gathers, crafts and builds through the survival game's first mission", () => {
    const spec = fixture("open_sundered_vale");
    const m = missionPlan(spec).missions.find((x) => x.quest === "q1_first_light")!;
    const { run } = playMission(spec, buildWorld(spec, 1), 1, m);
    expect(run.outcome, JSON.stringify(run.stuck)).toBe("done");
    expect(run.seconds).toBeLessThan(120);
  }, 120_000);

  it("a survival chain cut short without failing (no winning plan, or no time) is no ladder verdict", () => {
    const spec = fixture("open_sundered_vale");
    const full = missionPlan(spec);
    const plan = { ...full, won: false, missions: full.missions.filter((m) => m.quest === "q1_first_light") };
    const rep = openPlaytests(spec, (s) => buildWorld(spec, s), { seeds: [1], plan, extras: false, balance: false });
    expect(rep.runs.map((r) => r.outcome)).toEqual(["done"]);
    expect(rep.ladder).toBeUndefined();
  }, 120_000);

  it("escorts the witness across the city", () => {
    const spec = fixture("open_saltmarrow");
    const m = missionPlan(spec).missions.find((x) => x.quest === "m4_witness")!;
    const a = playMission(spec, buildWorld(spec, 1), 1, m);
    expect(a.run.outcome, JSON.stringify(a.run.stuck)).toBe("done");
    // Deterministic: the same mission on the same world plays out the same.
    const b = playMission(spec, buildWorld(spec, 1), 1, m);
    expect(b.run.seconds).toBe(a.run.seconds);
    expect(b.sim.state.tick).toBe(a.sim.state.tick);
  }, 120_000);
});
