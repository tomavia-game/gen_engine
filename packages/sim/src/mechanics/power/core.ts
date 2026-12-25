import { Button, POWER_BEAT, POWER_LIMIT_TUNING, SWITCH_REST, powerNumbers, twistIn, type PowerId, type PowerView, type SimEvent } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { mechData } from "../systems";
import { pay } from "./prices";
import { powerImpl } from "./registry";
import { nearSource, powerSources } from "./sources";
import type { PowerContext, PowerData, PowerImpl } from "./types";
import { siteAt } from "./where";

const fresh = (power: PowerId): PowerData => ({
  power, on: false, t: 0, fill: 1, charges: 99, again: 0, wait: 0, rest: 0, beat: 0, warned: false, held: false,
  jumped: false, struck: false, uses: 0, dark: 0, second: false, dry: false, bag: {},
});

export const powerData = (g: Game): PowerData => mechData(g, "power", () => fresh(g.spec.signature!.power));

export function powerContext(g: Game, auto = false): PowerContext {
  const signature = g.spec.signature!;
  const d = powerData(g);
  const twist = twistIn(signature, g.area.regionId);
  const second = d.power !== signature.power ? signature.second : undefined;
  return {
    g, d, signature, twist, auto,
    substance: second ? second.substance : signature.substance,
    strength: signature.strength,
    numbers: powerNumbers(signature, d.power, twist === "faster"),
  };
}

const atRest = (c: PowerContext, impl: PowerImpl): boolean => c.twist === "reversed" && impl.mode === "switch";

function say(c: PowerContext, state: Extract<SimEvent, { t: "power" }>["state"]): void {
  const p = c.g.player;
  c.g.emit({ t: "power", power: c.d.power, state, x: p.x, y: c.g.side ? p.y - p.h / 2 : p.y });
}

export function powerReady(c: PowerContext): boolean {
  const { d, signature } = c;
  if (c.twist === "borrowed" && !nearSource(c.g)) return false;
  if (signature.limit === "cooldown" && d.wait > 0) return false;
  if (signature.limit === "charges" && d.charges <= 0) return false;
  if (signature.limit === "meter" && (d.dry || d.fill <= 0)) return false;
  return true;
}

function spend(c: PowerContext): void {
  const { g, d, signature } = c;
  d.uses++;
  if (signature.limit === "cooldown") d.wait = c.numbers.wait;
  if (signature.limit === "charges") {
    d.charges--;
    d.again = 0;
  }
  pay(c);
  g.signal("power_used", d.power, d.uses);
}

function turn(c: PowerContext, impl: PowerImpl, on: boolean, quiet = false): boolean {
  const { d } = c;
  if (d.on === on) return true;
  const using = on !== atRest(c, impl);
  const ok = (!using || c.auto || powerReady(c)) && (impl.can?.(c) ?? true) && (on ? impl.on(c) : impl.off?.(c)) !== false;
  if (!ok) {
    if (!quiet) say(c, "empty");
    return false;
  }
  d.on = on;
  d.t = 0;
  d.rest = SWITCH_REST;
  if (using) spend(c);
  say(c, on ? "on" : "off");
  return true;
}

function fire(c: PowerContext, impl: PowerImpl): void {
  if (impl.mode === "switch") return void turn(c, impl, !c.d.on, c.auto);
  if (!powerReady(c) || !(impl.can?.(c) ?? true) || impl.on(c) === false) return say(c, "empty");
  c.d.t = 0;
  c.d.rest = SWITCH_REST;
  spend(c);
  say(c, "use");
}

export function settlePower(g: Game): void {
  const c = powerContext(g, true);
  const impl = powerImpl(c.d.power);
  if (!impl) return;
  c.d.on = atRest(c, impl);
  c.d.t = 0;
  c.d.held = false;
  c.d.beat = 0;
  c.d.warned = false;
  refill(c);
  impl.settle?.(c);
}

function refill(c: PowerContext): void {
  c.d.fill = 1;
  c.d.dry = false;
  c.d.wait = 0;
  c.d.charges = c.numbers.charges;
  c.d.again = 0;
}

function choose(g: Game): void {
  const s = g.spec.signature!;
  const d = powerData(g);
  const site = siteAt(g, 1);
  if (s.second && !d.second && (g.area.regionId === s.second.region || site?.role === "finale")) d.second = true;
  const elsewhere = d.second && g.area.regionId === s.second?.region ? s.second.power : s.power;
  const want = site && powerImpl(site.power) ? site.power : elsewhere;
  if (want === d.power || !powerImpl(want)) return;
  settlePower(g);
  d.power = want;
  d.bag = {};
  powerImpl(want)!.load?.(powerContext(g), false);
  settlePower(g);
}

function recover(c: PowerContext, impl: PowerImpl): void {
  const { d, numbers, signature } = c;
  const dt = c.g.dt;
  const away = d.on !== atRest(c, impl);
  d.t += dt;
  d.rest -= dt;
  if (d.wait > 0) {
    d.wait -= dt;
    if (d.wait <= 0 && signature.limit === "cooldown") say(c, "ready");
  }
  if (signature.limit === "meter") {
    if (away) d.fill = Math.max(0, d.fill - dt / numbers.meter);
    else d.fill = Math.min(1, d.fill + dt / numbers.refill);
    if (d.fill <= 0) d.dry = true;
    if (d.dry && d.fill >= POWER_LIMIT_TUNING.meter.restart) {
      d.dry = false;
      say(c, "ready");
    }
  }
  if (signature.limit === "charges" && d.charges <= 0) {
    d.again += dt;
    if (d.again >= POWER_LIMIT_TUNING.charges.again) {
      d.again = 0;
      d.charges = 1;
      say(c, "ready");
    }
  }
  if (!away) return;
  const spent = signature.limit === "meter" && d.dry;
  const over = impl.lasts && (signature.limit === "cooldown" || signature.limit === "charges") && d.t >= numbers.seconds;
  if (spent || over) turn({ ...c, auto: true }, impl, atRest(c, impl), true);
}

function readButton(c: PowerContext, impl: PowerImpl): void {
  const { g, d } = c;
  const P = g.d.pl;
  const asked = (P.powerBuf ?? 0) > 0;
  if (asked) P.powerBuf = P.powerBuf! - g.dt;
  if (!g.player.alive || g.player.stunT > 0) return;
  if (c.signature.use === "tap") {
    if (asked && d.rest <= 0) {
      P.powerBuf = 0;
      fire(c, impl);
    }
    return;
  }
  if (c.signature.use !== "hold") return;
  const held = g.held(Button.Power);
  if (impl.mode === "pulse") {
    if (held && !d.held) fire(c, impl);
    d.held = held;
    return;
  }
  const rest = atRest(c, impl);
  const want = held ? !rest : rest;
  if (d.on !== want && d.rest <= 0 && !(held && d.dry)) turn(c, impl, want, d.held === held);
  d.held = held;
}

function readBeat(c: PowerContext, impl: PowerImpl): void {
  const { d } = c;
  if (c.signature.use !== "beat") return;
  d.beat += c.g.dt;
  if (!d.warned && d.beat >= c.numbers.beat - POWER_BEAT.warn) {
    d.warned = true;
    say(c, "beat");
  }
  if (d.beat < c.numbers.beat) return;
  d.beat = 0;
  d.warned = false;
  fire({ ...c, auto: true }, impl);
}

export function powerBeforePlayer(g: Game): void {
  choose(g);
  const c = powerContext(g);
  const impl = powerImpl(c.d.power);
  if (!impl) return;
  if (c.d.charges > c.numbers.charges) c.d.charges = c.numbers.charges;
  recover(c, impl);
  readBeat(c, impl);
  readButton(c, impl);
  if (c.d.struck) {
    c.d.struck = false;
    if (c.signature.use === "strike" && c.d.rest <= 0) fire({ ...c, auto: true }, impl);
  }
  impl.tick?.(c);
  g.powerAway = c.d.on !== atRest(c, impl) && (c.d.power === "gravity_flip" || !!siteAt(g));
}

export function powerAfterPlayer(g: Game): void {
  const c = powerContext(g);
  const impl = powerImpl(c.d.power);
  if (!impl) return;
  impl.afterPlayer?.(c);
  const p = g.player;
  if (g.d.pl.jumping) c.d.jumped = true;
  else if (p.grounded && c.d.jumped) {
    c.d.jumped = false;
    if (c.signature.use === "land" && p.alive) fire({ ...c, auto: true }, impl);
  }
  if (c.d.bag.settle) {
    delete c.d.bag.settle;
    settlePower(g);
  }
}

export function powerEvent(g: Game, ev: SimEvent): void {
  const d = powerData(g);
  if (ev.t === "respawn") d.bag.settle = true;
  else if (ev.t === "checkpoint") {
    refill(powerContext(g));
    d.dark = 0;
  } else if (ev.t === "hit" && ev.source === g.player?.id) d.struck = true;
}

export function powerLoad(g: Game, fromSave: boolean): void {
  if (!g.player) return;
  const c = powerContext(g);
  const impl = powerImpl(c.d.power);
  impl?.load?.(c, fromSave);
  if (!fromSave) settlePower(g);
}

export function powerFrozen(g: Game, e: Entity): boolean {
  const d = powerData(g);
  return powerImpl(d.power)?.frozen?.(g, d, e) ?? false;
}

export function powerView(g: Game): PowerView {
  const c = powerContext(g);
  const { d, signature: s, numbers } = c;
  const v: PowerView = {
    name: s.name, power: d.power, use: s.use, limit: s.limit, on: d.on, state: d.on ? 2 : 1, ready: powerReady(c),
    fill: s.limit === "meter" ? d.fill : s.limit === "cooldown" ? 1 - Math.max(0, d.wait) / numbers.wait : s.limit === "charges" ? d.charges / numbers.charges : 1,
  };
  if (c.substance) v.substance = c.substance;
  if (s.limit === "charges") v.charges = { n: d.charges, of: numbers.charges };
  if (s.use === "beat") {
    v.beatIn = Math.max(0, numbers.beat - d.beat);
    v.beatEvery = numbers.beat;
  }
  if (d.second && s.second) {
    const other = d.power === s.power ? s.second : { power: s.power, substance: s.substance };
    v.second = { power: other.power, ...(other.substance ? { substance: other.substance } : {}) };
  }
  if (d.dark > 0) v.dark = d.dark;
  if (c.twist) v.twist = c.twist;
  if (c.twist === "borrowed") v.sources = powerSources(g);
  const site = siteAt(g);
  if (site) v.site = site.id;
  powerImpl(d.power)?.view?.(c, v);
  return v;
}

export const powerUses = (g: Game): number => (g.spec.signature ? powerData(g).uses : 0);
export const powerOn = (g: Game): boolean => !!g.spec.signature && powerData(g).on;
