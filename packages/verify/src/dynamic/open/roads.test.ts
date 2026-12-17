/**
 * Road routes on a hand-made graph: the cases a generated world only shows on some seeds.
 */
import { describe, expect, it } from "vitest";
import { Tile, type Area, type RoadGraph } from "@gen/spec";
import { RoadMap } from "./roads";

/** An empty 100 by 100 area: the routes below only read the tiles to price off-road legs. */
function area(): Area {
  return { id: "t", w: 100, h: 100, tiles: new Array(100 * 100).fill(Tile.Empty) } as unknown as Area;
}

describe("road routes joining an edge part-way", () => {
  it("keep the corner node where the road turns a right angle, a hundredth of a tile off square", () => {
    // From a real run (city, seed 3): the van joined a street half-way along it, the street turned a right angle
    // at the next junction, and the junction sat a hundredth of a tile off square. Judged "behind" the join point
    // by the sign of a dot product within rounding, the junction was dropped and the route ran straight from the
    // join point to the far end of the turning street: through the block on the inside of the corner.
    const graph: RoadGraph = {
      nodes: [{ x: 20, y: 20 }, { x: 40, y: 20 }, { x: 20.01, y: 50 }],
      edges: [{ a: 0, b: 1, kind: "street", w: 4 }, { a: 0, b: 2, kind: "street", w: 4 }],
    } as unknown as RoadGraph;
    const roads = new RoadMap(area(), graph);
    const r = roads.route(30, 22, 21, 52, "car")!;
    expect(r).not.toBeNull();
    // The route turns at the junction: some point lies on it.
    expect(Math.min(...r.points.map((p) => Math.hypot(p.x - 20, p.y - 20)))).toBeLessThan(0.5);
  });

  it("still skip the node behind when the road runs straight back along the edge it joined", () => {
    const graph: RoadGraph = {
      nodes: [{ x: 20, y: 20 }, { x: 40, y: 20 }, { x: 40, y: 50 }],
      edges: [{ a: 0, b: 1, kind: "street", w: 4 }, { a: 1, b: 2, kind: "street", w: 4 }],
    } as unknown as RoadGraph;
    const roads = new RoadMap(area(), graph);
    // Joined near the left end and heading right: the left node is behind, not a place to go first.
    const r = roads.route(22, 22, 41, 52, "car")!;
    expect(r).not.toBeNull();
    expect(Math.min(...r.points.map((p) => Math.hypot(p.x - 20, p.y - 20)))).toBeGreaterThan(1);
  });

  it("run straight along the street when the start and the goal both join it between the same two junctions", () => {
    // From a real run (city, seed 6): a van tailing a car west along a long street was routed east to the
    // junction behind it and back, because the one node on the route lay beyond both joins; it reversed toward
    // that junction while the car drove off.
    const graph: RoadGraph = {
      nodes: [{ x: 47, y: 20 }, { x: 81, y: 20 }, { x: 81, y: 50 }],
      edges: [{ a: 0, b: 1, kind: "street", w: 4 }, { a: 1, b: 2, kind: "street", w: 4 }],
    } as unknown as RoadGraph;
    const roads = new RoadMap(area(), graph);
    const r = roads.route(70.7, 19.7, 57.5, 20, "car")!;
    expect(r).not.toBeNull();
    expect(Math.max(...r.points.map((p) => p.x))).toBeLessThan(71);
    expect(r.length).toBeLessThan(15);
  });
});

describe("road routes for a car near water", () => {
  it("drive round by road rather than cut across a canal to a dead end on the far bank", () => {
    // From a real run (city, seed 10): two dead-end roads faced each other across a canal (a bridge not open yet);
    // the car's join to the far one ran eight tiles over the water at a price below the drive round, and the car
    // sat against the bank with the police on it.
    const a = area();
    for (let y = 0; y < 100; y++) for (let x = 45; x < 50; x++) if (y < 80) a.tiles[y * 100 + x] = Tile.Water;
    const graph: RoadGraph = {
      // West bank: a road down to the south end, across below the canal and up the east bank to a dead end.
      nodes: [{ x: 40, y: 20 }, { x: 40, y: 90 }, { x: 55, y: 90 }, { x: 55, y: 20 }, { x: 70, y: 20 }],
      edges: [
        { a: 0, b: 1, kind: "street", w: 4 },
        { a: 1, b: 2, kind: "street", w: 4 },
        { a: 2, b: 3, kind: "street", w: 4 },
        { a: 3, b: 4, kind: "street", w: 4 },
      ],
    } as unknown as RoadGraph;
    const roads = new RoadMap(a, graph);
    const r = roads.route(42, 20, 70, 20, "car")!;
    expect(r).not.toBeNull();
    // Every leg stays out of the water: the route goes round the canal's south end.
    expect(Math.max(...r.points.map((p) => p.y))).toBeGreaterThan(85);
    // On foot the old price holds (a fenced yard is a detour, not a wall).
    expect(roads.route(42, 20, 70, 20, "foot")).not.toBeNull();
  });
});

describe("a wall on a road that has been cut through (wave 5c, Last Ferry Out)", () => {
  // The shape of the game: a wall three tiles thick between two districts; a short street crosses it where it
  // still stands, a longer avenue crosses it at the gate. The walker stands north of the wall and wants to go south.
  const world = () => {
    const a = area();
    for (let y = 49; y <= 51; y++) for (let x = 0; x < 100; x++) (a.tiles as number[])[y * 100 + x] = Tile.Solid;
    const graph: RoadGraph = {
      nodes: [{ x: 30, y: 30 }, { x: 30, y: 70 }, { x: 60, y: 30 }, { x: 60, y: 70 }],
      edges: [{ a: 0, b: 1, kind: "street", w: 4 }, { a: 2, b: 3, kind: "avenue", w: 6 }, { a: 0, b: 2, kind: "street", w: 4 }, { a: 1, b: 3, kind: "street", w: 4 }],
    } as unknown as RoadGraph;
    return { a, roads: new RoadMap(a, graph) };
  };
  const crossesAt = (r: { points: { x: number; y: number }[] }) => {
    for (let i = 1; i < r.points.length; i++) if (r.points[i - 1]!.y < 49 && r.points[i]!.y > 51) return (r.points[i - 1]!.x + r.points[i]!.x) / 2 < 45 ? 30 : 60;
    return -1;
  };

  it("a thin wall on a long edge shuts it for a walker though its share of the edge is small; one solid cell (a lamp post) does not", () => {
    const a = area();
    // A wall two tiles thick across a street 60 tiles long: under the built map's share, shut in the live reading.
    for (let y = 49; y <= 50; y++) for (let x = 20; x < 40; x++) (a.tiles as number[])[y * 100 + x] = Tile.Solid;
    (a.tiles as number[])[40 * 100 + 60] = Tile.Solid;
    const graph: RoadGraph = {
      nodes: [{ x: 30, y: 20 }, { x: 30, y: 80 }, { x: 60, y: 20 }, { x: 60, y: 80 }],
      edges: [{ a: 0, b: 1, kind: "street", w: 4 }, { a: 2, b: 3, kind: "street", w: 4 }, { a: 0, b: 2, kind: "street", w: 4 }, { a: 1, b: 3, kind: "street", w: 4 }],
    } as unknown as RoadGraph;
    const roads = new RoadMap(a, graph);
    const viaX = (r: { points: { x: number; y: number }[] }) => { for (let i = 1; i < r.points.length; i++) if (r.points[i - 1]!.y < 45 && r.points[i]!.y > 55) return (r.points[i - 1]!.x + r.points[i]!.x) / 2 < 45 ? 30 : 60; return -1; };
    expect(viaX(roads.route(34, 30, 34, 70, "foot")!)).toBe(30); // as the built map reads: through the wall
    roads.refreshLive((x, y) => a.tiles[Math.floor(y) * 100 + Math.floor(x)] === Tile.Solid);
    expect(viaX(roads.route(34, 30, 34, 70, "foot")!)).toBe(60); // round by the street with only a lamp post on it
  });

  it("before anything is cut both crossings cost the same and the shorter one is taken, as the built map reads", () => {
    const { a, roads } = world();
    roads.refreshLive((x, y) => a.tiles[Math.floor(y) * 100 + Math.floor(x)] === Tile.Solid);
    expect(crossesAt(roads.route(34, 40, 34, 60, "foot")!)).toBe(30);
  });

  it("once the gate is cut, a column beside the avenue's own line, the route goes through the cut and not through the wall", () => {
    const { a, roads } = world();
    // The player's cut: a one-tile column two tiles east of the avenue's line.
    const cut = new Set([49, 50, 51].map((y) => y * 100 + 62));
    const solid = (x: number, y: number) => a.tiles[Math.floor(y) * 100 + Math.floor(x)] === Tile.Solid && !cut.has(Math.floor(y) * 100 + Math.floor(x));
    // Without the live reading the walker is sent to the wall that still stands (the fault).
    expect(crossesAt(roads.route(34, 40, 34, 60, "foot")!)).toBe(30);
    roads.refreshLive(solid);
    expect(crossesAt(roads.route(34, 40, 34, 60, "foot")!)).toBe(60);
    // A cut that does not go all the way through opens nothing.
    const half = new Set([49, 50].map((y) => y * 100 + 62));
    roads.refreshLive((x, y) => a.tiles[Math.floor(y) * 100 + Math.floor(x)] === Tile.Solid && !half.has(Math.floor(y) * 100 + Math.floor(x)));
    expect(crossesAt(roads.route(34, 40, 34, 60, "foot")!)).toBe(30);
    // Free ground that was always free beside the line is not a cut, and a car is routed as before.
    roads.refreshLive(solid);
    expect(crossesAt(roads.route(34, 40, 34, 60, "car")!)).toBe(30);
  });
});
