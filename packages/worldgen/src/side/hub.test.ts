import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GEN_OWN_GATES, GEN_OWN_SHAFT, GEN_OWN_SPOT, GEN_SECRET_HOLLOW, GEN_SHUT_ROOMS, Tile, parseSpec, type Area, type BuiltWorld, type GameSpec } from "@gen/spec";
import { buildWorld, checkWorld } from "../index";
import { syntheticSpec } from "../synthetic";

const ROOT = path.join(__dirname, "../../../..");
const load = (rel: string): GameSpec => {
  const raw = JSON.parse(readFileSync(path.join(ROOT, rel), "utf8")) as { spec: unknown };
  return parseSpec(raw.spec);
};
const TIDE = "docs/study/2026-12-16/bundles/tide-knight.json";
const REPRO = "docs/study/2026-12-23/data/derelict-nine/repro/specs/";
const BASE = `${REPRO}base-s1.json`;
const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);

const STORED: [string, number, string][] = [
  [TIDE, 1306962515, "7248752fa1131c7a"],
  [TIDE, 2, "e8fd8e345e353908"],
  [BASE, 1, "77296dfa87da4403"],
  [BASE, 3, "1240b2667e28ac75"],
];

const at = (rel: string, gen: number | undefined): GameSpec => {
  const spec = load(rel);
  if (gen) spec.meta.gen = gen;
  return spec;
};
const built = new Map<string, BuiltWorld>();
const worldOf = (spec: GameSpec, seed: number): BuiltWorld => {
  const key = `${spec.meta.title}/${spec.regions.map((r) => r.layout)}/${spec.meta.gen}/${seed}`;
  if (!built.has(key)) built.set(key, buildWorld(spec, seed));
  return built.get(key)!;
};
const hubs = (spec: GameSpec, seed: number): Area[] => {
  const world = worldOf(spec, seed);
  return spec.regions.filter((r) => r.layout === "side_hub").map((r) => world.areas[r.id]!);
};
const tile = (a: Area, x: number, y: number) => (x < 0 || y < 0 || x >= a.w || y >= a.h ? Tile.Solid : a.tiles[y * a.w + x]!);

function faces(a: Area): { x: number; y: number; doorway: boolean }[] {
  const out: { x: number; y: number; doorway: boolean }[] = [];
  for (let y = 1; y < a.h - 1; y++)
    for (let x = 1; x < a.w - 1; x++) {
      if (tile(a, x, y) !== Tile.Breakable || tile(a, x, y + 1) !== Tile.Breakable) continue;
      const open = (d: number) => [1, 2].every((k) => tile(a, x + d * k, y) !== Tile.Solid && tile(a, x + d * k, y + 1) !== Tile.Solid);
      out.push({ x, y, doorway: open(-1) && open(1) });
    }
  return out;
}

const worldHash = (spec: GameSpec, seed: number) => createHash("sha256").update(JSON.stringify(buildWorld(spec, seed))).digest("hex").slice(0, 16);

describe("side_hub: a stored game keeps its world", () => {
  for (const [rel, seed, want] of STORED) {
    it(`${path.basename(rel)} seed ${seed} builds byte-identical without a version and at 1 and 2`, () => {
      for (const gen of [undefined, 1, 2]) expect(worldHash(at(rel, gen), seed), `gen ${gen}`).toBe(want);
    });
  }
});

describe("side_hub: a secret is behind a wall of its own (#311)", () => {
  for (const rel of [BASE, TIDE]) {
    it(`${path.basename(rel)}: no breakable wall stands in a doorway`, () => {
      const spec = at(rel, GEN_SECRET_HOLLOW);
      let hollows = 0;
      for (const seed of SEEDS)
        for (const a of hubs(spec, seed)) {
          const f = faces(a);
          hollows += f.length;
          expect(f.filter((x) => x.doorway), `seed ${seed} ${a.id}`).toEqual([]);
        }
      expect(hollows).toBeGreaterThan(SEEDS.length / 2);
    });
  }

  it("the hollow holds the secret, and a step in front of it lets a level shot break the upper half", () => {
    const spec = at(BASE, GEN_SECRET_HOLLOW);
    for (const seed of SEEDS)
      for (const a of hubs(spec, seed))
        for (const f of faces(a)) {
          const floor = f.y + 2;
          const dir = tile(a, f.x + 1, f.y) === Tile.Empty && tile(a, f.x + 2, f.y) === Tile.Solid ? 1 : -1;
          const why = `seed ${seed} ${a.id} ${f.x},${f.y}`;
          expect(a.spawns.some((s) => s.kind === "pickup" && Math.floor(s.x) === f.x + dir && s.y === floor), why).toBe(true);
          expect([1, 2].map((k) => tile(a, f.x - dir * k, floor - 1)), why).toEqual([Tile.Empty, Tile.Empty]);
          expect(tile(a, f.x - dir * 3, floor - 1), why).toBe(Tile.Solid);
          expect([1, 2, 3, 4].map((k) => tile(a, f.x - dir * k, floor - 2)), why).toEqual([Tile.Empty, Tile.Empty, Tile.Empty, Tile.Empty]);
          expect(a.spawns.some((s) => s.kind === "enemy" && Math.floor(s.x) === f.x + dir && s.y === floor), why).toBe(false);
        }
  });

  it("synthetic hubs of every size pass the checks", () => {
    for (let seed = 1; seed <= 24; seed++) {
      const spec = syntheticSpec({ layout: "side_hub", seed, size: (["S", "M", "L"] as const)[seed % 3], difficulty: 1 + (seed % 10) });
      spec.meta.gen = GEN_SECRET_HOLLOW;
      expect(checkWorld(spec, buildWorld(spec)).issues, `seed ${seed}`).toEqual([]);
    }
  });
});

describe("side_hub: a gated way out does not close the others (#313)", () => {
  it("the reconstruction's hubs pass the checks on seeds 1 to 40", () => {
    const spec = at(BASE, GEN_OWN_GATES);
    for (const seed of SEEDS) expect(checkWorld(spec, worldOf(spec, seed)).issues, `seed ${seed}`).toEqual([]);
  });

  it("no door of a roof exit stands on the floor of the goal room", () => {
    const spec = at(BASE, GEN_OWN_GATES);
    for (const seed of SEEDS)
      for (const a of hubs(spec, seed)) {
        const gated = a.exits.filter((e) => e.rect.y === 0 && e.gate);
        for (const e of gated) expect(a.spawns.some((s) => s.objectType === "door" && s.props?.gate?.ref === e.gate!.ref), `seed ${seed} ${a.id} ${e.toArea}`).toBe(false);
      }
  });
});

describe("side view: everything the player uses has a spot of its own (#314)", () => {
  const USED = new Set(["npc", "chest", "switch", "sign", "altar", "portal", "checkpoint", "torch", "breakable"]);
  const crowded = (spec: GameSpec, a: Area) => {
    const type = (s: Area["spawns"][number]) => (s.kind === "npc" ? "npc" : s.objectType ?? spec.objects.find((o) => o.id === s.ref)?.type ?? "");
    const things = a.spawns.filter((s) => USED.has(type(s)));
    return things.flatMap((p, i) => things.slice(i + 1).filter((q) => Math.abs(p.y - q.y) < 2 && Math.abs(p.x - q.x) < 2).map((q) => `${type(p)} and ${type(q)} at ${p.x},${p.y}`));
  };

  it("a hub's seal switch never shares its spot with a chest, nor any two things theirs", () => {
    const spec = at(BASE, GEN_OWN_SPOT);
    let seals = 0;
    for (const seed of SEEDS)
      for (const a of hubs(spec, seed)) {
        seals += a.spawns.filter((s) => s.objectType === "switch" && s.props?.flag?.includes("_seal_")).length;
        expect(crowded(spec, a), `seed ${seed} ${a.id}`).toEqual([]);
      }
    expect(seals).toBeGreaterThan(SEEDS.length);
  });

  it("nor in a flattened hub or a stage beside it", () => {
    for (const rel of [`${REPRO}lin-dock.json`, TIDE]) {
      const spec = at(rel, GEN_OWN_SPOT);
      for (let seed = 1; seed <= 8; seed++) for (const a of Object.values(worldOf(spec, seed).areas)) if (a.layout === "side_linear") expect(crowded(spec, a), `${path.basename(rel)} seed ${seed} ${a.id}`).toEqual([]);
    }
  });
});

describe("side_hub: a room that seals has a door in every way out", () => {
  const openings = (a: Area, r: { x: number; y: number; w: number; h: number }) => {
    const out: { x: number; y: number }[] = [];
    const floor = r.y + r.h;
    const free = (x: number, y: number) => tile(a, x, y) !== Tile.Solid && tile(a, x, y) !== Tile.Breakable && tile(a, x, y) !== Tile.Hazard;
    for (const x of [r.x - 1, r.x + r.w]) if (free(x, floor - 1) && free(x, floor - 2)) out.push({ x: x + 0.5, y: floor });
    for (const y of [r.y - 1, floor]) for (let x = r.x; x < r.x + r.w; x++) if (tile(a, x, y) === Tile.Ladder) out.push({ x: x + 0.5, y: y + 1 });
    return out;
  };
  const doorAt = (spec: GameSpec, a: Area, p: { x: number; y: number }) =>
    a.spawns.some((s) => (s.objectType === "door" || spec.objects.find((o) => o.id === s.ref)?.type === "door") && Math.abs(s.x - p.x) <= 2 && Math.abs(s.y - p.y) <= 3);

  it("the reconstruction's hubs on seeds 1 to 40", () => {
    const spec = at(BASE, GEN_SHUT_ROOMS);
    let ways = 0;
    for (const seed of SEEDS)
      for (const a of hubs(spec, seed))
        for (const r of a.rooms.filter((x) => x.seal))
          for (const p of openings(a, r.rect)) {
            ways++;
            expect(doorAt(spec, a, p), `seed ${seed} ${a.id} ${r.id} ${p.x},${p.y}`).toBe(true);
          }
    expect(ways).toBeGreaterThan(SEEDS.length);
  });
});

describe("side_hub: the ladder to a roof exit has the floor to itself", () => {
  it("no other ladder goes down within a step of it, seeds 1 to 40", () => {
    const spec = at(BASE, GEN_OWN_SHAFT);
    let roofs = 0;
    for (const seed of SEEDS)
      for (const a of hubs(spec, seed))
        for (const e of a.exits.filter((x) => x.rect.y === 0 && x.rect.h === 1)) {
          roofs++;
          const c = e.rect.x + 1;
          let y = 1;
          while (y < a.h && tile(a, c, y) !== Tile.Solid) y++;
          for (let x = c - 1; x <= c + 1; x++) expect(tile(a, x, y), `seed ${seed} ${a.id} ${x},${y}`).toBe(Tile.Solid);
        }
    expect(roofs).toBeGreaterThan(SEEDS.length / 2);
  });
});
