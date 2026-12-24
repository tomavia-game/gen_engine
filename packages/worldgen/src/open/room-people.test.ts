import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GEN_ROOM_PEOPLE, parseSpec, type BuiltWorld, type GameSpec } from "@gen/spec";
import { buildWorld, checkWorld, hiddenPeople } from "../index";

const stored = (file: string): GameSpec => parseSpec((JSON.parse(readFileSync(join(__dirname, "../../../../docs/study", file), "utf8")) as { spec: unknown }).spec);
const at = (spec: GameSpec, gen: number): GameSpec => ({ ...structuredClone(spec), meta: { ...spec.meta, gen } });
const rooms = (world: BuiltWorld) => Object.values(world.areas).filter((a) => a.id.startsWith("int_"));
const apart = (world: BuiltWorld) => Object.values(world.areas).filter((a) => a.parent === "open");
const hidden = (spec: GameSpec, world: BuiltWorld) => rooms(world).flatMap((a) => hiddenPeople(a, spec).map((p) => p.spawn.ref));
const hash = (world: BuiltWorld) => createHash("sha256").update(JSON.stringify(rooms(world))).digest("hex").slice(0, 16);

const GAMES = [
  ["2026-12-14/bundles/ringside-couriers.json", "pim", "28689a6322657ab4"],
  ["2026-12-14-b/bundles/ice-shelf.json", "brann", "87f3aa9109ae35d6"],
  ["2026-12-17/bundles/last-ferry.json", "teague", "e132f61e47865a8c"],
  ["2026-12-14/bundles/cannery-row.json", "lou_gatto", "51a8a2892fd2aa91"],
] as const;

describe.each(GAMES)("people in the rooms of an open world (#327): %s", (file, who, rec) => {
  const old = stored(file);
  const world = buildWorld(old);

  it("the stored game builds its rooms as before", () => {
    expect(old.meta.gen).toBeUndefined();
    expect(hash(world)).toBe(rec);
  });

  it("the stored room hides its person, which the check reports from GEN_ROOM_PEOPLE on", () => {
    expect(hidden(old, world)).toEqual([who]);
    expect(checkWorld(old, world).issues.filter((i) => i.kind === "hidden")).toEqual([]);
    expect(checkWorld(at(old, GEN_ROOM_PEOPLE), world).issues.filter((i) => i.kind === "hidden").map((i) => i.area)).toHaveLength(1);
  });

  it("a new game shows everyone in its rooms, on several seeds", () => {
    const spec = at(old, GEN_ROOM_PEOPLE);
    for (const seed of [spec.meta.seed, 1, 2, 3, 7]) {
      const w = buildWorld(spec, seed);
      expect(rooms(w).length).toBeGreaterThan(0);
      expect(apart(w).flatMap((a) => hiddenPeople(a, spec)), `seed ${seed}`).toEqual([]);
      expect(checkWorld(spec, w).issues.filter((i) => apart(w).some((a) => a.id === i.area)), `seed ${seed}`).toEqual([]);
    }
  });
});
