import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseSpec, type GameBundle } from "@gen/spec";
import { staticIssues } from "./checks/static";

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../examples");

describe("committed example bundles", () => {
  for (const name of readdirSync(dir)) {
    it(`${name} parses and passes static checks`, () => {
      const bundle = JSON.parse(readFileSync(path.join(dir, name, "bundle.json"), "utf8")) as GameBundle;
      const spec = parseSpec(bundle.spec);
      expect(staticIssues(spec).issues.filter((i) => i.severity === "error")).toEqual([]);
      expect(bundle.assets.slots.titlecard?.url).toBe("assets/titlecard.webp");
      expect(spec.look.titleCard).toBe("gen:titlecard");
    });
  }
});
