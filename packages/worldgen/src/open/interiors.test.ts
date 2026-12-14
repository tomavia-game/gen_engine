/**
 * Issue #144, the generator's part: every area inside an open world (a landmark's room, an ordinary
 * building's room, a special region) names the open area as its parent, and the open area holds an exit
 * into it, so the HUD can put the player on the open map at that door while they are inside. Ordinary
 * buildings also carry the door and interior on their `buildings` record, as landmarks do on their POI.
 * (Drawing that map, the dark surround outside a room and the room's floor art are the runtime's and the
 * asset library's: see docs/OPENWORLD.md, "Interiors on the map".)
 */
import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "../build";

describe.each(Object.entries(OPEN_FIXTURES))("%s interiors", (_name, spec) => {
  it("every area but the open one hangs off the open area through an exit there", () => {
    const w = buildWorld(spec!, 1);
    const open = w.areas.open!;
    let rooms = 0;
    for (const [id, a] of Object.entries(w.areas)) {
      if (a === open || a.parent !== "open") continue;
      rooms++;
      const exit = open.exits.find((e) => e.toArea === id);
      expect(exit, `${id}: an exit in the open area`).toBeDefined();
      const b = open.open!.buildings.find((x) => x.interior === id);
      const poi = open.open!.pois.find((p) => p.interior === id);
      if (id.startsWith("int_b")) expect(b?.door, `${id}: its building's door`).toBeDefined();
      if (poi) expect(poi.door, `${id}: its place's door`).toBeDefined();
    }
    expect(rooms).toBeGreaterThan(0);
  });
});
