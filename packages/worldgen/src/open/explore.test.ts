/**
 * X1 exploration in the generator: enterable buildings, roofs with ways up, zip lines and
 * hidden things. Built only when spec.open.explore is set (both reference games set it;
 * the golden hashes in open.test.ts pin their worlds), deterministically, and everything
 * placed can be reached.
 */
import { describe, expect, it } from "vitest";
import { Tile, type Area, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "../build";
import { checkOpenWorld } from "../check/open";
import { flatRoof } from "./explore-roofs";

/** A fixture with every exploration feature at tier 3, a collectible and a note. */
function withExplore(spec0: GameSpec): GameSpec {
  const spec = structuredClone(spec0) as GameSpec;
  const look = spec.items[0]!.look;
  spec.items.push(
    { id: "x1_gull", name: "Brass Gull", kind: "collectible", look, desc: "A small brass bird. Find them all.", ref: "", n: 0 },
    { id: "x1_letter", name: "Torn Letter", kind: "note", look, desc: "Meet me at the old pier at dusk.", ref: "read_letter", n: 0 },
  );
  spec.open!.explore = { interiors: 3, roofs: 3, secrets: 3, collectible: "x1_gull", loot: spec.items.slice(0, 3).map((i) => i.id) };
  return spec;
}

/** Tiles a walker reaches from (sx, sy): open ground, plus blocks and breakables it can clear. */
function flood(a: Area, sx: number, sy: number): Uint8Array {
  const N = a.w;
  const seen = new Uint8Array(N * a.h);
  const pass = (i: number) => {
    const t = a.tiles[i];
    return t === Tile.Empty || t === Tile.Hazard || t === Tile.Breakable || (!!a.open && a.open.block[i]! > 0);
  };
  const start = Math.floor(sy) * N + Math.floor(sx);
  const q = [start];
  seen[start] = 1;
  for (let h = 0; h < q.length; h++) {
    const i = q[h]!;
    const x = i % N, y = (i - x) / N;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= N || ny >= a.h) continue;
      const j = ny * N + nx;
      if (seen[j] || !pass(j)) continue;
      seen[j] = 1;
      q.push(j);
    }
  }
  return seen;
}

const at = (a: Area, x: number, y: number) => Math.floor(y) * a.w + Math.floor(x);

describe.each(Object.entries(OPEN_FIXTURES) as [string, GameSpec][])("%s with exploration", (name, base) => {
  const spec = withExplore(base);
  const world = buildWorld(spec, 1);
  const open = world.areas.open!;
  const o = open.open!;
  const start = open.anchors[world.startAnchor]!;
  const reach = flood(open, start.x, start.y);

  it("builds the same world twice, and passes the world check", () => {
    expect(JSON.stringify(buildWorld(spec, 1))).toBe(JSON.stringify(world));
    const r = checkOpenWorld(spec, world);
    expect(r.issues).toEqual([]);
    expect(r.ok).toBe(true);
  });

  it("leaves the world without exploration untouched", () => {
    const bare = structuredClone(base) as GameSpec;
    delete bare.open!.explore;
    const plain = buildWorld(bare, 1);
    expect(plain.areas.open!.open!.climbs).toBeUndefined();
    expect(plain.areas.open!.open!.secrets).toBeUndefined();
    expect(Object.keys(plain.areas).some((k) => k.startsWith("int_b"))).toBe(false);
  });

  it("wires every enterable building both ways, with its door reachable from the start", () => {
    const rooms = Object.values(world.areas).filter((a) => a.id.startsWith("int_b"));
    if (name === "open_saltmarrow") expect(rooms.length).toBeGreaterThan(5);
    for (const room of rooms) {
      const key = room.id.slice(4);
      const exit = open.exits.find((e) => e.toArea === room.id)!;
      expect(exit, room.id).toBeDefined();
      const front = open.anchors[`door:${key}`]!;
      expect(reach[at(open, front.x, front.y)], `${room.id} door`).toBe(1);
      // The trigger reaches past the door cell (#16); its centre is the door cell.
      expect(open.tiles[at(open, exit.rect.x + exit.rect.w / 2, exit.rect.y + exit.rect.h / 2)]).toBe(Tile.Empty);
      const b = o.buildings.find((x) => x.interior === room.id)!;
      expect(b.door).toEqual(front);
      expect(b.poi ?? "").toBe("");
      // Inside: the entry anchor, a way back to the door, and every container reachable.
      const entry = room.anchors["from:open"]!;
      expect(room.exits.some((e) => e.toArea === "open" && e.toAnchor === `door:${key}`)).toBe(true);
      const inside = flood(room, entry.x, entry.y);
      for (const s of o.secrets!.filter((x) => x.area === room.id)) {
        expect(room.tiles[at(room, s.x, s.y)], s.id).toBe(Tile.Empty);
        expect(inside[at(room, s.x, s.y)], `${s.id} reachable`).toBe(1);
      }
    }
  });

  it("starts every climb on reachable ground and ends it on a walkable roof", () => {
    const climbs = o.climbs ?? [];
    if (name === "open_saltmarrow") {
      expect(climbs.filter((c) => c.kind !== "zipline").length).toBeGreaterThan(10);
      expect(climbs.some((c) => c.kind === "zipline")).toBe(true);
    }
    for (const c of climbs) {
      const b = o.buildings[c.building]!;
      expect(b.walkRoof, `climb at ${c.x},${c.y}`).toBe(true);
      expect(flatRoof(b)).toBe(true);
      const r = b.rect;
      expect(c.to.x >= r.x && c.to.x < r.x + r.w && c.to.y >= r.y && c.to.y < r.y + r.h).toBe(true);
      if (c.kind === "zipline") {
        // One way and downhill: from a taller roof to a lower one.
        const from = o.buildings.findIndex((x) => x.walkRoof && c.x >= x.rect.x && c.x < x.rect.x + x.rect.w && c.y >= x.rect.y && c.y < x.rect.y + x.rect.h);
        expect(from).toBeGreaterThanOrEqual(0);
        expect(o.buildings[from]!.floors).toBeGreaterThan(b.floors);
      } else {
        expect(reach[at(open, c.x, c.y)], `ladder foot ${c.x},${c.y}`).toBe(1);
        expect(open.tiles[at(open, c.x, c.y)]).toBe(Tile.Empty);
      }
    }
  });

  it("hides things on reachable ground, on walkable roofs or in rooms, never in a safe circle or on a gate", () => {
    const secrets = o.secrets ?? [];
    expect(secrets.length).toBeGreaterThan(0);
    expect(new Set(secrets.map((s) => s.id)).size).toBe(secrets.length);
    for (const s of secrets) {
      if (s.area !== "open") continue;
      for (const c of o.safe) expect(Math.hypot(c.x - s.x, c.y - s.y), `${s.id} in a safe circle`).toBeGreaterThan(c.r);
      for (const e of open.exits) {
        const inExit = s.x >= e.rect.x && s.x < e.rect.x + e.rect.w && s.y >= e.rect.y && s.y < e.rect.y + e.rect.h;
        expect(inExit, `${s.id} on an exit`).toBe(false);
      }
      if (s.level === 0) {
        expect(open.tiles[at(open, s.x, s.y)], s.id).toBe(Tile.Empty);
        expect(reach[at(open, s.x, s.y)], `${s.id} reachable`).toBe(1);
      } else {
        const b = o.buildings.find((x) => x.walkRoof && s.x >= x.rect.x && s.x < x.rect.x + x.rect.w && s.y >= x.rect.y && s.y < x.rect.y + x.rect.h);
        expect(b, `${s.id} on a walkable roof`).toBeDefined();
      }
    }
    // The note is placed once; the collectible is counted in the HUD and spread out.
    expect(secrets.filter((s) => s.kind === "note" && s.item === "x1_letter").length).toBe(1);
    if (name === "open_saltmarrow") expect(secrets.filter((s) => s.kind === "collectible").length).toBeGreaterThan(3);
  });

  it("differs between seeds", () => {
    const other = buildWorld(spec, 2).areas.open!.open!;
    expect(JSON.stringify(other.secrets)).not.toBe(JSON.stringify(o.secrets));
  });
});
