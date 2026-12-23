import { Tile } from "@gen/spec";
import { canJump, fullJumper, maxGapAt, maxRise } from "../physics";
import type { Lin } from "./lin";

export const GEOMETRIC_ABILITIES = ["dash", "double_jump", "wall_jump", "glide", "ground_pound", "swim"] as const;

export function abilityObstacle(L: Lin, ability: string, lowRisk: boolean): boolean {
  if (!L.abilities.includes(ability)) return false;
  const without = L.abilities.filter((a) => a !== ability);
  const full = fullJumper(L.kit.spec.player, without);
  switch (ability) {
    case "dash":
      return dashGap(L, maxGapAt(full, 0), lowRisk);
    case "glide":
      return glideGap(L, maxGapAt(full, -3));
    case "double_jump":
      return highLedge(L, maxRise(full, 1) + 1);
    case "wall_jump":
      return wallShaft(L, Math.max(maxRise(full, 1), maxRise(fullJumper(L.kit.spec.player, L.abilities), 1)) + 3);
    case "ground_pound":
      return breakFloor(L);
    case "swim":
      return swimChannel(L);
    default:
      return false;
  }
}

function dashGap(L: Lin, fullNo: number, lowRisk: boolean): boolean {
  const need = fullNo + 2;
  if (lowRisk && canJump(L.j, need + 1, 0)) {
    L.run(1);
    L.wp();
    const x0 = L.x;
    const floor = Math.min(L.kit.H - 3, L.gy + maxRiseAll(L) + 3);
    for (let i = 0; i < need; i++) {
      const x = L.x++;
      for (let y = 0; y < L.kit.H; y++) L.b.set(x, y, y >= floor ? Tile.Solid : Tile.Empty);
      if (i === 0) for (let y = L.gy; y < floor; y++) L.b.set(x, y, Tile.Ladder);
    }
    L.b.waypoint(x0 + need + 0.5, L.gy);
    return true;
  }
  if (!canJump(L.j, need, 0)) return false;
  L.run(1);
  L.wp();
  L.gap(need - 1, 0);
  return true;
}

function maxRiseAll(L: Lin): number {
  return maxRise(fullJumper(L.kit.spec.player, L.abilities), 1);
}

function glideGap(L: Lin, fullNo: number): boolean {
  const need = fullNo + 2;
  const drop = 3;
  if (L.gy + drop > L.maxGy) L.step(-(L.gy + drop - L.maxGy));
  if (!canJump(L.j, need, -drop)) return false;
  L.run(1);
  L.wp();
  L.gap(need - 1, -drop);
  return true;
}

function highLedge(L: Lin, rise: number): boolean {
  if (!canJump(L.j, 1, rise) && !canJump(L.j, 2, rise)) return false;
  if (L.gy - rise < L.minGy) L.step(Math.min(6, L.gy - rise - L.minGy + 6));
  if (L.gy - rise < L.minGy) return false;
  L.run(3);
  L.wp();
  L.gy -= rise;
  L.run(1);
  L.wp();
  return true;
}

function wallShaft(L: Lin, h: number): boolean {
  if (L.gy - h < L.minGy) L.step(Math.min(8, L.gy - h - L.minGy + 8));
  if (L.gy - h < L.minGy) return false;
  L.run(2);
  const wallX = L.x;
  L.kit.column(L.x, L.gy);
  L.kit.block(wallX, Math.max(0, L.gy - h - 6), 1, L.gy - 3 - Math.max(0, L.gy - h - 6), Tile.Solid);
  L.x++;
  L.wp();
  L.run(3);
  L.wp();
  L.gy -= h;
  L.run(1);
  L.wp();
  return true;
}

function breakFloor(L: Lin): boolean {
  const lift = 4;
  if (L.gy - lift - 3 < L.minGy) return false;
  L.run(2);
  L.wp();
  const r = L.rise;
  let up = 0;
  while (up < lift) { const s = Math.min(r, lift - up); L.gy -= s; up += s; L.run(2); }
  const shelfY = L.gy;
  const tunnelY = shelfY + lift;
  const bx = L.x;
  for (let i = 0; i < 3; i++) {
    const x = L.x++;
    L.kit.column(x, tunnelY);
    L.b.set(x, shelfY, Tile.Breakable);
    for (let y = shelfY + 1; y < tunnelY; y++) L.b.set(x, y, Tile.Empty);
  }
  for (let i = 0; i < 5; i++) {
    const x = L.x++;
    L.kit.column(x, tunnelY);
    L.kit.block(x, 0, 1, tunnelY - 3, Tile.Solid);
    for (let y = tunnelY - 3; y < tunnelY; y++) L.b.set(x, y, Tile.Empty);
  }
  for (let y = shelfY + 1; y < tunnelY; y++) L.b.set(bx, y, Tile.Ladder);
  L.b.waypoint(bx + 1.5, shelfY);
  L.b.waypoint(bx + 1.5, tunnelY);
  L.gy = tunnelY;
  L.run(1);
  L.wp();
  return true;
}

function swimChannel(L: Lin): boolean {
  const depth = 5;
  if (L.gy + depth >= L.kit.H - 1) L.step(-(L.gy + depth - (L.kit.H - 2)));
  L.run(2);
  L.wp();
  const w = 9;
  const x0 = L.x;
  for (let i = 0; i < w; i++) {
    const x = L.x++;
    L.kit.column(x, L.gy + depth);
    for (let y = L.gy; y < L.gy + depth; y++) L.b.set(x, y, Tile.Water);
  }
  for (let x = x0 + 3; x < x0 + 6; x++) L.kit.block(x, 0, 1, L.gy + 2, Tile.Solid);
  L.b.waypoint(x0 + 1.5, L.gy + 1);
  L.b.waypoint(x0 + 4.5, L.gy + 3.5);
  L.b.waypoint(x0 + 7.5, L.gy + 1);
  L.run(1);
  L.wp();
  return true;
}
