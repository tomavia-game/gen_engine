/**
 * The leak of a door is a warning only when the way back is proven inside the injection: the exit beyond the door
 * checks the same lock, and a third run, started where the leak left the player with the door shut and nothing it
 * wants held, gets back to the near side. Otherwise a player past the door early is stuck between a shut door and
 * a shut exit, and the leak stays an error (review of b8cfe557).
 */
import { describe, expect, it } from "vitest";
import { parseSpec, Tile, type BuiltWorld } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { checkGates, INJECT_LIMITS } from "./inject";

const hints = { flags: new Set<string>(), steps: [] } as never;
const leakOf = (r: ReturnType<typeof checkGates>, door: string) => r.issues.find((i) => i.code === "inject.gate_leaks" && i.message.includes(`door ${door} `));

/** Lanternfox's marsh road: the Cellar Key door in the wall, with a gap cut beside it (a leak both ways). */
function marsh(exitTo: string, n: number): { spec: ReturnType<typeof parseSpec>; world: BuiltWorld } {
  const spec = parseSpec(FIXTURES.top_lanternfox!);
  const world = buildWorld(spec, spec.meta.seed);
  const a = world.areas.marsh_road!;
  for (const y of [19, 20]) for (const x of [53, 54]) a.tiles[y * a.w + x] = Tile.Empty;
  a.exits.find((e) => e.toArea === exitTo)!.gate = { kind: "key", ref: "cellar_key", n };
  return { spec, world };
}

describe("a leaking door and the way back", () => {
  it("the exit beyond holds the same lock and the player can walk back: a warning", () => {
    const { spec, world } = marsh("lowmarsh", 1);
    const leak = leakOf(checkGates(spec, world, spec.meta.seed, hints, INJECT_LIMITS), "mill_door");
    expect(leak?.severity).toBe("warn");
    expect(leak?.message).toMatch(/the player can get back/);
  });
  it("the exit beyond asks for another count of the item: an error", () => {
    const { spec, world } = marsh("lowmarsh", 2);
    expect(leakOf(checkGates(spec, world, spec.meta.seed, hints, INJECT_LIMITS), "mill_door")?.severity).toBe("error");
  });
  it("the same lock sits on another exit of the area, not the one beyond the door: an error", () => {
    const { spec, world } = marsh("mill_cellars", 1);
    expect(leakOf(checkGates(spec, world, spec.meta.seed, hints, INJECT_LIMITS), "mill_door")?.severity).toBe("error");
  });
  it("the way round is a drop the player cannot climb back: an error, even with the same lock on the exit beyond", () => {
    // Emberwake's summit: the door under the pillar gets a key gate; a ladder on the near side reaches a passage
    // cut through the pillar's top, and the far side has nothing to climb back up by.
    const spec = parseSpec(FIXTURES.side_emberwake!);
    const world = buildWorld(spec, spec.meta.seed);
    const a = world.areas.summit!;
    const gate = { kind: "key", ref: "beacon_key", n: 1 };
    const door = a.spawns.find((s) => s.ref === "summit_door_o2")!;
    door.props = { ...door.props, gate };
    delete door.room;
    const set = (x: number, y: number, t: number) => { a.tiles[y * a.w + x] = t; };
    for (let x = 25; x <= 39; x++) { set(x, 22, Tile.Empty); set(x, 20, Tile.Empty); }
    for (let y = 12; y <= 17; y++) for (const x of [19, 20]) set(x, y, Tile.Empty);
    for (let y = 12; y <= 23; y++) set(16, y, Tile.Ladder);
    a.exits.push({ id: "beyond", toArea: "frozen_stair", rect: { x: a.w - 1, y: 19, w: 1, h: 4 }, gate } as never);
    const leak = leakOf(checkGates(spec, world, spec.meta.seed, hints, INJECT_LIMITS), "summit_door_o2");
    expect(leak).toBeDefined();
    expect(leak!.severity).toBe("error");
  });
});
