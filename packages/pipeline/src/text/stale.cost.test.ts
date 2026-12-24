import { readFileSync } from "node:fs";
import { beforeEach, expect, it, vi } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { compile } from "../compile/compile";
import { decompile } from "../compile/decompile";
import { refreshText } from "./stale";

const cost = vi.hoisted(() => ({ worlds: 0 }));
vi.mock("@gen/worldgen", async (original) => {
  const real = await original<typeof import("@gen/worldgen")>();
  return { ...real, buildWorld: (...a: Parameters<typeof real.buildWorld>) => { cost.worlds++; return real.buildWorld(...a); } };
});
beforeEach(() => { cost.worlds = 0; });

const stored = (file: string): GameSpec => parseSpec(JSON.parse(readFileSync(new URL(`../../../../docs/study/${file}.json`, import.meta.url), "utf8")).spec);

it.each(["2026-12-23/bundles/rooftop-post", "2026-12-14-b/bundles/clockwork-mouse"])("the final text pass builds the shipped world once (%s)", (file) => {
  const s = stored(file);
  refreshText(s, structuredClone(s));
  expect(cost.worlds).toBe(1);
});

it.each(["2026-12-23/bundles/rooftop-post", "2026-12-17/bundles/hotel-heron"])("compile takes out enemies nothing places without building a world (%s)", (file) => {
  const s = stored(file);
  compile({ ...decompile(s), seed: s.meta.seed });
  expect(cost.worlds).toBe(0);
});
