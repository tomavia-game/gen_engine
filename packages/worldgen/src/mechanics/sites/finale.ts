import { DUEL_TUNING, ESCAPE_TUNING, SIDE, TOP, Tile, slot, t5, type Area, type BuiltWorld, type FinaleKind, type GameSpec, type PowerId } from "@gen/spec";
import { hashSeed, Rng } from "../../rng";
import { Cut } from "./cut";
import { siteEnv, type SiteEnv } from "./env";
import { buildSite } from "./pick";
import { placeCut, setCell, sideFrame, slabOf, topFrame } from "./place";

const EDGE = 2;
const DUEL_ROOM = 22;

export function lastRegion(spec: GameSpec, order: readonly string[]): string {
  const w = spec.win;
  const region = w.kind === "boss" ? spec.regions.find((r) => r.boss === w.ref)?.id : undefined;
  return region ?? order[order.length - 1]!;
}

const duelFoes = (spec: GameSpec, region: string, n: number): string[] => {
  const of = spec.regions.find((r) => r.id === region)?.enemies.map((e) => e.enemy) ?? [];
  const known = spec.enemies.filter((e) => !e.flying && ["guard", "chaser", "brute", "charger", "walker", "hopper"].includes(e.archetype));
  const here = known.filter((e) => of.includes(e.id));
  const list = [...here, ...known.filter((e) => !here.includes(e))].sort((a, b) => Number(here.includes(b)) - Number(here.includes(a)) || b.toughness - a.toughness);
  return list.length ? Array.from({ length: n }, (_, i) => list[i % list.length]!.id) : [];
};

function duelRoom(spec: GameSpec, region: string, e: SiteEnv, foes: string[]): Cut {
  const c = new Cut(e, foes.length > 1 ? "siege" : "duel");
  c.room(4);
  const h = 7;
  const x = c.side ? c.hall(DUEL_ROOM, h) : c.w;
  if (!c.side) {
    c.block(x, -7, DUEL_ROOM - 6, 15, Tile.Empty);
    c.w += DUEL_ROOM - 6;
  }
  const w = c.w - x;
  foes.forEach((ref, i) => c.thing(ref, x + w * (0.55 + (0.35 * i) / foes.length), c.side ? 0 : c.mid + (i % 2 ? 3 : -3) * (i ? 1 : 0), {}, "enemy"));
  const tier = Math.max(1, Math.min(5, spec.regions.find((r) => r.id === region)?.difficulty ?? 3));
  c.duel = { x, y: c.side ? -h : -7, w, h: c.side ? h : 15, hp: t5(DUEL_TUNING.hp, tier) / (foes.length > 1 ? 2 : 1) };
  c.step("strike", x + 2);
  return c.end();
}

function finaleCuts(spec: GameSpec, region: string, kind: FinaleKind, rng: Rng): Cut[] {
  const s = spec.signature!;
  const powers: PowerId[] = s.second ? [s.power, s.second.power] : [s.power];
  const used = new Set<string>();
  const out: Cut[] = [];
  const add = (n: number) => {
    for (let k = 0; k < n; k++) {
      const cut = buildSite(spec, { power: powers[k % powers.length]!, region, role: "finale", rng: rng.fork("finale", k), turn: k, not: used });
      if (!cut) continue;
      used.add(cut.kind);
      out.push(cut);
    }
  };
  if (kind === "duel" || kind === "siege") {
    const e = siteEnv(spec, { power: s.power, region, role: "finale", rng: rng.fork("duel") });
    const foes = e.fights ? duelFoes(spec, region, kind === "siege" ? 3 : 1) : [];
    if (foes.length) {
      add(1);
      out.push(duelRoom(spec, region, e, foes));
      return out;
    }
  }
  add(kind === "verdict" ? 2 : kind === "escape" ? 4 : 3);
  return out;
}

export const planSeconds = (spec: GameSpec, cut: Cut): number => {
  const run = spec.meta.view === "side" ? t5(SIDE.runSpeed, spec.player.speed) : t5(TOP.moveSpeed, spec.player.speed);
  let t = 0;
  let x = 1.5;
  let y = 0;
  for (const s of cut.plan) {
    t += Math.hypot(s.x - x, s.y - y) / run + (s.do === "go" ? 0.1 : s.do === "wait" ? 2 : 0.7);
    x = s.x;
    y = s.y;
  }
  return t;
};

export const FINALE = "__finale";

type Look = Pick<Area, "regionId" | "view" | "layout" | "biome" | "palette" | "lighting" | "weather" | "backdrop">;

export function cutsArea(like: Look, spec: GameSpec, cuts: Cut[], id: string): Area {
  const slab = slabOf(cuts);
  const side = like.view === "side";
  const w = side ? slab.w + EDGE * 2 : slab.up + slab.down + 2;
  const h = side ? slab.up + slab.down + 1 : slab.w + EDGE * 2;
  const area: Area = {
    id, regionId: like.regionId, view: like.view, layout: like.layout, w, h,
    tiles: new Array<number>(w * h).fill(Tile.Solid), mat: new Array<number>(w * h).fill(0), materials: [{ key: "" }],
    rooms: [], spawns: [], decor: [], anchors: {}, exits: [], biome: like.biome, palette: like.palette, lighting: like.lighting,
    weather: like.weather, backdrop: like.backdrop.length ? [...like.backdrop] : [slot.backdrop(like.biome, "far")], route: [],
  };
  if (!side) area.floor = new Array<number>(w * h).fill(0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) setCell(area, x, y, Tile.Solid);
  const frame = side ? sideFrame(EDGE, slab.up, slab.w, false) : topFrame(slab.up, h - EDGE);
  slab.cuts.forEach(({ cut, at }, k) => placeCut(area, spec, cut, at, frame, `${id}_${k + 1}`, true));
  const start = frame.point(1.5, side ? 0 : 0.5);
  area.anchors.start = start;
  area.anchors.goal = { ...area.sites![area.sites!.length - 1]!.goal };
  area.route = [start, ...area.sites!.map((x) => ({ ...x.goal }))];
  return area;
}

export function buildFinale(built: BuiltWorld, spec: GameSpec, seed: number, region: string): Area | null {
  const cuts = finaleCuts(spec, region, spec.signature!.finale, new Rng(hashSeed(seed >>> 0, "sites", "finale")));
  if (!cuts.length) return null;
  const area = cutsArea(built.areas[region]!, spec, cuts, `${region}${FINALE}`);
  if (spec.signature!.finale === "escape") addChase(area, spec, cuts);
  return area;
}

function addChase(area: Area, spec: GameSpec, cuts: Cut[]): void {
  const side = area.view === "side";
  const start = area.anchors.start!;
  const end = area.anchors.goal!;
  const seconds = cuts.reduce((t, c) => t + planSeconds(spec, c), 0) * ESCAPE_TUNING.slack;
  const from = side ? start.x - ESCAPE_TUNING.gap : start.y + ESCAPE_TUNING.gap;
  const to = side ? end.x : end.y;
  area.sites![0]!.chase = { axis: side ? "x" : "y", from, to, speed: Math.round((Math.abs(to - from) / seconds) * 100) / 100 };
}
