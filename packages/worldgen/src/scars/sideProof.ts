import { SCARS, type Area, type GameSpec, type Vec2 } from "@gen/spec";
import { isDoorSpawn } from "../check";
import { sideReach, sideTouch, type Reach } from "../check/side";
import { jumper, type Jumper } from "../physics";

export interface SideProof {
  same(area: Area, hosts: ReadonlyMap<string, Vec2>, uids: readonly string[]): boolean;
  stands(x: number, y: number): boolean;
}

const ON_FOOT = -0.4;

interface State {
  j: Jumper;
  abilities: Set<string>;
  shut: boolean;
}

function states(spec: GameSpec): State[] {
  const start = [...spec.player.abilities].sort();
  const all = [...new Set([...start, ...spec.items.filter((i) => i.kind === "ability" && i.ref).map((i) => i.ref), ...spec.rules.flatMap((r) => r.do).filter((a) => a.do === "grant_ability").map((a) => a.ref)])].sort();
  const of = (a: string[], shut: boolean): State => ({ j: jumper(spec.player, a), abilities: new Set(a), shut });
  return [of(start, false), of(start, true), ...(all.length === start.length ? [] : [of(all, false)])];
}

function sourcesOf(area: Area): Vec2[] {
  const arrivals = Object.entries(area.anchors).filter(([k]) => k === "start" || k.startsWith("from:") || k.startsWith("to:")).map(([, p]) => p);
  const n = Math.max(2, SCARS.sideSources - arrivals.length);
  const along = area.route.length ? Array.from({ length: n }, (_, k) => area.route[Math.floor(((k + 0.5) * area.route.length) / n)]!) : [];
  return [...arrivals, ...along];
}

export function sideProof(area: Area, spec: GameSpec): SideProof {
  const closed = new Set(area.spawns.filter((s) => isDoorSpawn(spec, s)).map((s) => s.uid));
  const sources = sourcesOf(area);
  const points: Vec2[] = [
    ...area.spawns, ...Object.values(area.anchors), ...area.route,
    ...area.exits.flatMap((e) => [{ x: e.rect.x + 0.5, y: e.rect.y + e.rect.h }, { x: e.rect.x + e.rect.w - 0.5, y: e.rect.y + e.rect.h }]),
  ];
  const all = states(spec).filter((st) => !st.shut || closed.size > 0);
  const seen = (r: Reach, st: State) => points.map((p) => (sideTouch(r, p.x, p.y, st.j.H) ? "1" : "0")).join("");
  const known = new Map(all.map((st) => [st, new Map<number, boolean>()]));
  let edits: Vec2[] = [];
  const reach = (a: Area, st: State, from: Vec2) => sideReach(a, st.j, { abilities: st.abilities, closed: st.shut ? closed : new Set() }, from, { known: known.get(st)!, edits: a === area ? [] : edits });
  const base = all.map((st) => sources.map((p) => seen(reach(area, st, p), st)));
  const firstReach = sources.map((p) => reach(area, all[0]!, p));
  const hosted = new Map<string, string>();
  return {
    stands: (x, y) => firstReach.some((r) => r.stand.has(y * area.w + x)),
    same(next, hosts, uids) {
      edits = next.tiles.flatMap((t, i) => (t === area.tiles[i] ? [] : [{ x: i % area.w, y: Math.floor(i / area.w) }]));
      for (const [k, st] of all.entries()) {
        for (const [i, p] of sources.entries()) if (seen(reach(next, st, p), st) !== base[k]![i]) return false;
        for (const uid of uids) {
          const host = hosts.get(uid);
          const spawn = next.spawns.find((s) => s.uid === uid);
          if (!host || !spawn) continue;
          if (!firstReach.some((r) => sideTouch(r, host.x, host.y, ON_FOOT))) return false;
          const key = `${k}:${host.x},${host.y}`;
          if (!hosted.has(key)) hosted.set(key, seen(reach(area, st, host), st));
          if (!sideTouch(reach(next, st, host), spawn.x, spawn.y, st.j.H)) return false;
          if (seen(reach(next, st, spawn), st) !== hosted.get(key)) return false;
        }
      }
      return true;
    },
  };
}
