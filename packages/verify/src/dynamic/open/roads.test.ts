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
