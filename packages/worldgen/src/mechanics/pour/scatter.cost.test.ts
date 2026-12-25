import { expect, it, vi } from "vitest";
import { STUFF_DRESS, type SubstanceId } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";

const asked = vi.hoisted(() => ({ world: 0, side: 0, top: 0 }));
vi.mock("../../check", async (real) => {
  const m = await real<typeof import("../../check")>();
  return { ...m, checkWorld: (...a: Parameters<typeof m.checkWorld>) => (asked.world++, m.checkWorld(...a)) };
});
vi.mock("../../check/side", async (real) => {
  const m = await real<typeof import("../../check/side")>();
  return { ...m, sideReach: (...a: Parameters<typeof m.sideReach>) => (asked.side++, m.sideReach(...a)) };
});
vi.mock("../../check/top", async (real) => {
  const m = await real<typeof import("../../check/top")>();
  return { ...m, topReach: (...a: Parameters<typeof m.topReach>) => (asked.top++, m.topReach(...a)) };
});

it("asks a fixed number of questions of a world, however much is laid in it", async () => {
  const { buildWorld } = await import("../../build");
  for (const id of ["side_emberwake", "top_lanternfox"]) for (const substance of ["fire", "cold"] as SubstanceId[]) {
    const plain = structuredClone(FIXTURES[id]!);
    const spec = structuredClone(plain);
    spec.signature = { name: "The Jar", rule: "", lesson: "", power: "pour", substance, use: "tap", limit: "free", strength: 3, price: "none", twists: [], finale: "mastery" };
    const count = (s: typeof spec) => {
      Object.assign(asked, { world: 0, side: 0, top: 0 });
      buildWorld(s, 1);
      return { ...asked };
    };
    const before = count(plain);
    const after = count(spec);
    expect(after.world - before.world).toBeLessThanOrEqual(2);
    const perArea = (STUFF_DRESS.ponds + 1) * STUFF_DRESS.arrivals + 2 * STUFF_DRESS.arrivals;
    expect(after.side + after.top - before.side - before.top).toBeLessThanOrEqual(perArea * (spec.regions.length + 1));
  }
});
