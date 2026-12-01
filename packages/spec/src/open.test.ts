/**
 * Open-world contracts: the two reference games are internally consistent, old games
 * are untouched by the new optional fields, and the new helpers behave.
 */
import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES, REGIONAL_FIXTURES } from "./fixtures";
import { parseSpec, isOpenWorld, openTables, type GameSpec } from "./spec";
import {
  ACTIONS, BLOCK_KINDS, GATE_KINDS, ITEM_KINDS, LAYOUTS, OBJECTIVES, POI_KINDS, TRIGGERS, VEHICLE_KINDS, available,
} from "./vocab";
import { CLOCK, OPEN, VEHICLE, blockHits, missionTimer } from "./tuning";
import { chunkIndex, districtAt, type Area } from "./world";
import { CONTENT_LIMITS } from "./content";

const landmarkIds = (s: GameSpec) => new Set(s.regions.flatMap((r) => r.landmarks.map((l) => l.id)));

describe("open-world fixtures", () => {
  for (const [name, spec] of Object.entries(OPEN_FIXTURES)) {
    describe(name, () => {
      const t = openTables(spec);
      const items = new Set(spec.items.map((i) => i.id));
      const npcs = new Set(spec.npcs.map((n) => n.id));
      const regions = new Set(spec.regions.map((r) => r.id));
      const enemies = new Set(spec.enemies.map((e) => e.id));
      const vehicles = new Set(t.vehicles.map((v) => v.id));
      const blocks = new Set(t.blocks.map((b) => b.id));
      const quests = new Set(spec.quests.map((q) => q.id));
      const landmarks = landmarkIds(spec);

      it("is an open world with districts", () => {
        expect(isOpenWorld(spec)).toBe(true);
        const districts = spec.regions.filter((r) => r.layout === "top_open");
        expect(districts.length).toBeGreaterThanOrEqual(4);
        for (const d of districts) expect(d.district, d.id).toBeDefined();
        expect(regions.has(spec.start)).toBe(true);
        expect(landmarks.has(spec.open!.home)).toBe(true);
      });

      it("references resolve", () => {
        for (const r of spec.regions) {
          for (const c of r.connections) expect(regions.has(c.to), `${r.id} -> ${c.to}`).toBe(true);
          for (const e of r.enemies) expect(enemies.has(e.enemy), `${r.id} enemy ${e.enemy}`).toBe(true);
        }
        for (const n of spec.npcs) expect(regions.has(n.region)).toBe(true);
        for (const b of t.blocks) {
          for (const d of b.drops) expect(items.has(d.item), `${b.id} drop ${d.item}`).toBe(true);
          if (b.item) expect(items.has(b.item), `${b.id} item`).toBe(true);
          for (const r of b.regions) expect(regions.has(r)).toBe(true);
        }
        for (const it of spec.items) {
          if (it.kind === "block") expect(blocks.has(it.ref), `${it.id} -> block ${it.ref}`).toBe(true);
          if (it.kind === "vehicle") expect(vehicles.has(it.ref), `${it.id} -> vehicle ${it.ref}`).toBe(true);
          if (it.kind === "ammo" && it.ref) expect(spec.weapons.some((w) => w.id === it.ref)).toBe(true);
        }
        for (const r of t.recipes) {
          expect(items.has(r.item), `${r.id} output`).toBe(true);
          for (const i of r.inputs) expect(items.has(i.item), `${r.id} input ${i.item}`).toBe(true);
          if (r.station) expect(t.blocks.find((b) => b.id === r.station)?.kind, `${r.id} station`).toBe("station");
        }
        for (const w of spec.weapons) if (w.ammo) expect(items.has(w.ammo), `${w.id} ammo`).toBe(true);
        for (const f of t.factions) {
          for (const m of f.members) expect(enemies.has(m)).toBe(true);
          for (const v of f.vehicles) expect(vehicles.has(v)).toBe(true);
          for (const r of f.ranks) {
            expect(enemies.has(r.enemy)).toBe(true);
            if (r.vehicle) expect(vehicles.has(r.vehicle)).toBe(true);
          }
        }
        if (spec.open!.wanted.faction) expect(t.factions.find((f) => f.id === spec.open!.wanted.faction)?.kind).toBe("law");
        if (spec.open!.startVehicle) expect(vehicles.has(spec.open!.startVehicle)).toBe(true);
      });

      it("missions say who, where and what", () => {
        const main = spec.quests.filter((q) => q.main);
        expect(main.length).toBeGreaterThanOrEqual(5);
        expect(main.some((q) => q.mission?.kind === "finale")).toBe(true);
        for (const q of spec.quests) {
          expect(q.mission, q.id).toBeDefined();
          const m = q.mission!;
          expect(!!m.giver || !!m.at, `${q.id} has a giver or a place`).toBe(true);
          if (m.giver) expect(npcs.has(m.giver), `${q.id} giver`).toBe(true);
          if (m.at) expect(landmarks.has(m.at), `${q.id} at`).toBe(true);
          for (const g of m.requires) if (g.kind === "quest") expect(quests.has(g.ref)).toBe(true);
          expect(q.desc.length, `${q.id} desc`).toBeGreaterThan(40);
          for (const st of q.stages) {
            const o = st.objective;
            if (["race", "chase", "escort", "steal", "drive"].includes(o.type) && o.to) expect(landmarks.has(o.to), `${q.id} to ${o.to}`).toBe(true);
            if (["gather", "craft", "collect"].includes(o.type)) expect(items.has(o.ref), `${q.id} ${o.type} ${o.ref}`).toBe(true);
            if (o.type === "build" && o.ref) expect(blocks.has(o.ref), `${q.id} build ${o.ref}`).toBe(true);
            if (o.type === "steal" || o.type === "chase") expect(vehicles.has(o.ref) || enemies.has(o.ref)).toBe(true);
            if (o.type === "escort") expect(npcs.has(o.ref)).toBe(true);
          }
        }
      });

      it("uses only real vocabulary", () => {
        for (const q of spec.quests) for (const st of q.stages) {
          expect(OBJECTIVES[st.objective.type]).toBeDefined();
          for (const a of [...(st.begin ?? []), ...st.then]) expect(ACTIONS[a.do]).toBeDefined();
        }
        for (const r of spec.rules) expect(TRIGGERS[r.on]).toBeDefined();
        for (const r of spec.regions) for (const c of r.connections) if (c.gate) expect(GATE_KINDS[c.gate.kind]).toBeDefined();
        for (const b of t.blocks) expect(BLOCK_KINDS[b.kind]).toBeDefined();
        for (const v of t.vehicles) expect(VEHICLE_KINDS[v.kind]).toBeDefined();
        for (const r of spec.regions) for (const l of r.landmarks) if (l.poi) expect(POI_KINDS[l.poi]).toBeDefined();
      });
    });
  }

  it("the survival ladder is closed: every tool gate's tier is craftable from what the earlier tier mines", () => {
    const s = OPEN_FIXTURES.open_sundered_vale!;
    const { blocks, recipes } = openTables(s);
    const toolTier = (id: string) => s.items.find((i) => i.id === id && i.kind === "tool")?.n ?? 0;
    const gates = s.regions.flatMap((r) => r.connections.filter((c) => c.gate?.kind === "tool").map((c) => c.gate!));
    expect(gates.map((g) => g.n).sort()).toEqual([2, 3]);
    for (const g of gates) {
      const recipe = recipes.find((r) => toolTier(r.item) === g.n && s.items.find((i) => i.id === r.item)?.ref === g.ref);
      expect(recipe, `a recipe makes a tier ${g.n} ${g.ref}`).toBeDefined();
      // Every input of that recipe comes from a block the previous tier can mine, or from another recipe.
      for (const input of recipe!.inputs) {
        const fromBlock = blocks.some((b) => b.tier < g.n && b.drops.some((d) => d.item === input.item) && b.abundance > 0);
        const fromRecipe = recipes.some((r) => r.item === input.item);
        expect(fromBlock || fromRecipe, `${input.item} obtainable before tier ${g.n}`).toBe(true);
      }
      expect(blocks.some((b) => b.kind === "seal" && b.tool === g.ref && b.tier === g.n), `a seal block for tier ${g.n}`).toBe(true);
    }
  });
});

describe("open-world contract additions are invisible to existing games", () => {
  for (const [name, spec] of Object.entries(REGIONAL_FIXTURES)) {
    it(`${name} has no open world and empty open tables`, () => {
      expect(isOpenWorld(spec)).toBe(false);
      expect(spec.vehicles).toBeUndefined();
      expect(spec.blocks).toBeUndefined();
      expect(spec.meta.mature).toBeUndefined();
      expect(spec.quests.flatMap((q) => q.stages).some((st) => "begin" in st)).toBe(false);
      // Round trip: a stored game re-parses to the same value.
      expect(parseSpec(JSON.parse(JSON.stringify(spec)))).toEqual(spec);
    });
  }

  it("open-world vocabulary is enabled once implemented", () => {
    // Every open-world id is implemented by the sim (coverage.test.ts) and enabled;
    // the view filter still keeps it out of side-view games.
    expect(available(LAYOUTS, "top")).toContain("top_open");
    expect(available(ITEM_KINDS)).toContain("tool");
    expect(available(ITEM_KINDS, "side")).not.toContain("tool");
  });
});

describe("open-world tuning and helpers", () => {
  it("mission timers scale with route and tier and respect the floor", () => {
    const loose = missionTimer(400, 16, 1);
    const tight = missionTimer(400, 16, 5);
    expect(loose).toBeGreaterThan(tight);
    expect(tight).toBeGreaterThanOrEqual(30);
    expect(missionTimer(10, 16, 5)).toBe(30);
  });

  it("block hits: tier floors and the right tool", () => {
    expect(blockHits(3, 2, 1, true)).toBe(Infinity);
    expect(blockHits(3, 2, 2, true)).toBeLessThan(blockHits(3, 2, 2, false));
    expect(blockHits(1, 0, 0, false)).toBeGreaterThanOrEqual(1);
  });

  it("tables are sane", () => {
    expect(OPEN.despawnRadius).toBeGreaterThan(OPEN.activeRadius);
    expect(CLOCK.dawn).toBeLessThan(CLOCK.day);
    expect(VEHICLE.wreckDelay).toBeGreaterThan(0.4);
    expect(CONTENT_LIMITS).toHaveLength(4);
  });

  it("chunk and district lookups", () => {
    const area = {
      id: "w", regionId: "a", view: "top", layout: "top_open", w: 64, h: 64, tiles: [], mat: [], materials: [], rooms: [],
      spawns: [], decor: [], anchors: {}, exits: [], biome: "", palette: "", lighting: "", weather: "", backdrop: [], route: [],
      open: {
        chunk: 32, districtCell: 32, districtMap: [0, 1, 0, 1],
        districts: [
          { regionId: "a", name: "A", biome: "", palette: "", style: "", center: { x: 0, y: 0 }, rect: { x: 0, y: 0, w: 32, h: 64 }, safe: false, traffic: 0, peds: 0 },
          { regionId: "b", name: "B", biome: "", palette: "", style: "", center: { x: 0, y: 0 }, rect: { x: 32, y: 0, w: 32, h: 64 }, safe: false, traffic: 0, peds: 0 },
        ],
        roads: { nodes: [], edges: [] }, pois: [], buildings: [], block: [], chunkSpawns: [], chunkDecor: [], safe: [],
      },
    } satisfies Area;
    expect(chunkIndex(area, 40, 10)).toBe(1);
    expect(chunkIndex(area, 10, 40)).toBe(2);
    expect(districtAt(area, 40, 40)).toBe("b");
    expect(districtAt(area, 5, 5)).toBe("a");
  });
});
