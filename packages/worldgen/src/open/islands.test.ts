/**
 * Islands layout (`spec.open.layout: "islands"`, islands.ts): both reference games
 * built as islands keep every district on its own land, joined only by bridges
 * over the channel, with their gates on the bridges; deterministic, with a golden
 * hash; land worlds are untouched (their golden hashes are in open.test.ts).
 */
import { describe, expect, it } from "vitest";
import { NEEDS, Tile, districtAt, isSkyFloor, type Area, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "../build";
import { checkWorld } from "../check";
import { doorCells } from "../check/top";
import { planWorld } from "../plan";
import { buildOpenWorld } from "./index";

function islands(spec: GameSpec, patch: (s: GameSpec) => void = () => {}): GameSpec {
  const s = structuredClone(spec);
  s.open!.layout = "islands";
  patch(s);
  return s;
}

const PROBES: [string, GameSpec][] = [
  ["open_sundered_vale", islands(OPEN_FIXTURES.open_sundered_vale!)],
  ["open_saltmarrow", islands(OPEN_FIXTURES.open_saltmarrow!)],
  // Like the round A sky game: size L, a sky_islands district, so the channel is open sky.
  ["sky_vale", islands(OPEN_FIXTURES.open_sundered_vale!, (s) => {
    s.open!.size = "L";
    s.regions.find((r) => r.id === "greenhollow")!.biome = "sky_islands";
  })],
];
const SEEDS = [1, 2, 3, 4, 5];

function worldHash(json: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < json.length; i++) h = Math.imul(h ^ json.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, "0");
}

/**
 * A deliberate change to the islands generator updates this; an accidental one fails here.
 * a2e2b733 -> 7b7da699 (2026-12-14, Milestone 2 review, islands M1): a boat or hover vehicle could sail round every
 * gate, so locked islands always get shore walls (before: only when the player can swim), channel tiles beside a
 * crossing's road on a locked island are rock, river and lake mouths of a locked island are walled, and a gate
 * covers every row of the gated half of its bridge. Land worlds are not touched (their two golden hashes did not move).
 */
const GOLDEN = { spec: "open_sundered_vale", seed: 1, hash: "7b7da699" };

/** Components of walkable tiles, 4-connected, through tiles `pass` allows; component id per tile (-1 none). */
function components(a: Area, pass: (i: number) => boolean): Int32Array {
  const comp = new Int32Array(a.w * a.h).fill(-1);
  let n = 0;
  const st: number[] = [];
  for (let i = 0; i < comp.length; i++) {
    if (comp[i] >= 0 || !pass(i)) continue;
    comp[i] = n;
    st.push(i);
    while (st.length) {
      const c = st.pop()!;
      const x = c % a.w;
      for (const j of [x > 0 ? c - 1 : -1, x < a.w - 1 ? c + 1 : -1, c - a.w, c + a.w]) if (j >= 0 && j < comp.length && comp[j] < 0 && pass(j)) { comp[j] = n; st.push(j); }
    }
    n++;
  }
  return comp;
}

const owner = (a: Area, i: number) => districtAt(a, (i % a.w) + 0.5, Math.floor(i / a.w) + 0.5);

/** Walkable land tiles grouped by district, for every component that holds two districts' land. */
function mixed(a: Area, comp: Int32Array): string[] {
  const by = new Map<number, Set<string>>();
  for (let i = 0; i < comp.length; i++) if (comp[i]! >= 0) (by.get(comp[i]!) ?? by.set(comp[i]!, new Set()).get(comp[i]!)!).add(owner(a, i));
  return [...by.values()].filter((s) => s.size > 1).map((s) => [...s].sort().join("+"));
}

describe.each(PROBES)("%s as islands", (name, spec) => {
  it("seeds 1 to 5: no district's land reaches another's except over a bridge", () => {
    for (const seed of SEEDS) {
      const res = buildOpenWorld(spec, seed, planWorld(spec));
      const a = res.open, ch = res.channel!;
      expect(ch, "islands mark their channel").toBeDefined();
      // Every bridge (and gate) tile stands in the channel, so blocking the channel blocks them.
      const comp = components(a, (i) => a.tiles[i] === Tile.Empty && !ch[i]);
      expect(mixed(a, comp), `${name} seed ${seed}`).toEqual([]);
      // Bridges exist: with them, the land of connected districts is one.
      let bridges = 0;
      for (let i = 0; i < ch.length; i++) if (ch[i] && a.tiles[i] === Tile.Empty) bridges++;
      expect(bridges, `${name} seed ${seed}`).toBeGreaterThan(0);
    }
  });

  it("seeds 1 to 5: passes the world check (everything reachable, gates tight) and every district is reached over its bridges", () => {
    for (const seed of SEEDS) {
      const w = buildWorld(spec, seed);
      const rep = checkWorld(spec, w);
      expect(rep.ok, `${name} seed ${seed}\n${rep.issues.slice(0, 8).map((i) => `[${i.area}] ${i.kind}: ${i.what}`).join("\n")}`).toBe(true);
      const a = w.areas.open!;
      // Every gate open (door cells walkable, seal blocks broken): every district reachable from the start.
      const ids = w.blocks ?? [];
      const sealIds = new Set((spec.blocks ?? []).filter((b) => b.kind === "seal").map((b) => b.id));
      const seal = (i: number) => { const b = a.open!.block[i]!; return b > 0 && (sealIds.has(ids[b] ?? "") || (ids[b] ?? "").startsWith("seal_")); };
      const comp = components(a, (i) => a.tiles[i] === Tile.Empty || seal(i));
      const st = a.anchors.start!;
      const home = comp[Math.floor(st.y) * a.w + Math.floor(st.x)]!;
      const reached = new Set<string>();
      for (let i = 0; i < comp.length; i++) if (comp[i] === home) reached.add(owner(a, i));
      for (const r of spec.regions.filter((x) => x.layout === "top_open")) expect(reached.has(r.id), `${name} seed ${seed}: ${r.id}`).toBe(true);
      // Every gate door stands on a bridge: water on both sides of its span.
      // (Crossing doors span the road, three rows deep; a special region's door is one tile.)
      for (const s of a.spawns) {
        if (s.objectType !== "door" || !s.props?.gate || (s.props.w ?? 1) * (s.props.h ?? 1) < 6) continue;
        const wet = doorCells(s).some(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => a.tiles[(y + dy!) * a.w + x + dx!] === Tile.Water));
        expect(wet, `${name} seed ${seed}: door ${s.props.gate.ref} over the channel`).toBe(true);
      }
    }
  });

  it("seeds 1 to 5: no road runs its centreline over a bite of the channel (the simulation drops such an edge)", () => {
    for (const seed of SEEDS) {
      const res = buildOpenWorld(spec, seed, planWorld(spec));
      const a = res.open, ch = res.channel!, r = a.open!.roads;
      const bites: string[] = [];
      for (const e of r.edges) {
        if (e.kind === "water") continue;
        const A = r.nodes[e.a]!, B = r.nodes[e.b]!;
        const n = Math.max(1, Math.ceil(Math.hypot(B.x - A.x, B.y - A.y) * 2));
        const wet = new Set<number>();
        for (let k = 0; k <= n; k++) {
          const i = Math.floor(A.y + ((B.y - A.y) * k) / n) * a.w + Math.floor(A.x + ((B.x - A.x) * k) / n);
          if (ch[i] && a.tiles[i] === Tile.Water) wet.add(i);
        }
        if (wet.size > 0 && wet.size <= 3) bites.push(`${e.kind} ${A.x},${A.y} -> ${B.x},${B.y}: ${wet.size} channel tiles`);
      }
      expect(bites, `${name} seed ${seed}`).toEqual([]);
    }
  });

  it("seeds 1 to 5: with every gate shut, no boat, hover vehicle or swimmer lands on a sealed island", () => {
    // Districts the player may reach with every gate shut: over ungated connections and over vehicle
    // crossings (open water a boat or hover vehicle crosses by design), from the start.
    const district = new Set(spec.regions.filter((r) => r.layout === "top_open").map((r) => r.id));
    const may = new Set([spec.start]);
    for (let grew = true; grew;) {
      grew = false;
      for (const r of spec.regions) for (const c of r.connections) {
        if (!district.has(r.id) || !district.has(c.to)) continue;
        // A gate written on either side shuts the pair's crossing (crossingPairs).
        const gate = c.gate ?? spec.regions.find((x) => x.id === c.to)!.connections.find((x) => x.to === r.id)?.gate;
        if (gate && gate.kind !== "vehicle") continue;
        for (const [a, b] of [[r.id, c.to], [c.to, r.id]] as const) if (may.has(a) && !may.has(b)) { may.add(b); grew = true; }
      }
    }
    for (const seed of SEEDS) {
      const a = buildWorld(spec, seed).areas.open!;
      // The most a vessel could cross: anything but walls, breakables and shut gate doors.
      const shut = new Uint8Array(a.w * a.h);
      for (const o of a.spawns) {
        if (o.kind !== "object" || !o.props?.gate) continue;
        const w = Number(o.props.w ?? 1), h = Number(o.props.h ?? 1);
        for (let y = Math.floor(o.y - h / 2 + 0.01); y <= Math.floor(o.y + h / 2 - 0.01); y++)
          for (let x = Math.floor(o.x - w / 2 + 0.01); x <= Math.floor(o.x + w / 2 - 0.01); x++) shut[y * a.w + x] = 1;
      }
      const pass = (i: number) => !shut[i] && a.tiles[i] !== Tile.Solid && a.tiles[i] !== Tile.Breakable;
      const comp = components(a, pass);
      const s0 = a.anchors.start!;
      const home = comp[Math.floor(s0.y) * a.w + Math.floor(s0.x)]!;
      const landed = new Set<string>();
      for (let i = 0; i < comp.length; i++) if (comp[i] === home && a.tiles[i] === Tile.Empty) landed.add(owner(a, i));
      expect([...landed].filter((d) => !may.has(d)), `${name} seed ${seed}`).toEqual([]);
    }
  });

  it("is deterministic for a seed and differs across seeds", () => {
    const one = JSON.stringify(buildWorld(spec, 1));
    expect(JSON.stringify(buildWorld(spec, 1))).toBe(one);
    expect(JSON.stringify(buildWorld(spec, 2).areas.open!.tiles)).not.toBe(JSON.stringify(JSON.parse(one).areas.open.tiles));
  });
});

describe("islands layout", () => {
  it("matches its golden world hash", () => {
    const spec = PROBES.find(([n]) => n === GOLDEN.spec)![1];
    expect(worldHash(JSON.stringify(buildWorld(spec, GOLDEN.seed))), "update GOLDEN if the change is deliberate").toBe(GOLDEN.hash);
  });

  it("the old behaviour fails the separation test: on land, districts share one ground", () => {
    const spec = OPEN_FIXTURES.open_sundered_vale!;
    const res = buildOpenWorld(spec, 1, planWorld(spec));
    expect(res.channel).toBeUndefined();
    const a = res.open;
    expect(mixed(a, components(a, (i) => a.tiles[i] === Tile.Empty)).length).toBeGreaterThan(0);
  });

  it("an explicit land layout builds the same world as no layout", () => {
    const spec = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
    const before = JSON.stringify(buildWorld(spec, 1));
    spec.open!.layout = "land";
    expect(JSON.stringify(buildWorld(spec, 1))).toBe(before);
  });

  it("the channel is sea under sea and land biomes and open sky when a district is sky_islands", () => {
    const keys = (spec: GameSpec) => {
      const a = buildWorld(spec, 1).areas.open!;
      const out = new Set<string>();
      for (let i = 0; i < a.tiles.length; i++) if (a.tiles[i] === Tile.Water) out.add(a.materials[a.floor?.[i] ?? 0]?.key.split(":")[2] ?? "");
      return out;
    };
    expect(keys(PROBES[0]![1]).has("sky")).toBe(false);
    expect(keys(PROBES[2]![1]).has("sky")).toBe(true);
  });

  it("no fishing place reaches open sky: its cast reach and spot radius stay off the sky channel", () => {
    const allSky = islands(OPEN_FIXTURES.open_sundered_vale!, (s) => {
      s.open!.size = "S";
      for (const r of s.regions) if (r.district) r.biome = "sky_islands";
    });
    const r = NEEDS.spotRadius + NEEDS.castReach;
    let spots = 0;
    for (const spec of [PROBES[2]![1], allSky])
      for (const seed of SEEDS) {
        const a = buildOpenWorld(spec, seed, planWorld(spec)).open;
        for (const p of a.open!.pois) {
          if (p.kind !== "fishing") continue;
          spots++;
          for (let y = Math.max(0, Math.floor(p.y - r)); y <= Math.min(a.h - 1, Math.floor(p.y + r)); y++)
            for (let x = Math.max(0, Math.floor(p.x - r)); x <= Math.min(a.w - 1, Math.floor(p.x + r)); x++) {
              const i = y * a.w + x;
              if ((x + 0.5 - p.x) ** 2 + (y + 0.5 - p.y) ** 2 > r * r) continue;
              expect(isSkyFloor(a.materials[a.floor?.[i] ?? 0]?.key), `${p.id} seed ${seed} at ${x},${y}`).toBe(false);
            }
        }
      }
    expect(spots).toBeGreaterThan(0);
  });

  it("city bridges carry the road graph: cars reach every district on streets and avenues, over the bridges", () => {
    const spec = PROBES[1]![1];
    const res = buildOpenWorld(spec, 1, planWorld(spec));
    const a = res.open, o = a.open!, ch = res.channel!;
    // The network of edges a car follows (street and avenue), its largest component.
    const car = o.roads.edges.filter((e) => e.kind === "avenue" || e.kind === "street");
    const adj = o.roads.nodes.map(() => [] as number[]);
    for (const e of car) { adj[e.a]!.push(e.b); adj[e.b]!.push(e.a); }
    let best: number[] = [];
    const seen = new Uint8Array(o.roads.nodes.length);
    for (let i = 0; i < seen.length; i++) {
      if (seen[i] || !adj[i]!.length) continue;
      const c = [i];
      seen[i] = 1;
      for (let k = 0; k < c.length; k++) for (const m of adj[c[k]!]!) if (!seen[m]) { seen[m] = 1; c.push(m); }
      if (c.length > best.length) best = c;
    }
    const have = new Set(best.map((n) => districtAt(a, o.roads.nodes[n]!.x, o.roads.nodes[n]!.y)));
    for (const d of o.districts) expect(have.has(d.regionId), d.regionId).toBe(true);
    // And some of those edges run over the channel: the bridges.
    const over = car.filter((e) => {
      const p = o.roads.nodes[e.a]!, q = o.roads.nodes[e.b]!;
      for (let k = 0; k <= 20; k++) {
        const i = Math.floor(p.y + ((q.y - p.y) * k) / 20) * a.w + Math.floor(p.x + ((q.x - p.x) * k) / 20);
        if (ch[i] && a.tiles[i] !== Tile.Water) return true;
      }
      return false;
    });
    expect(over.length).toBeGreaterThanOrEqual(o.districts.length - 1);
    // The flag-gated bridge into the Cinder Yards is a lifting bridge: a gate door over the channel.
    const door = a.spawns.find((s) => s.objectType === "door" && s.props?.gate?.ref === "bridge_down")!;
    expect(door).toBeDefined();
    expect(districtAt(a, door.x, door.y)).toBe("cinder_yards");
    expect(doorCells(door).every(([x, y]) => ch[y * a.w + x] === 1)).toBe(true);
  });
});
