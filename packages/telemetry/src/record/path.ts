import { TELEMETRY_LIMITS, type TelemetryPath } from "@gen/spec";
import { safeId, tile } from "./ids";

interface PathPoint {
  a: string;
  t: number;
  x: number;
  y: number;
}

const PENDING = TELEMETRY_LIMITS.pathPoints * 4;

export function thinEvenly<T>(items: readonly T[], max: number): T[] {
  if (items.length <= max) return [...items];
  if (max < 2) return items.slice(0, max);
  return Array.from({ length: max }, (_, i) => items[Math.round((i * (items.length - 1)) / (max - 1))]!);
}

export class PathTrail {
  private points: PathPoint[] = [];

  add(area: string, t: number, x: number, y: number): void {
    if (this.points.length >= PENDING) this.points = thinEvenly(this.points, PENDING / 2);
    this.points.push({ a: safeId(area), t, x: tile(x), y: tile(y) });
  }

  drain(): TelemetryPath[] | undefined {
    if (!this.points.length) return undefined;
    const visits = new Map<string, number>();
    for (const p of this.points) visits.set(p.a, (visits.get(p.a) ?? 0) + 1);
    const areas = new Set([...visits].sort((p, q) => q[1] - p[1]).slice(0, TELEMETRY_LIMITS.pathAreas).map(([a]) => a));
    const kept = thinEvenly(this.points.filter((p) => areas.has(p.a)), TELEMETRY_LIMITS.pathPoints);
    this.points = [];
    const byArea = new Map<string, number[]>();
    for (const p of kept) {
      const flat = byArea.get(p.a) ?? [];
      flat.push(p.t, p.x, p.y);
      byArea.set(p.a, flat);
    }
    return [...byArea].map(([a, p]) => ({ a, p }));
  }
}
