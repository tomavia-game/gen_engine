/**
 * Every enabled district style is implemented by the generator: it has an entry
 * in STYLES and a district of that style builds and passes the world check.
 */
import { describe, expect, it } from "vitest";
import { DISTRICT_STYLES, available, parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "../build";
import { checkWorld } from "../check";
import { STYLES } from "./styles";

/** The city fixture with its Palm Heights district restyled (and the survival one for natural styles). */
function withStyle(style: string): GameSpec {
  const urban = !!STYLES[style]?.urban;
  const base = urban ? OPEN_FIXTURES.open_saltmarrow! : OPEN_FIXTURES.open_sundered_vale!;
  const id = urban ? "palm_heights" : "mirefen";
  const json = JSON.parse(JSON.stringify(base));
  for (const r of json.regions) if (r.id === id) r.district.style = style;
  return parseSpec(json);
}

describe("district styles", () => {
  const styles = available(DISTRICT_STYLES);
  it("every style is enabled and implemented", () => {
    expect(styles.sort()).toEqual(Object.keys(DISTRICT_STYLES).sort());
    for (const s of styles) expect(STYLES[s], s).toBeDefined();
  });
  for (const style of styles) {
    it(`${style} builds a district that passes the world check`, () => {
      const spec = withStyle(style);
      for (const seed of [1, 2]) {
        const w = buildWorld(spec, seed);
        const rep = checkWorld(spec, w);
        expect(rep.ok, `${style} seed ${seed}\n${rep.issues.slice(0, 6).map((i) => `[${i.area}] ${i.kind}: ${i.what}`).join("\n")}`).toBe(true);
        expect(w.areas.open!.open!.districts.some((d) => d.style === style)).toBe(true);
      }
    });
  }
});
