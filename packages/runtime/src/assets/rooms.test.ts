import { describe, expect, it } from "vitest";
import { belongsIndoors, biomeLook, objectKey, placeLook, roomSurface } from "./biomes";

const room = (biome: string) => ({ biome, layout: "top_interior" });
const street = (biome: string) => ({ biome, layout: "top_open" });

describe("a room inside a building", () => {
  it.each(["village", "forest", "desert", "snow", "harbor", "downtown", "suburbs", "city"])("in %s has a floor, walls and a ceiling, and no lawn", (biome) => {
    const look = placeLook(room(biome));
    expect(look.indoor).toBe(true);
    expect(["grass", "soil", "sand", "snow", "rock"]).not.toContain(look.floorStyle);
    expect(["grass", "soil", "sand", "snow", "rock"]).not.toContain(look.wallStyle);
  });

  it("leaves the street outside, and a place that already has a roof, as they were", () => {
    expect(placeLook(street("village"))).toBe(biomeLook("village"));
    expect(placeLook(room("factory"))).toBe(biomeLook("factory"));
  });

  it("uses a district's floorboards and refuses its grass", () => {
    const desc: Record<string, string> = {
      "terrain:village:floor": "Seamless floor texture for village: warm wooden floorboards.",
      "terrain:forest:floor": "Seamless floor texture for forest: soft green forest floor of short moss and grass.",
    };
    const lib = { choose: (k: string) => (desc[k] ? { asset: { desc: desc[k]! } } : null) };
    expect(roomSurface(lib, room("village"), ["terrain:village:floor"])).toEqual(["terrain:village:floor"]);
    expect(roomSurface(lib, room("forest"), ["terrain:forest:floor"])).toEqual([]);
    expect(roomSurface(lib, street("forest"), ["terrain:forest:floor"])).toEqual(["terrain:forest:floor"]);
    expect(belongsIndoors({ desc: "Seamless wall texture for village: white plaster and timber frame wall." })).toBe(true);
    expect(belongsIndoors(undefined)).toBe(false);
  });

  it("never stands a whole house in a room, and keeps it outside", () => {
    const lib = { has: () => false, choose: (k: string) => ({ asset: { roles: k.includes("safehouse") ? ["poi", "structure", "building"] : ["object"] } }) };
    expect(objectKey(lib, { biome: "village", room: true }, "rosas_bed", "safehouse")).toBe("objtype:safehouse:indoors");
    expect(objectKey(lib, { biome: "village", room: false }, "rosas_bed", "safehouse")).toBe("objtype:safehouse:village");
    expect(objectKey(lib, { biome: "village", room: true }, "till", "sign")).toBe("objtype:sign:village");
  });
});
