import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { VisualCoverage } from "@gen/spec";
import { libraryManifest } from "../testing/stateArt";
import { resolveAssetsOffline } from "../assets/offline";
import { resolveStateSlots } from "../assets/states";
import { baseCoverage, type SpriteOutcome } from "./base";
import { planVisuals } from "./plan";

const here = path.dirname(fileURLToPath(import.meta.url));

function stored(v: VisualCoverage): VisualCoverage {
  const { ms: _ms, ...rest } = v;
  return JSON.parse(JSON.stringify(rest)) as VisualCoverage;
}

function sides(): VisualCoverage {
  const side = FIXTURES.side_emberwake!;
  const r = resolveAssetsOffline(side, libraryManifest, "");
  resolveStateSlots(side, libraryManifest, r.slots);
  r.slots.player = { asset: "gen:player", url: "u" };
  delete r.slots[`enemy:${side.enemies[0]!.id}`];
  const outcomes = new Map<string, SpriteOutcome>([
    ["player", { outcome: "generated", why: "made", judged: "passed" }],
    [`enemy:${side.enemies[1]!.id}`, { outcome: "allowance", why: "the game's image count went to slots ranked above it" }],
    [`enemy:${side.enemies[2]!.id}`, { outcome: "rejected", why: "the judge of kind saw another kind of thing" }],
  ]);
  const fits = new Map([[`enemy:${side.enemies[1]!.id}`, "poor" as const], [`enemy:${side.enemies[2]!.id}`, "poor" as const]]);
  const base = baseCoverage(side, r, libraryManifest, { fits, outcomes });
  return stored(planVisuals(side, r, libraryManifest, { base, stateImages: [] }));
}

function city(): VisualCoverage {
  const spec = OPEN_FIXTURES.open_saltmarrow!;
  const r = resolveAssetsOffline(spec, libraryManifest, "");
  resolveStateSlots(spec, libraryManifest, r.slots);
  return stored(planVisuals(spec, r, libraryManifest, { base: baseCoverage(spec, r, libraryManifest) }));
}

describe("the creator's page samples", () => {
  for (const [name, make] of [["side_emberwake", sides], ["open_saltmarrow", city]] as const) {
    it(`samples/coverage.${name}.json is what the plan makes today`, () => {
      const file = path.join(here, "samples", `coverage.${name}.json`);
      const now = make();
      if (process.env.UPDATE_VISUAL_SAMPLES === "1" || !existsSync(file)) writeFileSync(file, `${JSON.stringify(now, null, 1)}\n`);
      expect(JSON.parse(readFileSync(file, "utf8"))).toEqual(now);
    });
  }
});
