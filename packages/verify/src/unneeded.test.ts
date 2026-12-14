/** An ability the world never needs (#105), on the shipped Drowned Archive. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { unneededAbilities } from "./unneeded";

const bundle = JSON.parse(readFileSync(fileURLToPath(new URL("../../../docs/study/2026-12-14/bundles/drowned-archive.json", import.meta.url)), "utf8"));

describe("ability.unneeded (#105)", () => {
  it("the Cork Vest grants swim in a world with no swim gate", () => {
    expect(unneededAbilities(parseSpec(bundle.spec ?? bundle))).toEqual([{ ability: "swim", item: "cork_vest" }]);
  });
  it("the reference games do not warn", () => {
    for (const fx of Object.values(FIXTURES)) expect(unneededAbilities(fx)).toEqual([]);
  });
});
