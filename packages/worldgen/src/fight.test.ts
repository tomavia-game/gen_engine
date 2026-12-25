import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GEN_FIGHT_PLACES, parseSpec, type GameSpec } from "@gen/spec";
import { buildWorld, checkWorld, fightPlaces } from "./index";

const root = path.join(__dirname, "../../..");
const load = (file: string): GameSpec => parseSpec((JSON.parse(readFileSync(path.join(root, file), "utf8")) as { spec: unknown }).spec);
const heart = load("docs/study/2026-12-23/bundles/white-cell.json");
const beetle = load("packages/pipeline/smoke-results/reliability-b/a_twin_stick_shooter_where_a_tiny_robot_defends.json");
const atVersion = (spec: GameSpec, gen: number, mut?: (s: GameSpec) => void): GameSpec => {
  const s = structuredClone(spec);
  s.meta.gen = gen;
  mut?.(s);
  return s;
};
const hash = (spec: GameSpec) => createHash("sha256").update(JSON.stringify(buildWorld(spec, spec.meta.seed))).digest("hex").slice(0, 16);
const inside = (spec: GameSpec, region: string, landmark: string, seed = spec.meta.seed) => {
  const area = buildWorld(spec, seed).areas[region]!;
  const p = area.anchors[landmark]!;
  return area.rooms.filter((r) => r.seal).some(({ rect: q }) => p.x >= q.x && p.x < q.x + q.w && p.y >= q.y && p.y <= q.y + q.h);
};

describe("a place the fight's own rules use stands in the fight (#328)", () => {
  it("names the two places of Heart Guard", () => {
    expect(fightPlaces(heart, heart.regions[0]!)).toEqual([{ id: "vein_mouths", sends: true }, { id: "valve_ring", sends: false }]);
    expect(fightPlaces(heart, heart.regions[1]!)).toEqual([]);
  });

  it("puts both in the arena on eight seeds, and version 2 leaves them in the yard", () => {
    for (const seed of [heart.meta.seed, 1, 2, 3, 4, 5, 6, 7]) for (const id of ["vein_mouths", "valve_ring"]) {
      expect(inside(atVersion(heart, 2), "heart_chamber", id, seed), `${id} ${seed} v2`).toBe(false);
      expect(inside(atVersion(heart, GEN_FIGHT_PLACES), "heart_chamber", id, seed), `${id} ${seed}`).toBe(true);
      const spec = atVersion(heart, GEN_FIGHT_PLACES);
      expect(checkWorld(spec, buildWorld(spec, seed)).issues, `${seed}`).toEqual([]);
    }
  });

  it("takes what stands at the place along and leaves the person in the yard", () => {
    const area = buildWorld(atVersion(heart, GEN_FIGHT_PLACES)).areas.heart_chamber!;
    const spot = (ref: string) => area.spawns.find((s) => s.ref === ref)!;
    for (const ref of ["heart_portal", "ring_chest", "sign_heart"]) expect(spot(ref).y, ref).toBeLessThan(55);
    for (const ref of ["captain_tess", "pip"]) expect(spot(ref).y, ref).toBeGreaterThan(57);
  });

  it("leaves a place alone when a stage sends the player to the person there, or when it holds what a gate before the fight needs", () => {
    const talk = atVersion(heart, GEN_FIGHT_PLACES, (s) => { s.quests[0]!.stages[0]!.objective = { type: "talk", ref: "captain_tess", to: "", n: 1 }; });
    expect(fightPlaces(talk, talk.regions[0]!).map((p) => p.id)).toEqual(["vein_mouths"]);
    const locked = atVersion(heart, GEN_FIGHT_PLACES, (s) => { s.regions[0]!.beats.splice(3, 0, { beat: "key_door", ref: "" }); });
    expect(fightPlaces(locked, locked.regions[0]!).map((p) => p.id)).toEqual(["vein_mouths"]);
  });

  it("holds in a side arena too", () => {
    const side = atVersion(heart, GEN_FIGHT_PLACES, (s) => { s.meta.view = "side"; for (const r of s.regions) r.layout = "side_arena"; });
    for (const seed of [1, 2, 3, 4]) for (const id of ["vein_mouths", "valve_ring"]) {
      expect(inside(side, "heart_chamber", id, seed), `${id} ${seed}`).toBe(true);
      expect(inside(atVersion(side, 2), "heart_chamber", id, seed), `${id} ${seed} v2`).toBe(false);
    }
  });

  it("a stored arena with such a rule builds as before without the version", () => {
    expect(beetle.meta.gen).toBeUndefined();
    expect(fightPlaces(beetle, beetle.regions.find((r) => r.layout === "top_arena")!).length).toBeGreaterThan(0);
    expect(hash(beetle)).toBe("f0b5ec01100d0990");
  });
});
