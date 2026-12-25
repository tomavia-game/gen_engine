import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { countWorld } from "@gen/verify/dynamic/count";
import { buildWorld } from "@gen/worldgen";
import { compile } from "../compile";

it("an altar at home counts what the missions hand out before it is used, and still finds a real shortage (Raft Home)", () => {
  const g = JSON.parse(readFileSync(new URL("../../../smoke-results/round-f/i_wash_up_alone_on_a_tropical_island_after_a_shi.json", import.meta.url), "utf8"));
  const { spec } = compile({ seed: g.spec.meta.seed, axes: g.axes, ...g.sections });
  const dock = spec.objects.find((x) => x.id === "raft_altar")!;
  expect(dock.gate).toMatchObject({ kind: "items", ref: "raft_part", n: 3 });
  const short = () => countWorld(spec, buildWorld(spec, spec.meta.seed)).shortfalls.map((s) => [s.item, s.need]);
  expect(short()).toEqual([]);
  dock.gate!.n = 40;
  expect(short()).toEqual([["raft_part", 40]]);
}, 60_000);
