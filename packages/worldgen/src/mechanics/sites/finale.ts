import { DUEL_TUNING, ESCAPE_TUNING, SIDE, TOP, Tile, slot, t5, type Area, type BuiltWorld, type FinaleKind, type GameSpec, type PowerId } from "@gen/spec";
import { hashSeed, Rng } from "../../rng";
import { Cut } from "./cut";
import { siteEnv, type SiteEnv } from "./env";
import { buildSite } from "./pick";
import { pieceOf, placeSlab, setCell, sideFrame, slabOf, topFrame, type Piece } from "./place";

const EDGE = 2;
const DUEL_ROOM = 22;

const kindCounts = (built: BuiltWorld): Map<string, number> => {
  const n = new Map<string, number>();
  for (const a of Object.values(built.areas)) for (const s of a.sites ?? []) if (s.required) n.set(s.kind, (n.get(s.kind) ?? 0) + 1);
  return n;
};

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
  const gate = c.hall(1);
  c.thing("door", gate + 0.5, c.mid, c.side ? { w: 1, h: 4 } : { w: 1, h: 3 });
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

function finalePieces(built: BuiltWorld, spec: GameSpec, region: string, kind: FinaleKind, rng: Rng): Piece[] {
  const s = spec.signature!;
  const powers: PowerId[] = s.second ? [s.power, s.second.power] : [s.power];
  const used = new Set<string>();
  const seen = kindCounts(built);
  const out: Piece[] = [];
  const add = (n: number) => {
    for (let k = 0; k < n; k++) {
      const piece = buildSite(spec, { power: powers[k % powers.length]!, region, role: "finale", rng: rng.fork("finale", k), turn: k, not: used, seen });
      if (!piece) continue;
      used.add(piece.kind);
      out.push(piece);
    }
  };
  if (kind === "duel" || kind === "siege") {
    const e = siteEnv(spec, { power: s.power, region, role: "finale", rng: rng.fork("duel") });
    const foes = e.fights ? duelFoes(spec, region, kind === "siege" ? 2 : 1) : [];
    if (foes.length) {
      add(1);
      out.push(pieceOf(duelRoom(spec, region, e, foes)));
      return out;
    }
  }
  add(kind === "verdict" ? 2 : kind === "escape" ? 4 : 3);
  return out;
}

export const FINALE = "__finale";

type Look = Pick<Area, "regionId" | "view" | "layout" | "biome" | "palette" | "lighting" | "weather" | "backdrop">;

export function slabArea(like: Look, pieces: Piece[], id: string): Area {
  const slab = slabOf(pieces);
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
  placeSlab(area, slab, frame, pieces.map((_, k) => `${id}_${k + 1}`));
  const start = frame.point(1.5, side ? 0 : 0.5);
  area.anchors.start = start;
  area.anchors.goal = { ...area.sites![area.sites!.length - 1]!.goal };
  area.route = [start, ...area.sites!.map((x) => ({ ...x.goal }))];
  return area;
}

export function buildFinale(built: BuiltWorld, spec: GameSpec, seed: number, region: string): Area | null {
  const pieces = finalePieces(built, spec, region, spec.signature!.finale, new Rng(hashSeed(seed >>> 0, "sites", "finale")));
  if (!pieces.length) return null;
  const area = slabArea(built.areas[region]!, pieces, `${region}${FINALE}`);
  if (spec.signature!.finale === "escape") addChase(area, spec, pieces);
  return area;
}

const waitingGap = (pieces: Piece[], run: number, speed: number): number =>
  Math.max(0, ...pieces.map((p) => (p.lingers ? Math.ceil(speed * p.seconds(run) * ESCAPE_TUNING.wait) : 0)));

function addChase(area: Area, spec: GameSpec, pieces: Piece[]): void {
  const side = area.view === "side";
  const start = area.anchors.start!;
  const end = area.anchors.goal!;
  const run = side ? t5(SIDE.runSpeed, spec.player.speed) : t5(TOP.moveSpeed, spec.player.speed);
  const seconds = pieces.reduce((t, p) => t + p.seconds(run), 0) * ESCAPE_TUNING.slack;
  const from = side ? start.x - ESCAPE_TUNING.gap : start.y + ESCAPE_TUNING.gap;
  const to = side ? end.x : end.y;
  const speed = Math.round((Math.abs(to - from) / seconds) * 100) / 100;
  const chase = { axis: side ? "x" as const : "y" as const, from, to, speed };
  const gap = waitingGap(pieces, run, speed);
  area.sites![0]!.chase = gap > ESCAPE_TUNING.gap ? { ...chase, from: side ? start.x - gap : start.y + gap, gap } : chase;
}
