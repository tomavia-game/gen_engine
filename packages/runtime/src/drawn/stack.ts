import type { Area } from "@gen/spec";

export interface Standing {
  x: number;
  base: number;
  w: number;
  h: number;
  kind: "fixed" | "landmark" | "built" | "loose";
}

export interface Settled {
  scale: number;
  hide: boolean;
}

const BURIED = 0.22;
const OVERLAP = 0.3;
const LEAST = 0.68;
const RANK = { loose: 0, built: 1, landmark: 2, fixed: 3 } as const;

export function unstack(list: readonly Standing[]): Settled[] {
  const out: Settled[] = list.map(() => ({ scale: 1, hide: false }));
  const order = list.map((_, i) => i).filter((i) => list[i]!.kind === "built" || list[i]!.kind === "landmark").sort((a, b) => list[b]!.base - list[a]!.base);
  for (const f of order) {
    const front = list[f]!;
    if (out[f]!.hide) continue;
    list.forEach((b, i) => {
      const s = out[f]!;
      if (i === f || out[i]!.hide || s.hide) return;
      const gap = front.base - b.base, tall = front.h * s.scale;
      if (gap < 0.05 || gap >= tall) return;
      const over = Math.min(front.x + (front.w * s.scale) / 2, b.x + (b.w * out[i]!.scale) / 2) - Math.max(front.x - (front.w * s.scale) / 2, b.x - (b.w * out[i]!.scale) / 2);
      if (over < Math.min(front.w * s.scale, b.w) * OVERLAP || tall - gap < b.h * BURIED) return;
      if (b.kind === "loose") return void (out[i]!.hide = true);
      const need = (gap + b.h * BURIED) / front.h;
      if (need >= LEAST) return void (s.scale = Math.min(s.scale, need));
      if (RANK[b.kind] > RANK[front.kind]) s.hide = true;
      else if (b.kind !== "fixed") out[i]!.hide = true;
    });
  }
  return out;
}

export const standingKind = (key: string, cat: string): Standing["kind"] => (key.startsWith("objtype:") ? "fixed" : key.startsWith("landmark:") ? "landmark" : cat === "structure" ? "built" : "loose");

export function standingSpawns(area: Pick<Area, "spawns">): Standing[] {
  return area.spawns.filter((s) => s.kind === "object" || s.kind === "npc").map((s) => ({ x: s.x, base: s.y, w: 1, h: 1.4, kind: "fixed" as const }));
}
