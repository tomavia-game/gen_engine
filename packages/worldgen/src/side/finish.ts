/**
 * Side-view finishing passes: ceilings for enclosed biomes and the
 * decoration pass. Decoration is placed with intent: clusters rather than
 * scatter, tall things framing the start of each beat, lights at checkpoints
 * and doors, hanging growth under ceilings and platforms, wall pieces on
 * interior back walls, glowing pieces through dark regions.
 */
import { Tile, sideEnvelope, slot, type Area, type DecorCategory } from "@gen/spec";
import { sideReach, sideTouch } from "../check/side";
import { jumper } from "../physics";
import { INDOOR, ORGANIC, isDark, isFlying } from "../content";
import type { SideKit, Zone } from "./kit";

const LIGHT_COLOR: Record<string, string> = {
  cave: "#7fe0ff", crystal_cave: "#b48cff", volcano: "#ff7a3a", alien: "#7dffb0", underwater: "#6fd6ff",
  lab: "#bfe9ff", space_station: "#9fd0ff", factory: "#ffb36b", haunted: "#b8ff9c", crypt: "#c8b6ff",
};
export const lightColor = (biome: string) => LIGHT_COLOR[biome] ?? "#ffc874";

/** A stone or earth ceiling that follows the route at a comfortable height. */
export function finishSide(kit: SideKit): void {
  if (!kit.ceiling) return;
  const b = kit.b;
  const need = new Array(b.w).fill(b.h);
  for (let x = 0; x < b.w; x++)
    for (let y = 0; y < b.h; y++) if (b.get(x, y) !== Tile.Empty && b.get(x, y) !== Tile.Water) { need[x] = y; break; }
  const mark = (x: number, y: number) => { const i = Math.floor(x); if (i >= 0 && i < b.w) need[i] = Math.min(need[i], Math.floor(y) - 2); };
  for (const p of b.route) mark(p.x, p.y);
  for (const s of b.spawns) {
    mark(s.x, s.y - 1);
    for (const p of s.props?.path ?? []) mark(p.x, p.y);
  }
  const wob = kit.rng.fork("ceiling");
  // Headroom for the biggest jump the player will have here, so ceilings never eat a required arc.
  const gained = kit.plan.region.beats.map((x) => kit.spec.items.find((i) => i.id === x.ref && i.kind === "ability")?.ref ?? "");
  const env = sideEnvelope(kit.spec.player, [...new Set([...kit.plan.abilities, ...gained])].filter(Boolean));
  const clearance = Math.max(5, Math.ceil(env.maxClimb) + 2);
  const ceil = new Array(b.w).fill(0);
  for (let x = 0; x < b.w; x++) {
    let m = b.h;
    for (let d = -4; d <= 4; d++) m = Math.min(m, need[Math.max(0, Math.min(b.w - 1, x + d))]);
    ceil[x] = m - clearance - (wob.chance(0.3) ? 1 : 0);
  }
  // Limit the slope so the ceiling reads as rock, not noise.
  for (let x = 1; x < b.w; x++) ceil[x] = Math.min(ceil[x], ceil[x - 1] + 2);
  for (let x = b.w - 2; x >= 0; x--) ceil[x] = Math.min(ceil[x], ceil[x + 1] + 2);
  for (let x = 0; x < b.w; x++) for (let y = 0; y <= ceil[x]; y++) if (b.get(x, y) === Tile.Empty) b.set(x, y, Tile.Solid);
}

export function landmarkSetPiece(kit: SideKit, id: string, x: number, gy: number): void {
  const b = kit.b;
  b.decoKey(slot.landmark(id), x, gy, "back", { scale: 1.8 });
  b.deco("tall", x - 5, gy, "back", { scale: 1.3, sway: ORGANIC.has(kit.b.biome) });
  b.deco("tall", x + 5.5, gy, "back", { scale: 1.2, flip: true, sway: ORGANIC.has(kit.b.biome) });
  b.deco("light", x - 2.6, gy, "mid", { light: { r: 4, color: lightColor(kit.b.biome) }, scale: 0.8 });
  b.deco("small", x + 1.8, gy, "front", { scale: 0.8 });
  b.deco("sign", x - 3.6, gy, "mid", { scale: 0.8 });
}

/** Top surfaces of ground runs (column, surface row), left to right. */
function surfaces(kit: SideKit): { x: number; gy: number; kind: number }[] {
  const b = kit.b;
  const out: { x: number; gy: number; kind: number }[] = [];
  for (let x = 0; x < b.w; x++)
    for (let y = 2; y < b.h - 1; y++) {
      const t = b.get(x, y);
      if ((t === Tile.Solid || t === Tile.OneWay) && b.get(x, y - 1) === Tile.Empty && b.get(x, y - 2) === Tile.Empty) out.push({ x, gy: y, kind: t });
    }
  return out;
}

/**
 * Safety net after all geometry: anything standing inside terrain (a host
 * dropped onto a step, a boss onto a dais) is lifted onto the surface above.
 */
export function settleSpawns(kit: SideKit): void {
  const b = kit.b;
  const blocked = (x: number, y: number) => { const t = b.get(x, y); return t === Tile.Solid || t === Tile.Breakable; };
  const lift = (p: { x: number; y: number }) => {
    const x = Math.floor(p.x);
    let y = Math.round(p.y);
    if (!blocked(x, y - 1)) return;
    for (let k = 0; k < 6 && blocked(x, y - 1); k++) y--;
    if (!blocked(x, y - 1) && !blocked(x, y - 2)) { p.y = y; return; }
    // Nothing above: try below (a hovering spawn inside a hanging block).
    for (let yy = Math.round(p.y) + 1; yy < Math.round(p.y) + 8; yy++) if (!blocked(x, yy - 1) && !blocked(x, yy - 2)) { p.y = yy; return; }
  };
  for (const s of b.spawns) if (!s.props?.path && s.kind !== "boss" || s.kind === "boss") lift(s);
  for (const k of Object.keys(b.anchors)) lift(b.anchors[k]!);
}

/**
 * Optional content (pickup trails, upper-route foes) must never be a lie: drop
 * any the finished stage cannot reach, using every ability the region grants.
 */
export function pruneOptional(kit: SideKit): void {
  const b = kit.b;
  const gained = kit.plan.region.beats.map((x) => kit.spec.items.find((i) => i.id === x.ref && i.kind === "ability")?.ref ?? "");
  const abilities = [...new Set([...kit.plan.abilities, ...gained])].filter(Boolean).sort();
  const from = b.anchors.start ?? b.anchors[`from:${kit.plan.from}`] ?? Object.entries(b.anchors).find(([k]) => k.startsWith("from:"))?.[1] ?? b.route[0];
  if (!from) return;
  const area = { w: b.w, h: b.h, tiles: b.tiles, spawns: b.spawns } as unknown as Area;
  const j = jumper(kit.spec.player, abilities);
  const reach = sideReach(area, j, { abilities: new Set(abilities), closed: new Set() }, from);
  for (let i = b.spawns.length - 1; i >= 0; i--) {
    const s = b.spawns[i]!;
    const flyer = s.kind === "enemy" && kit.content.enemies.some((e) => e.id === s.ref && isFlying(e));
    if (sideTouch(reach, s.x, s.y, j.H, flyer)) continue;
    if (kit.optional.has(s.uid)) { b.spawns.splice(i, 1); continue; }
    // A required foe stranded on an unreachable perch walks down to the nearest ground the player can reach.
    if (s.kind === "enemy" && !s.props) {
      let best = -1, bd = Infinity;
      for (const k of reach.stand) {
        const x = (k % b.w) + 0.5, y = Math.floor(k / b.w);
        const d = Math.hypot(x - s.x, (y - s.y) * 1.5);
        if (d < bd && kit.isSafe(x, y)) { bd = d; best = k; }
      }
      if (best >= 0) { s.x = (best % b.w) + 0.5; s.y = Math.floor(best / b.w); }
    }
  }
}

export function decorateSide(kit: SideKit): void {
  settleSpawns(kit);
  pruneOptional(kit);
  const b = kit.b;
  const rng = kit.rng.fork("decor");
  const organic = ORGANIC.has(b.biome);
  const indoor = INDOOR.has(b.biome);
  const dark = isDark(b.info.lighting);
  const color = lightColor(b.biome);
  const taken = new Set<string>();
  const busy = (x: number, gy: number, layer: string, r = 1) => {
    for (let d = -r; d <= r; d++) if (taken.has(`${layer}:${Math.round(x) + d}:${gy}`)) return true;
    return false;
  };
  const put = (cat: DecorCategory, x: number, gy: number, layer: "far" | "back" | "mid" | "front", o: { scale?: number; sway?: boolean; light?: { r: number; color: string }; flip?: boolean } = {}) => {
    if (busy(x, gy, layer, cat === "tall" || cat === "structure" ? 2 : 0)) return;
    taken.add(`${layer}:${Math.round(x)}:${gy}`);
    b.deco(cat, x, gy, layer, { flip: rng.chance(0.5), ...o });
  };
  const spawnNear = (x: number, gy: number) => b.spawns.some((s) => Math.abs(s.x - x) < 1.2 && Math.abs(s.y - gy) < 1.5);
  const zoneAt = (x: number): Zone | undefined => kit.zones.find((z) => x >= z.x0 && x < z.x1);

  // Ground clusters.
  const surf = surfaces(kit).filter((s) => s.kind === Tile.Solid);
  let nextCluster = 2;
  for (const s of surf) {
    if (s.x < nextCluster) continue;
    const z = zoneAt(s.x);
    nextCluster = s.x + rng.int(5, 9);
    if (spawnNear(s.x + 0.5, s.gy)) continue;
    const x = s.x + 0.5;
    const roll = rng.next();
    if (roll < 0.45) {
      put("bush", x, s.gy, "mid", { sway: organic, scale: rng.range(0.8, 1.15) });
      put("small", x + rng.range(0.9, 1.6), s.gy, "mid", { sway: organic, scale: rng.range(0.6, 0.9) });
      if (rng.chance(0.5)) put("small", x - rng.range(0.8, 1.4), s.gy, "mid", { sway: organic, scale: 0.7 });
    } else if (roll < 0.7) {
      put("rock", x, s.gy, "mid", { scale: rng.range(0.8, 1.2) });
      put("small", x + 1.1, s.gy, "mid", { sway: organic, scale: 0.7 });
    } else if (roll < 0.85 && z?.mood !== "tense") {
      put("tall", x, s.gy, "back", { sway: organic, scale: rng.range(1.0, 1.5) });
      put("bush", x + 1.3, s.gy, "mid", { sway: organic, scale: 0.9 });
    } else if (rng.chance(0.4)) {
      put("small", x, s.gy, "front", { sway: organic, scale: rng.range(0.8, 1.1) });
    }
    if (z?.mood === "calm" && rng.chance(0.25)) put("container", x + 2.2, s.gy, "mid", { scale: 0.9 });
  }

  // Tall pieces frame the start of each beat; calm zones get furniture or a lamp.
  for (const z of kit.zones) {
    const s = surf.find((p) => p.x >= z.x0 && p.x < z.x0 + 3);
    if (s && !spawnNear(s.x + 0.5, s.gy)) put("tall", s.x + 0.2, s.gy, "back", { sway: organic, scale: rng.range(1.2, 1.7) });
    if (z.mood === "calm") {
      const mid = surf.find((p) => p.x >= Math.floor((z.x0 + z.x1) / 2) + 2);
      if (mid && !spawnNear(mid.x + 0.5, mid.gy)) {
        if (indoor) put("furniture", mid.x + 0.5, mid.gy, "back");
        put("light", mid.x + 1.6, mid.gy, "back", { light: { r: 4, color } });
      }
    }
    if (z.beat === "boss" || z.beat === "miniboss") {
      const at = surf.find((p) => p.x >= z.x0 && p.x < z.x0 + 2);
      if (at) put("sign", at.x + 0.5, at.gy, "mid", { scale: 0.9 });
    }
    if (z.beat === "rest" || z.beat === "npc" || z.beat === "shop") {
      const at = surf.find((p) => p.x >= z.x1 - 4 && p.x < z.x1);
      if (at && !spawnNear(at.x + 0.5, at.gy)) put("container", at.x + 0.5, at.gy, "mid");
    }
  }

  // Glowing pieces along the way in dark regions.
  if (dark) {
    let next = 4;
    for (const s of surf) {
      if (s.x < next) continue;
      if (spawnNear(s.x + 0.5, s.gy)) continue;
      put("light", s.x + 0.5, s.gy, "back", { light: { r: 4.5, color } });
      next = s.x + rng.int(11, 16);
    }
  }

  // Hanging growth under ceilings, overhangs and floating platforms.
  let nextHang = 0;
  for (let x = 1; x < b.w - 1; x++) {
    if (x < nextHang) continue;
    for (let y = 1; y < b.h - 6; y++) {
      const t = b.get(x, y);
      if ((t === Tile.Solid || t === Tile.OneWay) && b.get(x, y + 1) === Tile.Empty && b.get(x, y + 2) === Tile.Empty && b.get(x, y + 3) === Tile.Empty) {
        const under = t === Tile.OneWay || y > 0 && b.get(x, y - 1) !== Tile.Empty;
        if (!under) continue;
        if (rng.chance(t === Tile.OneWay ? 0.5 : 0.35)) {
          b.deco("hanging", x + 0.5, y + 1, "back", { sway: organic || b.biome === "swamp", scale: rng.range(0.8, 1.3), flip: rng.chance(0.5) });
          if (rng.chance(0.4)) b.deco("hanging", x + 1.4, y + 1, "back", { sway: organic, scale: 0.7 });
          nextHang = x + rng.int(3, 6);
        }
        break;
      }
    }
  }

  // Interior back walls: windows, shelves, banners at head height in calm stretches.
  if (indoor) {
    let next = 3;
    for (const s of surf) {
      if (s.x < next) continue;
      const z = zoneAt(s.x);
      if (z?.mood === "tense" && rng.chance(0.6)) continue;
      // Needs open space above to show the wall.
      if ([3, 4, 5].every((d) => b.get(s.x, s.gy - d) === Tile.Empty)) {
        b.deco("wall", s.x + 0.5, s.gy - 2.5, "far", { scale: rng.range(0.9, 1.2), flip: rng.chance(0.5) });
        next = s.x + rng.int(8, 12);
      }
    }
  }

  // Water edges.
  for (let x = 1; x < b.w - 1; x++)
    for (let y = 1; y < b.h; y++)
      if (b.get(x, y) === Tile.Water && b.get(x, y - 1) === Tile.Empty && (b.get(x - 1, y) !== Tile.Water || b.get(x + 1, y) !== Tile.Water) && rng.chance(0.7)) {
        b.deco("water", x + 0.5, y, "front", { sway: true });
        break;
      }

  // Large background structures in set-piece-free outdoor stretches.
  if (!indoor) {
    let next = 20;
    for (const s of surf) {
      if (s.x < next) continue;
      const z = zoneAt(s.x);
      if (z?.mood === "set") continue;
      put("structure", s.x + 0.5, s.gy, "far", { scale: rng.range(0.9, 1.3) });
      next = s.x + rng.int(40, 60);
    }
  }
}
