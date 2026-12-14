/** What breaks a boss's shield (#136), on the shipped Tick Tock Climb. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { shieldElsewhere } from "./shield";

const bundle = JSON.parse(readFileSync(fileURLToPath(new URL("../../../docs/study/2026-12-14/bundles/clockwork-mouse.json", import.meta.url)), "utf8"));

describe("text.shield_source (#136)", () => {
  it("the Cog Toss text that sends the player to the Chime Bells is found", () => {
    const lines = shieldElsewhere(parseSpec(bundle.spec ?? bundle));
    expect(lines.some((l) => /^items\[\d+\]/.test(l.path) && l.names.some((n) => /Chime Bell/.test(n)))).toBe(true);
  });
  it("the reference games have none", () => {
    for (const fx of Object.values(FIXTURES)) expect(shieldElsewhere(fx)).toEqual([]);
  });
});
