/** V1 presentation helpers that run without a browser: the HUD's food row order and the animal colours. */
import { describe, expect, it } from "vitest";
import { addWild } from "@gen/sim/open/wild/test-helpers";
import { parseSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { heldFoods } from "../../../ui/open/flesh/WildHud";
import { lookColor } from "./wildArt";

describe("wild presentation", () => {
  it("the food row lists held foods, most filling first", () => {
    const s = parseSpec(OPEN_FIXTURES.open_sundered_vale);
    addWild(s);
    const row = heldFoods(s, { raw_venison: 2, roast_venison: 1, wheat: 4, oak_log: 9 });
    expect(row.map((f) => f.id)).toEqual(["roast_venison", "wheat", "raw_venison"]);
    expect(heldFoods(s, {})).toEqual([]);
  });

  it("an animal is drawn in the colour its look names", () => {
    expect(lookColor("orange fox pup")).toBe(lookColor("ginger"));
    expect(lookColor("white goat")).not.toBe(lookColor("shaggy brown pony"));
    expect(lookColor("something")).toMatch(/^#[0-9a-f]{6}$/);
  });
});
