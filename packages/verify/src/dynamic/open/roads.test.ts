import { describe, expect, it } from "vitest";
import { Tile, type Area, type RoadGraph } from "@gen/spec";
import { RoadMap } from "./roads";

function area(): Area {
  return { id: "t", w: 100, h: 100, tiles: new Array(100 * 100).fill(Tile.Empty) } as unknown as Area;
}

describe("road routes joining an edge part-way", () => {
  it("keep the corner node where the road turns a right angle, a hundredth of a tile off square", () => {
    const graph: RoadGraph = {
      nodes: [{ x: 20, y: 20 }, { x: 40, y: 20 }, { x: 20.01, y: 50 }],
      edges: [{ a: 0, b: 1, kind: "street", w: 4 }, { a: 0, b: 2, kind: "street", w: 4 }],
    } as unknown as RoadGraph;
    const roads = new RoadMap(area(), graph);
    const r = roads.route(30, 22, 21, 52, "car")!;
    expect(r).not.toBeNull();
    expect(Math.min(...r.points.map((p) => Math.hypot(p.x - 20, p.y - 20)))).toBeLessThan(0.5);
  });

  it("still skip the node behind when the road runs straight back along the edge it joined", () => {
    const graph: RoadGraph = {
      nodes: [{ x: 20, y: 20 }, { x: 40, y: 20 }, { x: 40, y: 50 }],
      edges: [{ a: 0, b: 1, kind: "street", w: 4 }, { a: 1, b: 2, kind: "street", w: 4 }],
    } as unknown as RoadGraph;
    const roads = new RoadMap(area(), graph);
    const r = roads.route(22, 22, 41, 52, "car")!;
    expect(r).not.toBeNull();
    expect(Math.min(...r.points.map((p) => Math.hypot(p.x - 20, p.y - 20)))).toBeGreaterThan(1);
  });

  it("run straight along the street when the start and the goal both join it between the same two junctions", () => {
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
    const a = area();
    for (let y = 0; y < 100; y++) for (let x = 45; x < 50; x++) if (y < 80) a.tiles[y * 100 + x] = Tile.Water;
    const graph: RoadGraph = {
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
    expect(Math.max(...r.points.map((p) => p.y))).toBeGreaterThan(85);
    expect(roads.route(42, 20, 70, 20, "foot")).not.toBeNull();
  });
});

describe("a wall on a road that has been cut through (wave 5c, Last Ferry Out)", () => {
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
    for (let y = 49; y <= 50; y++) for (let x = 20; x < 40; x++) (a.tiles as number[])[y * 100 + x] = Tile.Solid;
    (a.tiles as number[])[40 * 100 + 60] = Tile.Solid;
    const graph: RoadGraph = {
      nodes: [{ x: 30, y: 20 }, { x: 30, y: 80 }, { x: 60, y: 20 }, { x: 60, y: 80 }],
      edges: [{ a: 0, b: 1, kind: "street", w: 4 }, { a: 2, b: 3, kind: "street", w: 4 }, { a: 0, b: 2, kind: "street", w: 4 }, { a: 1, b: 3, kind: "street", w: 4 }],
    } as unknown as RoadGraph;
    const roads = new RoadMap(a, graph);
    const viaX = (r: { points: { x: number; y: number }[] }) => { for (let i = 1; i < r.points.length; i++) if (r.points[i - 1]!.y < 45 && r.points[i]!.y > 55) return (r.points[i - 1]!.x + r.points[i]!.x) / 2 < 45 ? 30 : 60; return -1; };
    expect(viaX(roads.route(34, 30, 34, 70, "foot")!)).toBe(30);
    roads.refreshLive((x, y) => a.tiles[Math.floor(y) * 100 + Math.floor(x)] === Tile.Solid);
    expect(viaX(roads.route(34, 30, 34, 70, "foot")!)).toBe(60);
  });

  it("before anything is cut both crossings cost the same and the shorter one is taken, as the built map reads", () => {
    const { a, roads } = world();
    roads.refreshLive((x, y) => a.tiles[Math.floor(y) * 100 + Math.floor(x)] === Tile.Solid);
    expect(crossesAt(roads.route(34, 40, 34, 60, "foot")!)).toBe(30);
  });

  it("once the gate is cut, a column beside the avenue's own line, the route goes through the cut and not through the wall", () => {
    const { a, roads } = world();
    const cut = new Set([49, 50, 51].map((y) => y * 100 + 62));
    const solid = (x: number, y: number) => a.tiles[Math.floor(y) * 100 + Math.floor(x)] === Tile.Solid && !cut.has(Math.floor(y) * 100 + Math.floor(x));
    expect(crossesAt(roads.route(34, 40, 34, 60, "foot")!)).toBe(30);
    roads.refreshLive(solid);
    expect(crossesAt(roads.route(34, 40, 34, 60, "foot")!)).toBe(60);
    const half = new Set([49, 50].map((y) => y * 100 + 62));
    roads.refreshLive((x, y) => a.tiles[Math.floor(y) * 100 + Math.floor(x)] === Tile.Solid && !half.has(Math.floor(y) * 100 + Math.floor(x)));
    expect(crossesAt(roads.route(34, 40, 34, 60, "foot")!)).toBe(30);
    roads.refreshLive(solid);
    expect(crossesAt(roads.route(34, 40, 34, 60, "car")!)).toBe(30);
  });
});
