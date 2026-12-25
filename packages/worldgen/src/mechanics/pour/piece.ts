import { Stuff, Tile, powerNumbers, twistIn, type Area, type GameSpec, type Site, type SiteCell, type SiteRole, type Spawn, type SubstanceId } from "@gen/spec";
import { round2 } from "../../canvas";
import { SOURCE_STEP, everAbilities, siteEnv, type SiteEnv } from "../sites/env";
import { registerSiteMaker, type Asked } from "../sites/pick";
import { matFor, setCell, type Frame, type Piece } from "../sites/place";
import { moved, type Stamp, type StampContext } from "./stamp";
import { POUR_SITES, makeStamp, type SiteKind } from "./table";

const TRIES = 4;

export function inHand(spec: GameSpec, region: string, role: SiteRole): SubstanceId[] {
  const s = spec.signature!;
  const own = s.power === "pour" ? s.substance : undefined;
  const other = s.second?.power === "pour" && (s.second.region === region || role === "finale") ? s.second.substance : undefined;
  return [...new Set([own, other].filter((x): x is SubstanceId => !!x))];
}

function sources(area: Area, frame: Frame, at: number, s: Stamp, id: string): void {
  const near: { x: number; y: number }[] = [];
  let stand = s.entry;
  for (const step of s.plan) {
    if (step.do === "go") stand = step;
    if (step.do !== "aim_use" || near.some((n) => Math.hypot(n.x - stand.x, n.y - stand.y) < SOURCE_STEP * 0.6)) continue;
    near.push(stand);
    const uid = `${id}_src${near.length}`;
    area.spawns.push({ uid, kind: "object", ref: uid, objectType: "power_source", ...frame.point(at + stand.x, stand.y - s.ground) });
  }
}

const turnOf = (spec: GameSpec, substance: SubstanceId): 1 | 2 => {
  const s = spec.signature!;
  return s.power === "pour" && s.substance !== substance ? 2 : 1;
};

function layStamp(area: Area, frame: Frame, at: number, id: string, s: Stamp, e: Pick<SiteEnv, "role" | "twist">, spec: GameSpec): Site {
  const stuff = (area.stuff ??= new Array<number>(area.w * area.h).fill(Stuff.None));
  const solved = new Map(s.after);
  const cells: SiteCell[] = [];
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = 0;
  let y1 = 0;
  const cell = (i: number): number => {
    const [x, y] = frame.cell(at + (i % s.w), Math.floor(i / s.w) - s.ground);
    return x < 0 || y < 0 || x >= area.w || y >= area.h ? -1 : y * area.w + x;
  };
  s.tiles.forEach((t, i) => {
    const to = cell(i);
    if (to < 0) return;
    const x = to % area.w;
    const y = Math.floor(to / area.w);
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x + 1);
    y1 = Math.max(y1, y + 1);
    const tile = solved.get(i) ?? t;
    setCell(area, x, y, tile);
    if (solved.has(i)) cells.push([to, t, 0]);
    if (tile === Tile.Empty && solved.has(i)) area.mat[to] = matFor(area, Tile.Solid);
    stuff[to] = s.stuff[i]!;
  });
  if (s.links.length) (area.links ??= []).push(...s.links.map((l) => moved(l, cell)));
  const point = (p: { x: number; y: number }) => frame.point(at + p.x, p.y - s.ground);
  const site: Site = {
    id, kind: s.kind, power: "pour", substance: s.substance, role: e.role, required: e.role !== "bonus",
    rect: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, entry: point(s.entry), goal: point(s.goal),
    plan: s.plan.map((q) => ({ ...q, ...point(q), ...(q.do === "aim_use" ? { state: turnOf(spec, q.state === 2 ? s.second! : s.substance) } : {}) })), cells, spawns: [] as Spawn[],
  };
  (area.sites ??= []).push(site);
  if (e.twist === "borrowed") sources(area, frame, at, s, id);
  area.spawns.push({ uid: `${id}_rest`, kind: "object", ref: `${id}_rest`, objectType: "checkpoint", ...site.entry! });
  return site;
}

export function pieceOfStamp(spec: GameSpec, s: Stamp, e: Pick<SiteEnv, "role" | "twist">): Piece {
  const n = powerNumbers(spec.signature!, "pour", e.twist === "faster");
  const pause = spec.signature!.limit === "cooldown" ? n.wait : 0.5;
  return {
    kind: s.kind, role: e.role, w: s.w, up: s.ground, down: s.h - 1 - s.ground, lingers: true,
    seconds(run) {
      let t = 0;
      let last = s.entry;
      for (const q of s.plan) {
        t += Math.hypot(q.x - last.x, q.y - last.y) / (q.do === "go" ? run : Infinity) + (q.do === "wait" ? q.seconds ?? 0 : q.do === "aim_use" ? pause : 0.2);
        if (q.do === "go") last = q;
      }
      return round2(t);
    },
    place: (area, frame, at, id) => layStamp(area, frame, at, id, s, e, spec),
  };
}

export function stampFor(spec: GameSpec, k: SiteKind, o: Pick<Asked, "region" | "role" | "rng">): Stamp | undefined {
  const e = siteEnv(spec, { ...o, power: "pour" });
  const c: StampContext = {
    rng: o.rng, role: o.role, substance: k.substance, strength: spec.signature!.strength, gap: Math.ceil(e.gap) - 2, rise: Math.floor(e.rise),
    swims: everAbilities(spec).includes("swim"),
  };
  return makeStamp(k.kind, e.view, c);
}

export function pourPiece(spec: GameSpec, o: Asked): Piece | null {
  const view = spec.meta.view;
  const held = inHand(spec, o.region, o.role);
  const fit = POUR_SITES.filter((k) => k.views.includes(view) && held.includes(k.substance) && (!k.second || held.includes(k.second)));
  const asked = fit.filter((k) => k.roles.includes(o.role));
  const from = asked.length ? asked : fit;
  if (!from.length) return null;
  const turned = from.map((_, i) => from[(i + o.turn) % from.length]!);
  const joint = turned.filter((k) => k.second);
  const lead = o.role === "bonus" ? turned : [...joint, ...turned.filter((k) => !k.second)];
  const order = [...lead.filter((k) => !o.not?.has(k.kind)), ...lead.filter((k) => o.not?.has(k.kind)), ...fit.filter((k) => !from.includes(k))];
  const twist = twistIn(spec.signature!, o.region);
  for (const k of order)
    for (let n = 0; n < TRIES; n++) {
      const s = stampFor(spec, k, { region: o.region, role: o.role, rng: o.rng.fork(`${k.kind}:${k.substance}`, n) });
      if (s) return pieceOfStamp(spec, s, { role: o.role, twist });
    }
  return null;
}

registerSiteMaker("pour", pourPiece);
