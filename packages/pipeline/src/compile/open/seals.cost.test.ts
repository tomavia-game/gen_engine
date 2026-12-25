import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { parseSpec } from "@gen/spec";
import { gateFix } from "../../stages/repair";

const cost = vi.hoisted(() => ({ states: 0 }));
vi.mock("@gen/verify", async (original) => {
  const real = await original<typeof import("@gen/verify")>();
  return { ...real, search: (...a: Parameters<typeof real.search>) => { const r = real.search(...a); cost.states += r.nodes.length; return r; } };
});

it("proving a stored finale's seal stops once the place is entered", () => {
  const s = parseSpec(JSON.parse(readFileSync(new URL("../../../smoke-results/flesh-c/make_minecraft.json", import.meta.url), "utf8")).spec);
  expect(gateFix.apply(s).changes.join(" ")).toMatch(/where the story ends, was open from the start/);
  expect(cost.states).toBeLessThanOrEqual(20_000);
});
