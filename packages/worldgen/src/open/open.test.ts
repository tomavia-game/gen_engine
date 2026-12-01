/**
 * Open-world generation (W1): both reference games build into one seamless area
 * with districts, roads, points of interest, buildings, spawns and interiors,
 * deterministically, and pass the world check.
 */
import { describe, expect, it } from "vitest";
import { Tile, districtAt, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "../build";
import { checkOpenWorld } from "../check/open";
import { checkWorld } from "../check";

const fixtures = Object.entries(OPEN_FIXTURES) as [string, GameSpec][];
const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);

/** FNV-1a of a world's JSON: any change to what the generator builds changes it. */
function worldHash(json: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < json.length; i++) h = Math.imul(h ^ json.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, "0");
}

/**
 * Golden hashes: a deliberate change to the generator updates these (the failure
 * prints the new value); an accidental one, or a platform difference, fails here.
 */
const GOLDEN: Record<string, Record<number, string>> = {
  open_saltmarrow: { 1: "298bc8be", 7307: "f8a0517a" },
  open_sundered_vale: { 1: "24c3de4f", 4242: "48464216" },
};

describe.each(fixtures)("%s", (name, spec) => {
  const world = buildWorld(spec, 1);
  const open = world.areas.open!;
  const o = open.open!;

  it("builds one open area with every district, landmark and connected region", () => {
    expect(world.startArea).toBe("open");
    expect(open.anchors[world.startAnchor]).toBeDefined();
    expect(open.layout).toBe("top_open");
    const districts = spec.regions.filter((r) => r.layout === "top_open");
    expect(o.districts.map((d) => d.regionId).sort()).toEqual(districts.map((d) => d.id).sort());
    for (const d of districts) {
      expect(world.areas[d.id], `${d.id} is a district, not an area`).toBeUndefined();
      for (const l of d.landmarks) {
        expect(o.pois.some((p) => p.id === l.id), `poi ${l.id}`).toBe(true);
        expect(open.anchors[l.id], `anchor ${l.id}`).toBeDefined();
        expect(districtAt(open, open.anchors[l.id]!.x, open.anchors[l.id]!.y), `${l.id} in its district`).toBe(d.id);
      }
    }
    for (const r of spec.regions.filter((x) => x.layout !== "top_open")) {
      expect(world.areas[r.id], r.id).toBeDefined();
      expect(world.areas[r.id]!.parent).toBe("open");
    }
    expect(open.tiles.length).toBe(open.w * open.h);
    expect(o.block.length).toBe(open.w * open.h);
    expect(o.elev!.length).toBe(open.w * open.h);
    expect(o.districtMap.length).toBe(Math.ceil(open.w / o.districtCell) ** 2);
  });

  it("is deterministic for a seed and differs across seeds", () => {
    expect(JSON.stringify(buildWorld(spec, 1))).toBe(JSON.stringify(world));
    expect(JSON.stringify(buildWorld(spec, 2).areas.open!.tiles)).not.toBe(JSON.stringify(open.tiles));
  });

  it("starts at home, a few steps out from its door: on walkable ground, clear of spawns and props, toward the first giver", () => {
    const home = o.pois.find((p) => p.id === spec.open!.home)!;
    expect(home).toBeDefined();
    expect(o.safe.some((s) => Math.abs(s.x - home.door!.x) < 1 && Math.abs(s.y - home.door!.y) < 1)).toBe(true);
    const first = spec.quests.find((q) => q.mission && !q.mission.requires.length)!;
    for (const seed of SEEDS.slice(0, 5)) {
      const a = seed === 1 ? open : buildWorld(spec, seed).areas.open!;
      const h = a.open!.pois.find((p) => p.id === spec.open!.home)!;
      const st = a.anchors.start!;
      const at = (x: number, y: number) => a.tiles[Math.floor(y) * a.w + Math.floor(x)];
      const d2 = (p: { x: number; y: number }) => (p.x - st.x) ** 2 + (p.y - st.y) ** 2;
      const where = `seed ${seed} start ${st.x},${st.y} door ${h.door!.x},${h.door!.y}`;
      // Off the door, within the home's safe circle.
      expect(d2(h.door!), where).toBeGreaterThanOrEqual(4);
      expect(d2(h.door!), where).toBeLessThanOrEqual(36);
      expect(a.open!.safe.some((s) => (s.x - st.x) ** 2 + (s.y - st.y) ** 2 <= s.r * s.r), where).toBe(true);
      // Walkable, with room to move, and not in a door's trigger.
      expect(at(st.x, st.y), where).toBe(Tile.Empty);
      expect([[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => at(st.x + dx!, st.y + dy!) === Tile.Empty).length, where).toBeGreaterThanOrEqual(3);
      for (const e of a.exits) expect(Math.max(Math.abs(e.rect.x + 0.5 - st.x), Math.abs(e.rect.y + 0.5 - st.y)), `${where} exit ${e.toArea}`).toBeGreaterThanOrEqual(2);
      // Not on top of anyone or anything that stands.
      for (const sp of a.spawns) expect(d2(sp), `${where} ${sp.kind} ${sp.ref}`).toBeGreaterThanOrEqual(2.25);
      for (const dc of a.decor) if (!dc.sway) expect(d2(dc), `${where} ${dc.key}`).toBeGreaterThanOrEqual(2.25);
      // On the first giver's side of the door, when the giver is further out than the start.
      const giver = a.spawns.find((sp) => sp.kind === "npc" && sp.ref === first.mission!.giver);
      if (giver && (giver.x - h.door!.x) ** 2 + (giver.y - h.door!.y) ** 2 > 64) expect(d2(giver), where).toBeLessThan((giver.x - h.door!.x) ** 2 + (giver.y - h.door!.y) ** 2 + 1e-9);
    }
  });

  it("interiors keep their doorway clear: no door card and no decor in the walk from the door in", () => {
    for (const p of o.pois) {
      if (!p.interior) continue;
      const inner = world.areas[p.interior]!;
      const ex = inner.exits.find((e) => e.toArea === "open")!;
      expect(inner.decor.filter((d) => d.key.startsWith("objtype:door")), p.interior).toEqual([]);
      const inWay = inner.decor.filter((d) => d.x >= ex.rect.x - 1 && d.x <= ex.rect.x + ex.rect.w + 1 && d.y >= inner.h - 4);
      expect(inWay, p.interior).toEqual([]);
    }
  });

  it("matches its golden world hashes", () => {
    for (const [seed, want] of Object.entries(GOLDEN[name]!)) {
      const got = worldHash(JSON.stringify(buildWorld(spec, Number(seed))));
      expect(got, `${name} seed ${seed}: update GOLDEN if the change is deliberate`).toBe(want);
    }
  });

  it("builds in under 300 ms in Node", () => {
    // CPU time of this process (best of five warm builds), so a busy build machine
    // running other suites does not make the figure lie.
    buildWorld(spec, 3);
    let best = Infinity;
    for (let k = 0; k < 5; k++) {
      const t0 = process.cpuUsage();
      buildWorld(spec, 11 + k);
      const t = process.cpuUsage(t0);
      best = Math.min(best, (t.user + t.system) / 1000);
    }
    expect(best).toBeLessThan(300);
  });

  it("passes the world check on seeds 1 to 20", () => {
    for (const seed of SEEDS) {
      const w = buildWorld(spec, seed);
      const rep = checkWorld(spec, w);
      expect(rep.ok, `${name} seed ${seed}\n${rep.issues.slice(0, 8).map((i) => `[${i.area}] ${i.kind}: ${i.what}`).join("\n")}`).toBe(true);
    }
  });

  it("walkable neighbours never differ in height by more than OPEN.maxStep", () => {
    const e = o.elev!;
    const walk = (i: number) => open.tiles[i] !== Tile.Solid && open.tiles[i] !== Tile.Water;
    for (let y = 0; y < open.h; y++)
      for (let x = 0; x + 1 < open.w; x++) {
        const i = y * open.w + x;
        if (walk(i) && walk(i + 1)) expect(Math.abs(e[i]! - e[i + 1]!)).toBeLessThanOrEqual(0.5 + 0.011);
        if (y + 1 < open.h && walk(i) && walk(i + open.w)) expect(Math.abs(e[i]! - e[i + open.w]!)).toBeLessThanOrEqual(0.5 + 0.011);
      }
  });

  it("reports reach and supply", () => {
    const rep = checkOpenWorld(spec, world);
    expect(rep.reach.open).toBeGreaterThan(rep.reach.closed);
    if (spec.blocks?.length) for (const s of rep.supply) expect(s.supply, s.item).toBeGreaterThanOrEqual(s.demand);
  });
});

describe("city fixture", () => {
  const spec = OPEN_FIXTURES.open_saltmarrow!;
  const world = buildWorld(spec, 1);
  const open = world.areas.open!;
  const o = open.open!;

  it("has a city: buildings, avenues and streets, parked cars on roads, the start scooter at home", () => {
    expect(o.buildings.length).toBeGreaterThan(150);
    expect(o.roads.edges.some((e) => e.kind === "avenue")).toBe(true);
    expect(o.roads.edges.some((e) => e.kind === "street")).toBe(true);
    const parked = open.spawns.filter((s) => s.kind === "vehicle");
    expect(parked.length).toBeGreaterThan(5);
    const scooter = parked.find((s) => s.ref === "scooter" && s.props?.owned);
    expect(scooter).toBeDefined();
    const home = o.pois.find((p) => p.id === "safehouse_loft")!;
    expect(Math.hypot(scooter!.x - home.door!.x, scooter!.y - home.door!.y)).toBeLessThan(16);
  });

  it("a boat as the start vehicle waits on the water at a pier, never on the street outside home", () => {
    const s = structuredClone(spec);
    s.open!.startVehicle = "harbor_skiff";
    const w = buildWorld(s, 1);
    const a = w.areas.open!;
    const boat = a.spawns.find((x) => x.kind === "vehicle" && x.ref === "harbor_skiff" && x.props?.owned);
    expect(boat).toBeDefined();
    expect(a.tiles[Math.floor(boat!.y) * a.w + Math.floor(boat!.x)]).toBe(Tile.Water);
  });

  it("puts interiors behind landmarks that ask for one, with doors both ways", () => {
    for (const id of ["safehouse_loft", "dix_armory"]) {
      const p = o.pois.find((x) => x.id === id)!;
      expect(p.interior).toBe(`int_${id}`);
      const inner = world.areas[p.interior!]!;
      expect(inner.w).toBeLessThanOrEqual(30);
      expect(inner.h).toBeLessThanOrEqual(22);
      expect(inner.parent).toBe("open");
      expect(inner.exits[0]!.toAnchor).toBe(`door:${id}`);
      expect(open.anchors[`door:${id}`]).toBeDefined();
    }
    // Dix stands behind his counter; the safehouse object is inside the loft.
    expect(world.areas.int_dix_armory!.spawns.some((s) => s.kind === "npc" && s.ref === "dix_halloran")).toBe(true);
    expect(world.areas.int_safehouse_loft!.spawns.some((s) => s.ref === "loft_safehouse")).toBe(true);
  });

  it("seals the Cinder Yards behind the bridge with a flag-gated door", () => {
    const doors = open.spawns.filter((s) => s.objectType === "door" && s.props?.gate?.ref === "bridge_down");
    expect(doors).toHaveLength(1);
    expect(districtAt(open, doors[0]!.x, doors[0]!.y)).toBe("cinder_yards");
  });

  it("leads into the tower through a gated door in the Glass Mile", () => {
    const e = open.exits.find((x) => x.toArea === "nightjar_tower")!;
    expect(e).toBeDefined();
    expect(districtAt(open, e.rect.x + 0.5, e.rect.y + 0.5)).toBe("glass_mile");
    expect(e.gate?.ref).toBe("tower_open");
    expect(world.areas.nightjar_tower!.exits.some((x) => x.toArea === "open" && !!open.anchors[x.toAnchor])).toBe(true);
  });
});

describe("doors", () => {
  it("never lead to two places: a landmark with its own interior does not host a special region's door", () => {
    // A Glass Mile landmark named for the tower, with an interior: the tower's door must go elsewhere.
    const spec = JSON.parse(JSON.stringify(OPEN_FIXTURES.open_saltmarrow!)) as GameSpec;
    spec.regions.find((r) => r.id === "glass_mile")!.landmarks.push({ id: "nightjar_lobby", name: "Nightjar Tower Lobby", tags: "lobby of the nightjar tower", poi: "hangout", interior: true } as GameSpec["regions"][number]["landmarks"][number]);
    for (const seed of [1, 2, 3]) {
      const open = buildWorld(spec, seed).areas.open!;
      const seen = new Map<string, string>();
      for (const e of open.exits) {
        const k = `${e.rect.x},${e.rect.y}`;
        expect(seen.get(k), `seed ${seed}: exits to ${seen.get(k)} and ${e.toArea} share ${k}`).toBeUndefined();
        seen.set(k, e.toArea);
      }
      expect(open.exits.some((e) => e.toArea === "nightjar_tower")).toBe(true);
    }
  });
});

describe("survival fixture", () => {
  const spec = OPEN_FIXTURES.open_sundered_vale!;
  const world = buildWorld(spec, 1);
  const open = world.areas.open!;
  const o = open.open!;

  it("seals the Deepdelve and the Ashfields with walls of the right seal blocks", () => {
    const ids = world.blocks!;
    for (const [district, block] of [["deepdelve", "delve_seal"], ["ashfields", "ash_seal"]] as const) {
      const cells = o.block.map((b, i) => (ids[b] === block ? i : -1)).filter((i) => i >= 0);
      expect(cells.length, block).toBeGreaterThanOrEqual(9);
      for (const i of cells) expect(districtAt(open, (i % open.w) + 0.5, Math.floor(i / open.w) + 0.5)).toBe(district);
    }
  });

  it("scatters natural blocks only in their regions", () => {
    const ids = world.blocks!;
    const defs = new Map(spec.blocks!.map((b) => [b.id, b]));
    const count = new Map<string, number>();
    o.block.forEach((b, i) => {
      if (!b) return;
      const def = defs.get(ids[b]!)!;
      if (def.kind === "seal") return;
      count.set(def.id, (count.get(def.id) ?? 0) + 1);
      expect(def.regions, def.id).toContain(districtAt(open, (i % open.w) + 0.5, Math.floor(i / open.w) + 0.5));
    });
    for (const b of spec.blocks!) if (b.abundance > 0) expect(count.get(b.id) ?? 0, b.id).toBeGreaterThan(0);
  });

  it("leads into the Ember Spire through the key-gated Spire Gate", () => {
    const e = open.exits.find((x) => x.toArea === "ember_spire")!;
    expect(districtAt(open, e.rect.x + 0.5, e.rect.y + 0.5)).toBe("ashfields");
    expect(open.spawns.some((s) => s.objectType === "door" && s.props?.gate?.ref === "sunkey")).toBe(true);
    const gate = o.pois.find((p) => p.id === "spire_gate")!;
    expect(Math.hypot(gate.door!.x - (e.rect.x + 0.5), gate.door!.y - (e.rect.y + 0.5))).toBeLessThan(3);
  });

  it("puts the Delve Mouth at the sealed crossing into the Deepdelve", () => {
    const mouth = o.pois.find((p) => p.id === "delve_mouth")!;
    const ids = world.blocks!;
    let near = Infinity;
    o.block.forEach((b, i) => { if (ids[b] === "delve_seal") near = Math.min(near, Math.hypot((i % open.w) + 0.5 - mouth.door!.x, Math.floor(i / open.w) + 0.5 - mouth.door!.y)); });
    expect(near).toBeLessThan(10);
  });
});

describe("games without spec.open", () => {
  it("never build an open area", () => {
    const spec = { ...OPEN_FIXTURES.open_saltmarrow!, open: undefined } as GameSpec;
    const w = buildWorld(spec, 1);
    expect(w.areas.open).toBeUndefined();
    expect(w.startArea).toBe(spec.start);
  });
});
