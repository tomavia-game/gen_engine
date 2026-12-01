import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseSpec, type GameBundle } from "@gen/spec";
import { staticCheck } from "@gen/verify";

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../examples");

describe("committed example bundles", () => {
  for (const name of readdirSync(dir)) {
    it(`${name} parses and passes static checks`, () => {
      const bundle = JSON.parse(readFileSync(path.join(dir, name, "bundle.json"), "utf8")) as GameBundle;
      const spec = parseSpec(bundle.spec);
      expect(staticCheck(spec).issues.filter((i) => i.severity === "error" && !i.fixed)).toEqual([]);
      // Generated games carry their title card; fixture samples have none.
      if (!name.startsWith("fixture_")) {
        expect(bundle.assets.slots.titlecard?.url).toBe("assets/titlecard.jpg");
        expect(spec.look.titleCard).toBe("gen:titlecard");
      }
      // Every slot points at an asset the bundle carries.
      for (const s of Object.values(bundle.assets.slots)) expect(bundle.assets.assets[s.asset], s.asset).toBeTruthy();
    });
  }
});
