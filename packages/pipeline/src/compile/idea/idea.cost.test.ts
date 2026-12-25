import { expect, it, vi } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { compile } from "../compile";
import { decompile } from "../decompile";
import { boldConcept, boldParts } from "../../testing/ideas";

const cost = vi.hoisted(() => ({ checks: 0, worlds: 0 }));
vi.mock("@gen/verify", async (original) => {
  const real = await original<typeof import("@gen/verify")>();
  return {
    ...real,
    createStaticCheck: (o: Parameters<typeof real.createStaticCheck>[0]) => {
      const check = real.createStaticCheck(o);
      return (...a: Parameters<typeof check>) => { cost.checks++; return check(...a); };
    },
  };
});
vi.mock("@gen/worldgen", async (original) => {
  const real = await original<typeof import("@gen/worldgen")>();
  return { ...real, buildWorld: (...a: Parameters<typeof real.buildWorld>) => { cost.worlds++; return real.buildWorld(...a); } };
});

const spent = (run: () => unknown) => {
  cost.checks = 0;
  cost.worlds = 0;
  run();
  return { ...cost };
};

it("the parts of a concept cost no check and no world of their own", () => {
  const top = FIXTURES.top_lanternfox!;
  const base = { seed: 7, ...decompile(top) };
  const plain = spent(() => compile(base));
  const bold = spent(() => compile({ ...base, hud: undefined, idea: { concept: boldConcept(top, { shape: "clock" }), parts: boldParts(top) } }));
  expect(bold.checks).toBeLessThanOrEqual(plain.checks + 1);
  expect(bold.worlds).toBeLessThanOrEqual(Math.max(1, plain.worlds));
});
