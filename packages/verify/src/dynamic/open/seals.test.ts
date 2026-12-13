/**
 * #22: a district the story opens later is sealed from the start. On the built world of both reference games, a walk
 * from the start that crosses no gated door, no seal wall and no water never sets foot in a district behind a gated
 * crossing, and does reach every district the start joins without one. (The sim's side, that side jobs only send the
 * player where they can go, is packages/sim/src/open/city/places.test.ts.)
 */
import { describe, expect, it } from "vitest";
import { districtAt, parseSpec, Tile, type Area, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";

/** Districts the start's district joins through crossings with no gate on either side's listing. */
function openAtStart(spec: GameSpec, from: string): Set<string> {
  const districts = new Set(spec.regions.filter((r) => r.layout === "top_open").map((r) => r.id));
  const pair = new Map<string, boolean>();
  const key = (u: string, v: string) => (u < v ? `${u}|${v}` : `${v}|${u}`);
  for (const r of spec.regions)
    for (const c of r.connections) if (districts.has(r.id) && districts.has(c.to)) pair.set(key(r.id, c.to), (pair.get(key(r.id, c.to)) ?? true) && !c.gate);
  const seen = new Set([from]);
  const q = [from];
  while (q.length) {
    const a = q.shift()!;
    for (const [k, ok] of pair) {
      if (!ok) continue;
      const [u, v] = k.split("|") as [string, string];
      const b = u === a ? v : v === a ? u : "";
      if (b && !seen.has(b)) (seen.add(b), q.push(b));
    }
  }
  return seen;
}

/** Cells of the open area a person on foot reaches from a point, with every gated door shut. */
function walk(spec: GameSpec, a: Area, sx: number, sy: number): Uint8Array {
  const shut = new Uint8Array(a.w * a.h);
  const gated = new Set(spec.objects.filter((o) => o.gate).map((o) => o.id));
  for (const s of a.spawns) {
    if (s.kind !== "object" || s.objectType !== "door" || !(s.props?.gate || gated.has(s.ref))) continue;
    const w = s.props?.w ?? 1, h = s.props?.h ?? 1;
    for (let y = Math.floor(s.y - h / 2); y < Math.ceil(s.y + h / 2); y++)
      for (let x = Math.floor(s.x - w / 2); x < Math.ceil(s.x + w / 2); x++) if (x >= 0 && y >= 0 && x < a.w && y < a.h) shut[y * a.w + x] = 1;
  }
  const pass = (i: number) => !shut[i] && (a.tiles[i] === Tile.Empty || a.tiles[i] === Tile.Hazard);
  const seen = new Uint8Array(a.w * a.h);
  const s0 = Math.floor(sy) * a.w + Math.floor(sx);
  const q = [s0];
  seen[s0] = 1;
  for (let k = 0; k < q.length; k++) {
    const i = q[k]!;
    const x = i % a.w;
    for (const j of [x > 0 ? i - 1 : -1, x < a.w - 1 ? i + 1 : -1, i - a.w, i + a.w]) {
      if (j < 0 || j >= a.w * a.h || seen[j] || !pass(j)) continue;
      seen[j] = 1;
      q.push(j);
    }
  }
  return seen;
}

describe.each(Object.keys(OPEN_FIXTURES))("%s: sealed districts", (id) => {
  const spec = parseSpec(OPEN_FIXTURES[id]!);
  it.each([1, 2, 3, 4, 5])("seed %i: no walk from the start enters a district behind a gated crossing", (seed) => {
    const world = buildWorld(spec, seed);
    const a = world.areas.open!;
    const start = world.areas[world.startArea]!.anchors[world.startAnchor]!;
    expect(world.startArea).toBe("open");
    const home = districtAt(a, start.x, start.y);
    const open = openAtStart(spec, home);
    const sealed = spec.regions.filter((r) => r.layout === "top_open" && !open.has(r.id)).map((r) => r.id);
    expect(sealed.length, "the reference game seals a district").toBeGreaterThan(0);
    const seen = walk(spec, a, start.x, start.y);
    const entered = new Map<string, number>();
    for (let i = 0; i < seen.length; i++) {
      if (!seen[i]) continue;
      const d = districtAt(a, (i % a.w) + 0.5, Math.floor(i / a.w) + 0.5);
      entered.set(d, (entered.get(d) ?? 0) + 1);
    }
    for (const d of sealed) expect(entered.get(d) ?? 0, `${d} is sealed at the start but a walk reaches it`).toBe(0);
    for (const d of open) expect(entered.get(d) ?? 0, `${d} is open at the start but no walk reaches it`).toBeGreaterThan(0);
  });
});
