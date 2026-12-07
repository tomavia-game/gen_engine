/**
 * #16: quest givers can be reached and talked to. In every interior and at every place
 * in the open area, the people stand where the player can walk up to them, authored
 * objects (signs, garages, chests) stand more than GIVER_GAP tiles from them so E talks
 * to the person, and building doors are wider than one cell.
 */
import { describe, expect, it } from "vitest";
import { Tile, type Area, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "../build";
import { GIVER_GAP } from "./interior";

const fixtures = Object.entries(OPEN_FIXTURES) as [string, GameSpec][];

const cell = (v: number) => Math.floor(v);
const gap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.max(Math.abs(cell(a.x) - cell(b.x)), Math.abs(cell(a.y) - cell(b.y)));

/** Steps on foot from a point to every cell reachable through empty tiles. */
function steps(a: Area, from: { x: number; y: number }): Map<number, number> {
  const seen = new Map<number, number>();
  const q = [cell(from.y) * a.w + cell(from.x)];
  seen.set(q[0]!, 0);
  for (let k = 0; k < q.length; k++) {
    const i = q[k]!;
    const x = i % a.w, y = (i - x) / a.w;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= a.w || ny >= a.h) continue;
      const j = ny * a.w + nx;
      if (seen.has(j) || a.tiles[j] !== Tile.Empty) continue;
      seen.set(j, seen.get(i)! + 1);
      q.push(j);
    }
  }
  return seen;
}

describe.each(fixtures)("%s givers", (name, spec) => {
  const objectIds = new Set(spec.objects.map((o) => o.id));
  for (const seed of [1, 2, 3]) {
    const world = buildWorld(spec, seed);
    const open = world.areas.open!;

    it(`seed ${seed}: people in interiors stand on the player's side, with no object beside them`, () => {
      let people = 0;
      for (const a of Object.values(world.areas)) {
        if (a.parent !== "open" || !a.anchors["from:open"]) continue;
        const npcs = a.spawns.filter((s) => s.kind === "npc");
        if (!npcs.length) continue;
        const from = a.anchors["from:open"]!;
        const reach = steps(a, from);
        for (const n of npcs) {
          people++;
          // Walking in from the door reaches a cell beside them with no detour around a counter.
          const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => reach.get((cell(n.y) + dy!) * a.w + cell(n.x) + dx!) ?? Infinity);
          const straight = Math.abs(cell(n.x) - cell(from.x)) + Math.abs(cell(n.y) - cell(from.y));
          expect(Math.min(...near), `${a.id}: ${n.ref} is out of the player's way in`).toBeLessThanOrEqual(straight + 2);
          for (const o of a.spawns.filter((s) => s.kind === "object")) expect(gap(n, o), `${a.id}: ${o.ref} stands beside ${n.ref}`).toBeGreaterThan(GIVER_GAP);
        }
      }
      // The city has givers indoors (shops, an armory); the survival world's stand outside.
      if (name === "open_saltmarrow") expect(people).toBeGreaterThan(0);
    });

    it(`seed ${seed}: authored objects in the open area keep clear of people`, () => {
      const npcs = open.spawns.filter((s) => s.kind === "npc");
      for (const o of open.spawns.filter((s) => s.kind === "object" && objectIds.has(s.ref)))
        for (const n of npcs) expect(gap(n, o), `${o.ref} stands beside ${n.ref}`).toBeGreaterThan(GIVER_GAP);
    });

    it(`seed ${seed}: building doors are wider than one cell`, () => {
      const doors = open.exits.filter((e) => world.areas[e.toArea]?.parent === "open");
      expect(doors.length).toBeGreaterThan(0);
      for (const e of doors) expect(e.rect.w * e.rect.h, e.id).toBeGreaterThan(1);
    });
  }
});
