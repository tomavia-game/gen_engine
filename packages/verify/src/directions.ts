import { runCount, runWorldSeed, type Area, type BuiltWorld, type GameSpec, type Vec2 } from "@gen/spec";
import { snappedCompass } from "@gen/sim/guide/words";
import { readableText } from "./text";

const WAY = "(?:north|south)(?:[- ]?(?:east|west))?|east|west";
const LANDMARK_NEAR = 4;
const escRe = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export interface DirectionHit {
  path: string;
  text: string;
  place: string;
  said: string;
  now: string;
  next: boolean;
  fixed: string;
}

interface Claim { place: string; said: string; at: number; end: number; swap(way: string): string; drop(next: boolean): string }

interface Spot { area: Area; at: Vec2 }

const bareName = (n: string) => n.trim().replace(/^the\s+/i, "");
const wayOf = (w: string) => w.toLowerCase().replace(/(?:ern|wards?)$/, "").replace(/[- ]/g, "");
const cased = (like: string, w: string) => (/^[A-Z]/.test(like) ? w.charAt(0).toUpperCase() + w.slice(1) : w);

export function directionClaims(text: string, places: readonly string[]): Claim[] {
  const names = [...new Set(places.map(bareName))].filter((n) => n.length >= 3).sort((a, b) => b.length - a.length);
  if (!names.length || !new RegExp(`\\b(?:${WAY})`, "i").test(text)) return [];
  const NAME = `(?:[Tt]he\\s+)?(?<name>${names.map(escRe).join("|")})(?![A-Za-z'’])`;
  const word = (s: string) => s.replace(/[A-Za-z]+/g, (w) => `[${w[0]!.toUpperCase()}${w[0]!.toLowerCase()}]${w.slice(1)}`);
  const D = `(?<way>${word("north")}(?:[- ]?(?:${word("east")}|${word("west")}))?|${word("south")}(?:[- ]?(?:${word("east")}|${word("west")}))?|${word("east")}|${word("west")})`;
  const EXIT = "(?:exit|gate|door|road|path|trail|way|bridge)";
  const out: Claim[] = [];
  const add = (re: string, drop: (all: string, way: string, next: boolean, k: number) => string) => {
    for (const m of text.matchAll(new RegExp(re, "gd"))) {
      const said = m.groups!.way!;
      const at = m.index;
      const end = at + m[0].length;
      if (out.some((c) => at < c.end && end > c.at)) continue;
      const k = m.indices!.groups!.way![0] - at;
      out.push({ place: m.groups!.name!, said, at, end, swap: (w) => `${m[0].slice(0, k)}${cased(said, w)}${m[0].slice(k + said.length)}`, drop: (next) => drop(m[0], said, next, k) });
    }
  };
  const lose = (all: string, way: string, _next: boolean, k: number) => {
    const rest = all.slice(k + way.length).replace(/^(?:ern|wards?)?\s+/, "");
    return `${all.slice(0, k)}${k === 0 ? cased(way, rest) : rest}`;
  };
  add(`(?<=^|[.!?;,]\\s+|["“(]|\\b[Dd]oor\\s+)${D}: ${NAME}`, (all, way) => all.slice(way.length + 2));
  add(`(?<=^|[.!?;,]\\s+|["“(])${NAME}: ${D}(?=\\s*(?:[.,;!?)]|$))`, (all, way) => all.slice(0, all.length - way.length - 2));
  add(`${NAME}, (?:just )?(?:to the )?${D}(?: of here)?(?=\\s*(?:[.,;:!?]|$))`, (all) => all.slice(0, all.lastIndexOf(",")));
  add(`${NAME} (?:is|are|lies|lie) (?:just )?(?:to the )?${D}(?: of here)?(?=\\s*(?:[.,;:!?]|$)|\\s+(?:through|past|beyond|across|over|along|and|but)\\b)`,
    (all, _way, next) => all.replace(/ (is|are|lies|lie) .*$/, (_m, v: string) => ` ${v} ${next ? "nearby" : "further on"}`));
  add(`${NAME} (?:is|are|lies|lie) (?:through|past|beyond) the ${D}(?:ern)? ${EXIT}\\b`, lose);
  add(`\\b${D}(?:ern|wards?)? (?:${EXIT} )?(?:(?:leads|goes) )?to ${NAME}`, lose);
  return out;
}

export function playedSeeds(spec: GameSpec): number[] {
  return Array.from({ length: runCount(spec) }, (_, r) => runWorldSeed(spec, r));
}

export function hasDirections(spec: GameSpec): boolean {
  if (spec.open) return false;
  const places = placeNames(spec);
  return linesWithPlace(spec).some((l) => directionClaims(l.text, places).length > 0);
}

const placeNames = (spec: GameSpec) => spec.regions.flatMap((r) => [r.name, ...r.landmarks.map((l) => l.name)]);

function linesWithPlace(spec: GameSpec): { path: string; text: string; refs: string[] }[] {
  const out: { path: string; text: string; refs: string[] }[] = [];
  for (const s of readableText(spec)) {
    let m = /^objects\[(\d+)\]\.text$/.exec(s.path);
    if (m) {
      const o = spec.objects[Number(m[1])]!;
      if (o.type === "sign") out.push({ path: s.path, text: s.text, refs: [o.id] });
      continue;
    }
    m = /^dialogues\[(\d+)\]\.nodes\[\d+\]\.text$/.exec(s.path);
    if (!m) continue;
    const d = spec.dialogues[Number(m[1])]!;
    const refs = spec.npcs.filter((n) => n.dialogue === d.id).map((n) => n.id);
    if (refs.length) out.push({ path: s.path, text: s.text, refs });
  }
  return out;
}

function spotsOf(world: BuiltWorld, ref: string): Spot[] {
  return Object.values(world.areas).flatMap((area) => area.spawns.filter((s) => s.ref === ref && (s.kind === "npc" || s.kind === "object")).map((s) => ({ area, at: { x: s.x, y: s.y } })));
}

function leadsTo(world: BuiltWorld, from: string, first: string, goal: (a: Area) => boolean): number {
  const seen = new Set([from, first]);
  let ring = [first];
  for (let steps = 1; ring.length; steps++) {
    if (ring.some((a) => world.areas[a] && goal(world.areas[a]!))) return steps;
    ring = ring.flatMap((a) => world.areas[a]?.exits.map((e) => e.toArea) ?? []).filter((a) => !seen.has(a) && !!seen.add(a));
  }
  return 0;
}

interface Reading { ways: string[]; best: string; next: boolean }

function wayTo(spec: GameSpec, world: BuiltWorld, here: Spot, place: string): Reading | null {
  const same = (n: string) => bareName(n) === place;
  const regions = new Set(spec.regions.filter((r) => same(r.name)).map((r) => r.id));
  const marks = spec.regions.flatMap((r) => r.landmarks.filter((l) => same(l.name)).map((l) => l.id));
  if (regions.has(here.area.regionId)) return null;
  const near = marks.map((id) => here.area.anchors[id]).filter((p): p is Vec2 => !!p);
  if (near.length) {
    const dirs = near.map((p) => ({ dx: p.x - here.at.x, dy: p.y - here.at.y }));
    if (dirs.some((d) => Math.hypot(d.dx, d.dy) < LANDMARK_NEAR)) return null;
    return { ways: dirs.flatMap(({ dx, dy }) => [dx > 0 ? "east" : "", dx < 0 ? "west" : "", dy > 0 ? "south" : "", dy < 0 ? "north" : ""]).filter(Boolean), best: snappedCompass(dirs[0]!.dx, dirs[0]!.dy), next: true };
  }
  const goal = (a: Area) => regions.has(a.regionId) || marks.some((id) => !!a.anchors[id]);
  const exits = here.area.exits.map((e) => ({
    way: snappedCompass((e.rect.x + e.rect.w / 2) / (here.area.w / 2) - 1, (e.rect.y + e.rect.h / 2) / (here.area.h / 2) - 1),
    steps: leadsTo(world, here.area.id, e.toArea, goal),
  })).filter((e) => e.steps > 0);
  const portals = here.area.spawns.filter((s) => s.objectType === "portal" && s.props?.toArea).map((s) => ({ way: snappedCompass(s.x - here.at.x, s.y - here.at.y), steps: leadsTo(world, here.area.id, s.props!.toArea!, goal) })).filter((e) => e.steps > 0);
  if (!exits.length) return null;
  const direct = exits.filter((e) => e.steps === 1);
  return { ways: [...exits, ...portals].map((e) => e.way), best: direct[0]?.way ?? "", next: direct.length > 0 };
}

const fits = (said: string, way: string) => said === way || said.startsWith(way) || said.endsWith(way) || way.startsWith(said) || way.endsWith(said);

export function directionHits(spec: GameSpec, worlds: readonly BuiltWorld[]): DirectionHit[] {
  if (spec.open || !worlds.length) return [];
  const places = placeNames(spec);
  const out: DirectionHit[] = [];
  for (const line of linesWithPlace(spec)) {
    for (const c of directionClaims(line.text, places)) {
      const spots = worlds.map((w) => line.refs.flatMap((r) => spotsOf(w, r)).map((s) => ({ w, s })));
      if (spots.some((l) => !l.length) || spots.flat().some(({ s }) => s.area.view !== "top")) continue;
      const reads = spots.flat().map(({ w, s }) => wayTo(spec, w, s, c.place));
      if (reads.some((r) => !r)) continue;
      const said = wayOf(c.said);
      const all = reads as Reading[];
      if (all.every((r) => r.ways.some((w) => fits(said, w)))) continue;
      const best = new Set(all.map((r) => r.best));
      const next = all.every((r) => r.next);
      const now = best.size === 1 ? [...best][0]! : "";
      const put = now ? c.swap(now) : c.drop(next);
      out.push({ path: line.path, text: line.text, place: c.place, said, now, next, fixed: `${line.text.slice(0, c.at)}${put}${line.text.slice(c.end)}` });
    }
  }
  return out;
}

export function directionMessage(h: DirectionHit): { message: string; hint: string } {
  const why = h.now ? `the way there is ${h.now}` : h.next ? "the way there is not the same in every run" : "no way on that side leads there";
  return { message: `"${h.text.slice(0, 120)}" says ${h.place} is ${h.said}, but ${why}.`, hint: `Say "${h.fixed.slice(0, 160)}"` };
}
