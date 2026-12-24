import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { parseSpec } from "@gen/spec";
import { mechanicPromiseHits } from "./mechanics";

const cost = vi.hoisted(() => ({ names: 0 }));
vi.mock("./text", async (original) => {
  const real = await original<typeof import("./text")>();
  return { ...real, namesPhrase: (...a: Parameters<typeof real.namesPhrase>) => { cost.names++; return real.namesPhrase(...a); } };
});

it("the names that hold an enemy's name are looked up once per enemy, not once per sentence", () => {
  const s = parseSpec(JSON.parse(readFileSync(new URL("../../../docs/study/2026-12-14/bundles/cannery-row.json", import.meta.url), "utf8")).spec);
  mechanicPromiseHits(s);
  expect(cost.names).toBeLessThanOrEqual(20_000);
});
