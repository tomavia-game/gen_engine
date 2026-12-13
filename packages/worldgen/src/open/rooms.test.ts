/**
 * #27: rooms match their signs. Each kind of interior asks for the room pieces of its kind
 * (`slot.prop(biome, "furniture", place)`), and never for another room's.
 */
import { describe, expect, it } from "vitest";
import { slot } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildPoiInterior } from "./interior";

const spec = OPEN_FIXTURES.open_saltmarrow!;
const PLACES = ["shop", "clinic", "station", "home", "hangout", "workshop"];

function pieces(kind: string): string[] {
  const area = buildPoiInterior({ spec, id: `int_${kind}`, poi: { id: `poi_${kind}`, kind, name: kind }, district: { id: "d", biome: "downtown", palette: "p" }, seed: 3 });
  return [...new Set(area.decor.map((d) => d.key).filter((k) => k.split(":").length === 4))];
}

describe("interiors are furnished by their kind (#27)", () => {
  it.each([
    ["clinic", "clinic"],
    ["shop", "shop"],
    ["station", "station"],
    ["hangout", "hangout"],
    ["workshop", "workshop"],
    ["safehouse", "home"],
    ["home", "home"],
  ])("a %s asks for %s pieces and no other room's", (kind, place) => {
    const keys = pieces(kind);
    expect(keys).toContain(slot.prop("downtown", "furniture", place));
    for (const other of PLACES.filter((p) => p !== place)) expect(keys).not.toContain(slot.prop("downtown", "furniture", other));
  });

  it("an armory and a garage keep their racks and bays", () => {
    expect(pieces("armory")).toEqual([]);
    expect(pieces("garage")).toEqual([]);
  });
});
