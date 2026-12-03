/**
 * Bystanders who answer and react (docs/FLESHOUT.md, L1).
 *
 * The vehicle system walks pedestrians; this module takes one over (through the ped
 * brain seam in vehicles/peds.ts) while it is doing something of its own, kept in
 * `e.ai.lf`:
 *
 * - "talk": stops, faces the player and says a line for LIFE.saySeconds.
 * - "rob": held up; hands money over after LIFE.robSeconds (a theft), runs if the
 *   player steps more than LIFE.robLeave away.
 * - "cower": a gun drawn close by; stays down for LIFE.cowerSeconds, then runs.
 * - "fight": hits back with a telegraphed punch (FAIR.minTell) for LIFE.fightSeconds.
 * - "call": tells the law what they saw (WANTED.reportDelay seconds on the phone), then runs.
 * - "hold": stands for a street event (a victim, a trader, someone waiting for help).
 * - "follow": walks with the player (a stranded walker), or rides along.
 *
 * Who does what follows `Ped.nerve` (flee, fight or call); a bystander with none written
 * fights back with probability LIFE.fightBack, else flees. A drawn gun makes even fighters
 * cower. Callers report what they saw whether or not the player is still in sight; other
 * witnesses report the way the crime system always had them.
 */
import { AMBIENT, ECONOMY, ENEMY_DAMAGE, Flag, LIFE, WANTED, districtAt, t5, type SimEvent } from "@gen/spec";
import { setAnim, setFlag, Team, type Entity } from "../../entity";
import type { Game } from "../../game";
import { clearTells, endTell, startTell, steer, tellReady } from "../../ai/helpers";
import { hurtPlayer } from "../../combat/damage";
import { moveBody } from "../../world/collide";
import { FEEL } from "../../feel";
import { core, pin, unpin } from "../core";
import { crime } from "../crime/data";
import { attitudeOf, repOf } from "../crime/factions";
import { currency, giveMoney } from "../crime/economy";
import { hasWanted, reportCrime, reportKnownCrime, sees, stars } from "../crime/wanted";
import { followOrRide } from "../missions/escort";
import { hurtPed, panicPed } from "../vehicles/peds";
import { isDriving } from "../vehicles/player";
import { face, say } from "./say";
import { NIGHT_TALK, SAY, SMALL_TALK, pedCalled } from "./texts";
import { around } from "./scan";

export type PedState = "" | "talk" | "rob" | "cower" | "fight" | "call" | "hold" | "follow";
export type Nerve = "flee" | "fight" | "call";

const who = (g: Game, e: Entity) => pedCalled(g, e.ref);

/** The bystander's nerve: written on the look, else drawn once (LIFE.fightBack fight back). */
export function nerveOf(g: Game, e: Entity): Nerve {
  if (e.ai.nv) return e.ai.nv as Nerve;
  const def = g.spec.peds?.find((p) => p.id === e.ref);
  const n: Nerve = def?.nerve ?? (g.rand() < LIFE.fightBack ? "fight" : "flee");
  e.ai.nv = n;
  return n;
}

export const pedState = (e: Entity): PedState => (e.ai.lf ?? "") as PedState;

function setState(e: Entity, st: PedState, t: number): void {
  e.ai.lf = st;
  e.ai.lfT = t;
  e.vx = e.vy = 0;
  // A caller on the phone keeps calling when the player runs off: kept live until done.
  if (st === "call" && !e.ai.owPin) pin(e, PIN);
}

const PIN = "lifeped";

/** Back to ordinary walking (the vehicle system's own states). */
export function release(g: Game, e: Entity, run: boolean): void {
  if (e.ai.lf === "fight") setFlag(e, Flag.Hostile, false);
  if (e.ai.riding) {
    e.ai.riding = 0;
    setFlag(e, Flag.Hidden, false);
  }
  clearTells(e);
  if (e.ai.owPin === PIN) unpin(e);
  e.ai.lf = "";
  e.ai.lfT = 0;
  if (run) panicPed(g, e, g.player.x, g.player.y);
}

/** Does the player hold a gun (a ranged weapon as the primary)? */
export function holdsGun(g: Game): boolean {
  const id = g.d.state.player.weapons.primary;
  const k = g.spec.weapons.find((w) => w.id === id)?.kind ?? "";
  return k.startsWith("ranged") || k === "auto_shot";
}

/** The faction holding the district at a point, if any. */
function turfAt(g: Game, x: number, y: number): string {
  if (!g.area.open) return "";
  const r = g.spec.regions.find((x2) => x2.id === districtAt(g.area, x, y));
  return r?.district?.turf ?? "";
}

/* ----------------------------------------------------------------- acts */

/** "talk": stop, face the player and answer. */
export function talkTo(g: Game, e: Entity): void {
  const st = pedState(e);
  if (st === "fight" || st === "call" || st === "rob" || st === "cower") return;
  const p = g.player;
  face(e, p.x, p.y);
  // The law is after the player: callers point them out, everyone else backs off.
  if (hasWanted(g) && stars(g) >= 2) {
    say(g, e, who(g, e), SAY.recognise(g));
    if (nerveOf(g, e) === "call") startCall(g, e, "");
    else release(g, e, true);
    return;
  }
  const turf = turfAt(g, e.x, e.y);
  const fac = turf ? g.spec.factions?.find((f) => f.id === turf) : undefined;
  if (fac) {
    const att = attitudeOf(repOf(g, fac.id));
    if (att === "hostile") {
      say(g, e, who(g, e), SAY.hostileTurf(fac.name));
      release(g, e, true);
      return;
    }
    if (att === "friendly" && g.rand() < 1 / 3) {
      say(g, e, who(g, e), SAY.friendlyTurf(fac.name));
      if (st !== "hold" && st !== "follow") setState(e, "talk", LIFE.saySeconds);
      return;
    }
  }
  const def = g.spec.peds?.find((x) => x.id === e.ref);
  const night = core(g).phase === "night";
  const pool = def?.lines?.length ? def.lines : night ? NIGHT_TALK : SMALL_TALK;
  // Never the same line twice in a row from the same person.
  let i = Math.floor(g.rand() * pool.length) % pool.length;
  if (pool.length > 1 && i === e.ai.lfLine) i = (i + 1) % pool.length;
  e.ai.lfLine = i;
  say(g, e, who(g, e), pool[i]!);
  if (st !== "hold" && st !== "follow") setState(e, "talk", LIFE.saySeconds);
}

/** Money a bystander carries. */
export const robAmount = (): number => Math.max(1, Math.round(ECONOMY.reward[1]! * LIFE.robMoney));

/** Can this bystander be held up right now? */
export function canRob(g: Game, e: Entity): boolean {
  if (!g.spec.open?.life?.rob || !currency(g) || e.ai.robbed) return false;
  const st = pedState(e);
  return st === "" || st === "talk";
}

/** "rob": hold them up. Fighters without a gun in their face hit back; some just run. */
export function rob(g: Game, e: Entity): void {
  if (!canRob(g, e)) return;
  const p = g.player;
  face(e, p.x, p.y);
  const gun = holdsGun(g);
  const nerve = nerveOf(g, e);
  if (nerve === "fight" && !gun) {
    e.ai.robbed = true;
    startFight(g, e);
    return;
  }
  if (nerve === "flee" && !gun && g.rand() < 0.3) {
    e.ai.robbed = true;
    say(g, e, who(g, e), SAY.run);
    release(g, e, true);
    return;
  }
  setState(e, "rob", LIFE.robSeconds);
  setAnim(e, "stun");
  say(g, e, who(g, e), SAY.handOver);
  reportCrime(g, "theft", e.x, e.y);
  // The victim reports only if a caller: the hold-up is the law's business through witnesses.
  if (nerve !== "call") dropWitness(g, e.id);
}

function dropWitness(g: Game, id: number): void {
  const w = crime(g).witnesses;
  for (let i = w.length - 1; i >= 0; i--) if (w[i]!.id === id) w.splice(i, 1);
}

function startFight(g: Game, e: Entity): void {
  setState(e, "fight", LIFE.fightSeconds);
  e.ai.lfCd = 0.3;
  setFlag(e, Flag.Hostile, true);
  say(g, e, who(g, e), SAY.fight);
}

/** A caller: on the phone for WANTED.reportDelay seconds, then the law knows (crime "" only points the player out). */
function startCall(g: Game, e: Entity, crimeKind: string): void {
  if (pedState(e) === "call") return;
  setState(e, "call", WANTED.reportDelay);
  e.ai.lfCrime = crimeKind;
  setAnim(e, "cast");
  say(g, e, who(g, e), SAY.call(g));
  dropWitness(g, e.id);
}

/* ----------------------------------------------------------------- brain */

/** The ped brain (registered with the vehicle system): true when this module moved the bystander. */
export function pedBrain(g: Game, e: Entity): boolean {
  if (!e.ai.lf) return false;
  const p = g.player;
  const dt = g.dt;
  e.ai.lfT -= dt;
  const d = Math.hypot(p.x - e.x, p.y - e.y);
  switch (e.ai.lf as PedState) {
    case "talk":
      e.vx = e.vy = 0;
      face(e, p.x, p.y);
      setAnim(e, "idle");
      if (e.ai.lfT <= 0) release(g, e, false);
      return true;
    case "hold":
      e.vx = e.vy = 0;
      if (d < 8) face(e, p.x, p.y);
      setAnim(e, "idle");
      return true;
    case "rob":
      e.vx = e.vy = 0;
      face(e, p.x, p.y);
      setAnim(e, "stun");
      if (d > LIFE.robLeave || !p.alive) {
        e.ai.robbed = true;
        release(g, e, true);
      } else if (e.ai.lfT <= 0) {
        e.ai.robbed = true;
        giveMoney(g, robAmount());
        if (nerveOf(g, e) === "call") startCall(g, e, "theft");
        else release(g, e, true);
      }
      return true;
    case "cower":
      e.vx = e.vy = 0;
      setAnim(e, "stun");
      if (e.ai.lfT <= 0) release(g, e, true);
      return true;
    case "call":
      e.vx = e.vy = 0;
      setAnim(e, "cast");
      if (e.ai.lfT <= 0) {
        finishCall(g, e);
        release(g, e, true);
      }
      return true;
    case "fight":
      fightTick(g, e, d);
      return true;
    case "follow": {
      const speed = d > LIFE.catchUp ? AMBIENT.pedRun : Math.max(AMBIENT.pedSpeed, (g.moveSpeed || 5) * 0.9);
      if (!followOrRide(g, e, e.ai, LIFE.follow, Infinity, speed)) setAnim(e, Math.abs(e.vx) + Math.abs(e.vy) > 0.1 ? "move" : "idle");
      return true;
    }
    default:
      e.ai.lf = "";
      return false;
  }
}

function finishCall(g: Game, e: Entity): void {
  if (!hasWanted(g)) return;
  const kind = (e.ai.lfCrime as string) || "";
  if (kind) reportKnownCrime(g, kind as Parameters<typeof reportKnownCrime>[1], e.x, e.y);
  else if (stars(g) > 0) {
    // Pointing a wanted player out: the search starts over where they are.
    const c = crime(g);
    c.lastX = g.player.x;
    c.lastY = g.player.y;
    c.escapeT = 0;
  }
}

function fightTick(g: Game, e: Entity, d: number): void {
  const p = g.player;
  if (e.ai.lfT <= 0 || d > 12 || !p.alive || e.hp < e.maxHp * 0.35 || isDriving(g)) {
    release(g, e, true);
    return;
  }
  e.ai.lfCd = (e.ai.lfCd ?? 0) - g.dt;
  const tell = e.telegraphs[0];
  if (tell) {
    e.vx = e.vy = 0;
    if (tellReady(tell)) {
      endTell(e, tell);
      if (Math.hypot(p.x - e.x, p.y - e.y) <= LIFE.punchReach + 0.3) {
        const m = d || 1;
        hurtPlayer(g, t5(ENEMY_DAMAGE, LIFE.punchPower), { source: e.id, element: "none", kb: 4, dirX: (p.x - e.x) / m, dirY: (p.y - e.y) / m, kind: "melee" });
      }
      g.emit({ t: "attack", id: e.id, weapon: "", kind: "melee_swing", x: e.x, y: e.y, dir: e.dir, combo: 0 });
      setAnim(e, "attack");
      e.ai.lfCd = LIFE.punchEvery;
    }
    return;
  }
  face(e, p.x, p.y);
  if (d <= LIFE.punchReach && e.ai.lfCd <= 0) {
    startTell(e, g, "punch", "circle", e.x + Math.cos(e.dir) * 0.7, e.y + Math.sin(e.dir) * 0.7, 0.8, 0, e.dir, 0);
    return;
  }
  if (d > LIFE.punchReach * 0.8) {
    steer(e, g, p.x, p.y, AMBIENT.pedRun * 0.8);
    moveBody(g.grid, null, e, e.vx * g.dt, e.vy * g.dt);
    setAnim(e, "move");
  } else {
    e.vx = e.vy = 0;
    setAnim(e, "idle");
  }
}

/* ------------------------------------------------------------ reactions */

/** The player's melee swing lands on bystanders inside it, like on anything else (an assault). */
export function swingAtPeds(g: Game): void {
  const sw = g.d.pl.swing;
  const p = g.player;
  if (!sw || sw.t > sw.dur * FEEL.swingActive || !p.alive) return;
  const R = sw.reach + 2;
  for (const t of around(g, p.x, p.y, R)) {
    if (t.kind !== "ped" || !t.alive || t.gone || sw.hits.includes(t.id)) continue;
    const dx = t.x - p.x;
    const dy = t.y - p.y;
    if (!inSwing(sw, dx, dy, Math.max(t.w, t.h) * 0.5)) continue;
    sw.hits.push(t.id);
    const m = Math.hypot(dx, dy) || 1;
    hurtPed(g, t, sw.dmg, p.id, dx / m, dy / m);
  }
}

function inSwing(sw: { shape: string; reach: number; w: number; dir: number }, dx: number, dy: number, tr: number): boolean {
  const d = Math.hypot(dx, dy);
  if (sw.shape === "line") {
    const c = Math.cos(sw.dir);
    const s = Math.sin(sw.dir);
    const along = dx * c + dy * s;
    const perp = Math.abs(-dx * s + dy * c);
    return along >= -tr && along <= sw.reach + tr && perp <= sw.w + tr;
  }
  if (sw.shape === "cone") {
    if (d > sw.reach + tr) return false;
    if (d < tr + 0.3) return true;
    let a = Math.atan2(dy, dx) - sw.dir;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return Math.abs(a) <= sw.w + Math.atan2(tr, d);
  }
  return d <= sw.reach + tr;
}

const fromPlayer = (g: Game, source: number): boolean => {
  if (source === g.player.id) return true;
  const s = g.get(source);
  return !!s && (s.team === Team.Player || (s.kind === "vehicle" && s.ai.drv === "player"));
};

/** What bystanders do about this step's events: a hit, a shot, a wreck. */
export function reactTo(g: Game, ev: SimEvent): void {
  switch (ev.t) {
    case "hit": {
      if (!fromPlayer(g, ev.source)) return;
      const t = g.get(ev.target);
      if (t?.kind === "ped" && t.alive) onHurt(g, t);
      callersAround(g, ev.x, ev.y, ev.killed ? "murder" : "assault", ev.target);
      return;
    }
    case "shoot":
      // `id` is the projectile; its owner says who fired.
      if ((g.get(ev.id)?.proj?.owner ?? ev.id) === g.player.id) gunDrawn(g, ev.x, ev.y, ev.dir);
      return;
    case "vehicle":
      if (ev.state === "wreck") for (const e of near(g, ev.x, ev.y, AMBIENT.fleeRadius)) if (pedState(e) !== "fight") release(g, e, true);
      return;
  }
}

function near(g: Game, x: number, y: number, r: number): Entity[] {
  const out: Entity[] = [];
  for (const e of around(g, x, y, r)) {
    if (e.kind === "ped" && e.alive && !e.gone && (e.x - x) ** 2 + (e.y - y) ** 2 <= r * r) out.push(e);
  }
  return out;
}

/** A bystander the player hurt: fighters hit back (not at a car), everyone else runs. */
function onHurt(g: Game, e: Entity): void {
  const st = pedState(e);
  if (st === "fight" || st === "hold" || st === "follow") {
    if (st !== "fight") release(g, e, true);
    return;
  }
  if (nerveOf(g, e) === "fight" && !isDriving(g) && !holdsGun(g) && e.hp > e.maxHp * 0.35) startFight(g, e);
  else release(g, e, true);
}

/** Callers who saw the player hurt someone tell the law. */
function callersAround(g: Game, x: number, y: number, kind: string, victim: number): void {
  if (!hasWanted(g)) return;
  for (const e of near(g, x, y, WANTED.witnessRadius)) {
    if (e.id === victim || nerveOf(g, e) !== "call") continue;
    const st = pedState(e);
    if (st === "call" || st === "fight" || st === "follow") continue;
    if (!sees(g, e, x, y, WANTED.witnessRadius)) continue;
    startCall(g, e, kind);
  }
}

/** A shot fired: bystanders close in front of the gun cower, callers call, the rest run (the vehicle system already scares them). */
function gunDrawn(g: Game, x: number, y: number, dir: number): void {
  const cx = Math.cos(dir);
  const cy = Math.sin(dir);
  for (const e of near(g, x, y, LIFE.cowerRange)) {
    const st = pedState(e);
    if (st === "fight" || st === "call" || st === "cower" || st === "follow") continue;
    const dx = e.x - x;
    const dy = e.y - y;
    const m = Math.hypot(dx, dy) || 1;
    if (nerveOf(g, e) === "call" && hasWanted(g)) startCall(g, e, "");
    else if ((dx * cx + dy * cy) / m > 0.3) {
      setState(e, "cower", LIFE.cowerSeconds);
      if (!e.say) say(g, e, who(g, e), SAY.cower);
    }
  }
}

/**
 * Every half second: callers who see a wanted player point them out (once each);
 * with two stars or more everyone near gives them a wide berth.
 */
export function watchWanted(g: Game): void {
  if (!hasWanted(g) || stars(g) <= 0 || (g.d.state.tick % 30) !== 0) return;
  const p = g.player;
  for (const e of near(g, p.x, p.y, 8)) {
    const st = pedState(e);
    if (st !== "" && st !== "talk") continue;
    if (!sees(g, e, p.x, p.y, 8)) continue;
    const nerve = nerveOf(g, e);
    if (nerve === "call" && !e.ai.lfSeen) {
      e.ai.lfSeen = true;
      startCall(g, e, "");
    } else if (stars(g) >= 2 && nerve !== "fight") release(g, e, true);
  }
}

/** Callers on the phone are not also ordinary witnesses (no double report). */
export function keepCallersOffWitnessList(g: Game): void {
  const w = crime(g).witnesses;
  if (!w.length) return;
  for (let i = w.length - 1; i >= 0; i--) {
    const e = g.get(w[i]!.id);
    if (e && e.ai.lf === "call") w.splice(i, 1);
  }
}
