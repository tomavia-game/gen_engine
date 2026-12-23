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
