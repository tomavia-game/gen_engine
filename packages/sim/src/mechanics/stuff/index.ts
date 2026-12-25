import { STUFF, Stuff, type StuffView } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { mechData, type Mechanic } from "../systems";
import { footing, hurtBodies, pushedOut, slip, trip } from "./bodies";
import { contacts } from "./contact";
import { Role, StuffField, type FieldSave } from "./field";
import { smokeHides } from "./sight";
import { paintHome, resetAll, watchSites } from "./reset";
import { chargeStep, fireStep, flowStep, linkStep, smokeStep, timedStep } from "./steps";
import { isSolved } from "../sites/state";
import { timeStopped } from "../power/time";
import { overlapsSolid } from "../../world/collide";

interface StuffData {
  areas: Record<string, FieldSave>;
  deaths: number;
}

const data = (g: Game): StuffData => mechData<StuffData>(g, "stuff", () => ({ areas: {}, deaths: 0 }));

export function fieldOf(g: Game): StuffField | null {
  const s = g.d.state.stuff as StuffField | undefined;
  return s instanceof StuffField && s.area === g.area ? s : null;
}

const has = (g: Game) => !!g.area.stuff || !!g.spec.signature && (g.spec.signature.power === "pour" || g.spec.signature.second?.power === "pour");

function load(g: Game, fromSave: boolean): void {
  const s = g.d.state;
  const held = s.stuff as unknown as StuffField | FieldSave | undefined;
  if (!fromSave && held instanceof StuffField && held.area !== g.area) data(g).areas[held.area.id] = held.encode();
  if (!has(g)) {
    if (s.stuff) delete s.stuff;
    return;
  }
  const live = held instanceof StuffField ? held : undefined;
  const saved = fromSave ? (live ? live.encode() : (held as FieldSave | undefined)) : data(g).areas[g.area.id];
  const f = new StuffField(g.area, g.grid.tiles, saved?.solved);
  paintHome(g, f);
  if (saved && Array.isArray(saved.cells)) f.decode(saved);
  if (live) {
    f.rev = live.rev + 1;
    f.shape = live.shape + 1;
  }
  delete data(g).areas[g.area.id];
  s.stuff = f as StuffView;
}

export function forgetStuff(g: Game): void {
  const s = g.d.state;
  const held = s.stuff as unknown as StuffField | undefined;
  if (!held) return;
  data(g).areas = {};
  const f = new StuffField(g.area, g.grid.tiles, (g.area.sites ?? []).filter((x) => x.power === "pour" && isSolved(g, x)).map((x) => x.id));
  f.rev = held.rev + 1;
  f.shape = held.shape + 1;
  s.stuff = f as StuffView;
}

const before = { vx: 0, vy: 0, safeX: 0, safeY: 0, events: 0 };

function prePlayer(g: Game): void {
  const f = fieldOf(g);
  if (!f) return;
  before.vx = g.player.vx;
  before.vy = g.player.vy;
  before.safeX = g.d.pl.safeX;
  before.safeY = g.d.pl.safeY;
  before.events = g.events.length;
}

function postPlayer(g: Game): void {
  const f = fieldOf(g);
  if (!f || !g.player.alive) return;
  slip(g, f, g.player, before);
  const at = footing(g, f, g.player);
  if (at.i < 0) return;
  const shaky = at.kind === Stuff.Ice || at.kind === Stuff.Timber || at.kind === Stuff.Prop || (f.role[at.i]! & Role.Over) !== 0 || f.fire[at.i]! > 0;
  if (shaky && !g.events.slice(before.events).some((e) => e.t === "respawn")) {
    g.d.pl.safeX = before.safeX;
    g.d.pl.safeY = before.safeY;
  }
}

function sink(g: Game, f: StuffField): boolean {
  const p = g.player;
  if (f.side || !p.alive || g.d.pl.dashT > 0 || !overlapsSolid(g.grid, p)) return false;
  const i = Math.floor(p.y) * f.w + Math.floor(p.x);
  if (f.kind[i] !== Stuff.Water && !f.pools.has(i) && f.tiles[i] !== 5) return false;
  pushedOut(g);
  return true;
}

function world(g: Game): void {
  const f = fieldOf(g);
  contacts(g, f);
  if (!f || timeStopped(g)) return;
  const d = data(g);
  let fell = false;
  for (let k = before.events; k < g.events.length; k++) if (g.events[k]!.t === "respawn") fell = true;
  if (d.deaths !== g.d.state.stats.deaths) {
    d.deaths = g.d.state.stats.deaths;
    resetAll(g, f);
  }
  f.acc += g.dt;
  if (fell || sink(g, f)) watchSites(g, f, true);
  if (f.acc < STUFF.step) return;
  f.acc -= STUFF.step;
  f.steps++;
  f.events = 0;
  linkStep(g, f);
  fireStep(g, f);
  chargeStep(g, f);
  flowStep(g, f);
  timedStep(g, f);
  smokeStep(f);
  hurtBodies(g, f);
  trip(g, f);
  watchSites(g, f, false);
}

const hidden = (g: Game, x0: number, y0: number, x1: number, y1: number): boolean => {
  const f = fieldOf(g);
  return !!f && smokeHides(f, x0, y0, x1, y1);
};

export const stuffMechanic: Mechanic = {
  id: "stuff",
  order: 40,
  on: (spec) => !spec.open,
  load,
  prePlayer,
  postPlayer,
  world,
  hides: (g: Game, _e: Entity, x0: number, y0: number, x1: number, y1: number) => hidden(g, x0, y0, x1, y1),
};
