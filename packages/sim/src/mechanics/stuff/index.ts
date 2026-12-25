import { STUFF, Stuff, type StuffView } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { hurtPlayer } from "../../combat/damage";
import { hazardDamage } from "../../stats";
import { mechData, type Mechanic } from "../systems";
import { footing, hurtBodies, slip, trip } from "./bodies";
import { contacts } from "./contact";
import { Role, StuffField, type FieldSave } from "./field";
import { watchSites, resetAll } from "./reset";
import { chargeStep, fireStep, flowStep, linkStep, smokeStep, timedStep } from "./steps";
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
  const f = new StuffField(g.area, g.grid.tiles);
  const saved = fromSave ? (held as FieldSave | undefined) : data(g).areas[g.area.id];
  if (saved && Array.isArray(saved.cells)) f.decode(saved);
  delete data(g).areas[g.area.id];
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
  hurtPlayer(g, hazardDamage(g.spec, g.d.state.player.maxHp, g.balance), { source: 0, element: "none", kb: 0, dirX: 0, dirY: 0, kind: "hazard" });
  if (!p.alive) return true;
  p.x = g.d.pl.safeX;
  p.y = g.d.pl.safeY;
  p.vx = p.vy = 0;
  g.emit({ t: "respawn", x: p.x, y: p.y });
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

export function smokeHides(g: Game, x0: number, y0: number, x1: number, y1: number): boolean {
  const f = fieldOf(g);
  if (!f || !f.smoky.list.length) return false;
  const inside = f.smoke[Math.max(0, Math.min(f.n - 1, Math.floor(y1) * f.w + Math.floor(x1)))]!;
  if (inside >= STUFF.smokeHide) return true;
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  let sum = 0;
  for (let k = 0; k <= n; k++) {
    const x = Math.floor(x0 + ((x1 - x0) * k) / n);
    const y = Math.floor(y0 + ((y1 - y0) * k) / n);
    if (x < 0 || y < 0 || x >= f.w || y >= f.h) continue;
    sum += f.smoke[y * f.w + x]!;
    if (sum >= STUFF.smokeRay) return true;
  }
  return false;
}

export const stuffMechanic: Mechanic = {
  id: "stuff",
  order: 40,
  on: (spec) => !spec.open,
  load,
  prePlayer,
  postPlayer,
  world,
  hides: (g: Game, _e: Entity, x0: number, y0: number, x1: number, y1: number) => smokeHides(g, x0, y0, x1, y1),
};
