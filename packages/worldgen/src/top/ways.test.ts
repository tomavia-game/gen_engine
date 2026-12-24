import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GEN_OWN_STAIRS, parseSpec, type GameSpec } from "@gen/spec";
import { buildWorld, checkWorld } from "../index";
import { crossedWays } from "./ways";

const load = (file: string): GameSpec => { const raw = JSON.parse(readFileSync(new URL(`../../../../${file}`, import.meta.url), "utf8")); return parseSpec(raw.spec ?? raw); };
const GAMES = {
  "hotel-heron": load("packages/verify/src/fixtures/hotel-heron.spec.json"),
  "sunken-library": load("docs/study/2026-12-16/bundles/sunken-library.json"),
  "museum-night": load("docs/study/2026-12-23/bundles/museum-night.json"),
  "pharaoh-tiles": load("docs/study/2026-12-23/bundles/pharaoh-tiles.json"),
};
const at = (s: GameSpec, gen?: number): GameSpec => ({ ...s, meta: { ...s.meta, gen } });
const crossed = (s: GameSpec, seed: number) => Object.values(buildWorld(s, seed).areas).flatMap((a) => crossedWays(a).map((c) => `${a.id}: ${c.from} to ${c.to}`));

describe("the way on never lies on the way back", () => {
  it("finds the cellar stairs in the one corridor out of the Guest Wing's last room, and no error for the stored game", () => {
    const old = at(GAMES["hotel-heron"]);
    expect(crossed(old, 2)).toEqual(["guest_wing: from:wine_cellar to hotel_lobby"]);
    const world = buildWorld(old, 2);
    const ways = (s: GameSpec) => checkWorld(s, world).issues.filter((i) => i.what.includes("runs through another exit"));
    expect(ways(old)).toEqual([]);
    expect(ways(at(old, GEN_OWN_STAIRS))).toHaveLength(1);
  });

  it.each(Object.entries(GAMES))("%s: the stairs stand in wall of their own on every seed", (_name, spec) => {
    for (let seed = 1; seed <= 12; seed++) {
      const s = at(spec, GEN_OWN_STAIRS);
      expect(crossed(s, seed), `seed ${seed}`).toEqual([]);
      expect(checkWorld(s, buildWorld(s, seed)).issues.filter((i) => i.what.startsWith("exit")), `seed ${seed}`).toEqual([]);
    }
  });
});
