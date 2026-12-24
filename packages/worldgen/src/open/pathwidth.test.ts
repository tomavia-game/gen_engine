import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GEN_PATH_WIDTH, Tile, parseSpec, type Area, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "../build";
import { checkWorld } from "../check";

const file = path.resolve(__dirname, "../../../../docs/study/2026-12-23/bundles/savanna-lens.json");
const TRUCK = 2.05;
const WALKER = 0.6;

function safari(gen?: number): GameSpec {
  const spec = parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
  if (gen) spec.meta.gen = gen;
  return spec;
}

function outOfReach(a: Area, size: number): string[] {
  const Q = 2, W = a.w * Q, H = a.h * Q, r = size / 2 - 1e-4;
  const shut = (t: number) => t === Tile.Solid || t === Tile.Breakable || t === Tile.Water || t === Tile.Low || t === Tile.Pit;
  const free = (x: number, y: number) => {
    for (let ty = Math.floor(y - r); ty <= Math.floor(y + r); ty++)
      for (let tx = Math.floor(x - r); tx <= Math.floor(x + r); tx++) if (tx < 0 || ty < 0 || tx >= a.w || ty >= a.h || shut(a.tiles[ty * a.w + tx]!)) return false;
    return true;
  };
  const seen = new Uint8Array(W * H);
  const s = a.anchors.start!;
  const queue: number[] = [];
  for (let y = Math.round((s.y - 2) * Q); y <= (s.y + 2) * Q; y++)
    for (let x = Math.round((s.x - 2) * Q); x <= (s.x + 2) * Q; x++) if (!seen[y * W + x] && free(x / Q, y / Q)) (seen[y * W + x] = 1), queue.push(y * W + x);
  for (let h = 0; h < queue.length; h++) {
    const i = queue[h]!, x = i % W, y = (i - x) / W;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, ny = y + dy, j = ny * W + nx;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[j] || !free(nx / Q, ny / Q)) continue;
      seen[j] = 1;
      queue.push(j);
    }
  }
  const near = (p: { x: number; y: number }) => queue.some((i) => Math.hypot((i % W) / Q - p.x, Math.floor(i / W) / Q - p.y) <= 6);
  return a.open!.pois.filter((p) => p.door && !near(p.door)).map((p) => p.id);
}

describe("GEN_PATH_WIDTH: a path through cliffs and over water is as wide as the widest vehicle needs", () => {
  it("a stored game keeps the world it has, narrow places included", () => {
    expect(outOfReach(buildWorld(safari(), 3).areas.open!, TRUCK)).toContain("eagle_ledge");
    expect(JSON.stringify(buildWorld(safari(GEN_PATH_WIDTH - 1), 3))).toBe(JSON.stringify(buildWorld(safari(), 3)));
  });

  it("every place of the safari can be reached with the truck, in ten worlds", () => {
    for (let seed = 1; seed <= 10; seed++) expect(outOfReach(buildWorld(safari(GEN_PATH_WIDTH), seed).areas.open!, TRUCK), `seed ${seed}`).toEqual([]);
  }, 60_000);

  it.each(Object.entries(OPEN_FIXTURES) as [string, GameSpec][])("%s: no gate is opened for a walker, and the world check says what it said", (_, stored) => {
    const spec = structuredClone(stored);
    spec.meta.gen = GEN_PATH_WIDTH;
    for (let seed = 1; seed <= 5; seed++) {
      const was = buildWorld(stored, seed), now = buildWorld(spec, seed);
      expect(outOfReach(now.areas.open!, WALKER), `seed ${seed}`).toEqual(outOfReach(was.areas.open!, WALKER));
      expect(checkWorld(spec, now).issues, `seed ${seed}`).toEqual(checkWorld(stored, was).issues);
    }
  }, 60_000);
});
