/**
 * The player and vehicles: getting in, driving, getting out.
 *
 * - Interact within VEHICLE.enterRange of a vehicle's edge gets in (VEHICLE.enterTime
 *   of animation with input locked). Vehicles the player does not own need the
 *   `hotwire` ability; a driver is thrown out (a theft, reported to listeners).
 * - While driving, the move stick is a world direction (the input layer has already
 *   made it camera-relative): drive.ts steers toward it. Dash is the handbrake (a
 *   gallop on mounts), Jump the horn (or the siren on vehicles that have one).
 * - Interact again gets out on the nearest free side (VEHICLE.exitTime lock); it
 *   always works, burning or not, and a rider far out on water is put on the nearest
 *   shore rather than refused only when the vehicle is burning.
 *
 * The player entity stays in the list while driving: it rides at the vehicle's
 * centre with Flag.Driving (renderers draw the vehicle instead) and a small body so
 * walkers shoved off the vehicle do not touch it.
 */
import { Button, Flag, SIM_STEP_PRESS, SIM_STEP_VEHICLE, TOP, VEHICLE } from "@gen/spec";
import type { Entity } from "../../entity";
import { setAnim, setFlag } from "../../entity";
import type { Game } from "../../game";
import { hurtPlayer } from "../../combat/damage";
import { goalEntity } from "../../objects";
import { rideWords } from "../../guide/ride";
import { vdata } from "./data";
import { steer, integrate } from "./drive";
import { damageTop, forwardSpeed, isVehicle, statsOf, wrecking } from "./entity";
import { exitSpot, unloadCrew } from "./crew";
import { adopt } from "./dyn";
import { notify, vehicleEvent } from "./events";
import { onImpact } from "./collide";
import { park } from "./ai";

/** Body size while riding: small enough that nothing shoved off the vehicle overlaps it. */
const RIDE = 0.2;

/** The vehicle the player is in, or null. */
export function playerVehicle(g: Game): Entity | null {
  const id = vdata(g).drive;
  if (!id) return null;
  const v = g.get(id);
  return isVehicle(v) ? v : null;
}

export const isDriving = (g: Game) => !!playerVehicle(g);

/** May the player take this vehicle? */
export function canTake(g: Game, v: Entity): boolean {
  return !!(v.flags & Flag.Owned) || g.has("hotwire");
}

/** Distance from the player to a vehicle's collider edge. */
function edgeDist(g: Game, v: Entity): number {
  const p = g.player;
  const dx = Math.max(0, Math.abs(p.x - v.x) - v.w / 2);
  const dy = Math.max(0, Math.abs(p.y - v.y) - v.h / 2);
  return Math.sqrt(dx * dx + dy * dy);
}

/** The vehicle the player could get into now (nearest within reach, not burning, slow enough). */
export function enterable(g: Game): Entity | null {
  const p = g.player;
  const R = VEHICLE.enterRange + 2;
  const near = g.spatial.query(p.x - R, p.y - R, p.x + R, p.y + R, g.q3);
  let best: Entity | null = null;
  let bd = Infinity;
  for (const v of near) {
    if (v.kind !== "vehicle" || !v.alive || v.gone || wrecking(v)) continue;
    if (Math.sqrt(v.vx * v.vx + v.vy * v.vy) > VEHICLE.enterMaxSpeed) continue;
    const d = edgeDist(g, v);
    if (d > VEHICLE.enterRange) continue;
    if (d < bd || (d === bd && best && v.id < best.id)) (bd = d), (best = v);
  }
  return best;
}

/** Is `v` what the guide's current step points at: its target entity, or a target spot on the vehicle itself? */
export function stepWantsVehicle(g: Game, v: Entity): boolean {
  const t = g.d.state.guide?.target;
  if (!t || t.area !== g.area.id) return false;
  if (t.entity !== undefined) return t.entity === v.id;
  const reach = Math.max(v.w, v.h) / 2 + 0.5;
  return (t.x - v.x) ** 2 + (t.y - v.y) ** 2 <= reach * reach;
}

/**
 * Is an NPC or object closer than the vehicle and offered for interaction already? Then Interact is theirs.
 * The prompt follows the same rule (system.ts): it moves to the vehicle when the vehicle would take the press.
 */
export function otherInteractCloser(g: Game, v: Entity): boolean {
  // From simulation version 3 (#162): the vehicle the current step sends the player to takes the press whenever it
  // is in reach, whoever stands nearer ("Get on the Bramble" opened the lines of the person beside it).
  if ((g.spec.meta.sim ?? 1) >= SIM_STEP_VEHICLE && stepWantsVehicle(g, v)) return false;
  const goal = (g.spec.meta.sim ?? 1) >= SIM_STEP_PRESS ? goalEntity(g) : -1;
  const p = g.player;
  const dv = edgeDist(g, v);
  for (const e of g.d.state.entities as Entity[]) {
    if (e === v || !(e.flags & Flag.Interactable) || e.kind === "vehicle") continue;
    if (e.id === goal) return true;
    const d = Math.sqrt((e.x - p.x) ** 2 + (e.y - p.y) ** 2) - Math.max(e.w, e.h) / 2;
    if (d <= dv) return true;
  }
  return false;
}

/**
 * Start getting in. Returns false (with a hint) when the player may not take it.
 * `instant` skips the animation (injections, missions putting the player in).
 */
export function enterVehicle(g: Game, v: Entity, instant = false): boolean {
  const d = vdata(g);
  if (d.drive || !v.alive || v.gone || wrecking(v)) return false;
  if (!canTake(g, v)) {
    const w = rideWords(g, v.ref);
    g.emit({ t: "toast", text: `You can only ${w.go} ${w.noun}s you own.` });
    return false;
  }
  const driven = v.ai.drv === "ai";
  if (!(v.flags & Flag.Owned)) {
    if (driven || (v.ai.crew as string[] | undefined)?.length) unloadCrew(g, v);
    // Taking it is the crime; getting back into a car the player already took (out to clear the way, back
    // after a stop) is not a second theft, or every stop would add a star.
    if (!v.ai.taken || driven) notify("theft", g, v, driven);
    v.ai.taken = true;
  } else if ((v.ai.crew as string[] | undefined)?.length) unloadCrew(g, v);
  v.ai.drv = "";
  park(v);
  setFlag(v, Flag.Driving, false);
  if (instant) {
    finishEnter(g, v);
    return true;
  }
  d.lock = VEHICLE.enterTime;
  d.lockKind = "enter";
  d.lockTarget = v.id;
  g.player.vx = g.player.vy = 0;
  return true;
}

function finishEnter(g: Game, v: Entity): void {
  const d = vdata(g);
  const p = g.player;
  d.drive = v.id;
  d.lock = 0;
  d.lockKind = "";
  d.lockTarget = 0;
  v.ai.drv = "player";
  setFlag(v, Flag.Driving, true);
  adopt(g, v);
  setFlag(p, Flag.Driving, true);
  p.x = v.x;
  p.y = v.y;
  p.vx = v.vx;
  p.vy = v.vy;
  p.w = p.h = RIDE;
  g.d.pl.swing = null;
  g.d.pl.dashT = 0;
  vehicleEvent(g, v, "enter");
  notify("driver", g, v, "enter");
  g.signal("vehicle_entered", v.ref, 0);
  const st = statsOf(g, v);
  const off = rideWords(g, v.ref).getOut.replace(/^get /, "");
  g.hint(
    "drive",
    st.impl.handbrake
      ? `Steer with {move}: push where you want to go. Hold {handbrake} to brake hard and drift. {interact} gets you ${off}.`
      : `Steer with {move}: push where you want to go. Hold {dash} to gallop. {interact} gets you ${off}.`,
  );
}

/**
 * Get out. `force` skips the animation and the shore rule (deaths, explosions, area
 * changes). Returns false only when a rider on open water is not burning and no
 * shore is near (they can steer to one).
 */
export function exitVehicle(g: Game, force = false): boolean {
  const d = vdata(g);
  const v = playerVehicle(g);
  const p = g.player;
  if (!v) {
    clearDriving(g);
    return true;
  }
  const spot = exitSpot(g, v, TOP.bodyW, TOP.bodyH, p.mask, force || wrecking(v) ? 24 : 4);
  if (!spot && !force && !wrecking(v)) {
    g.emit({ t: "toast", text: `Steer to the shore to ${rideWords(g, v.ref).getOut}.` });
    return false;
  }
  d.drive = 0;
  v.ai.drv = "";
  setFlag(v, Flag.Driving, false);
  setFlag(v, Flag.Siren, false);
  park(v);
  clearDriving(g);
  if (spot) {
    p.x = spot.x;
    p.y = spot.y;
  }
  p.vx = p.vy = 0;
  if (!force) {
    d.lock = VEHICLE.exitTime;
    d.lockKind = "exit";
  }
  vehicleEvent(g, v, "exit");
  notify("driver", g, v, "exit");
  return true;
}

/** Back on foot: the walker's body and flags. */
function clearDriving(g: Game): void {
  const p = g.player;
  const d = vdata(g);
  d.drive = 0;
  setFlag(p, Flag.Driving, false);
  p.w = TOP.bodyW;
  p.h = TOP.bodyH;
}

/** A hard crash on a bike: the rider is thrown off and hurt. */
export function throwRider(g: Game, v: Entity, speed: number): void {
  const p = g.player;
  exitVehicle(g, true);
  const m = Math.sqrt(v.vx * v.vx + v.vy * v.vy) || 1;
  hurtPlayer(g, Math.max(1, Math.round((p.maxHp * VEHICLE.throwDamagePct) / 100)), {
    source: v.id, element: "none", kb: Math.min(10, speed * 0.5), dirX: v.vx / m, dirY: v.vy / m, kind: "contact",
  });
  g.hint("thrown", "Hard crashes throw you off a bike. Ease off before corners.");
}

/**
 * The vehicle system's prePlayer: the enter and exit animations, Interact to get in
 * or out, and driving. Returns true when the on-foot controller must not run.
 */
export function playerVehicleTick(g: Game): boolean {
  const d = vdata(g);
  const p = g.player;
  if (!p.alive) return false;
  if (d.lock > 0) {
    d.lock -= g.dt;
    if (d.lockKind === "enter") {
      const v = g.get(d.lockTarget);
      if (!isVehicle(v) || !v.alive || wrecking(v)) {
        d.lock = 0;
        d.lockKind = "";
        return false;
      }
      // Step toward the door.
      const k = Math.min(1, g.dt / Math.max(g.dt, d.lock + g.dt));
      p.x += (v.x - p.x) * k;
      p.y += (v.y - p.y) * k;
      setAnim(p, "move");
      if (d.lock <= 0) finishEnter(g, v);
      return true;
    }
    if (d.lock <= 0) d.lockKind = "";
    setAnim(p, "idle");
    return true;
  }
  const v = playerVehicle(g);
  if (!v) {
    if (d.drive) clearDriving(g);
    if (g.pressed(Button.Interact)) {
      const t = enterable(g);
      if (t && !otherInteractCloser(g, t)) {
        g.d.pl.interactBuf = 0;
        if (enterVehicle(g, t)) return true;
      }
    }
    return false;
  }
  if (g.pressed(Button.Interact)) {
    g.d.pl.interactBuf = 0;
    if (exitVehicle(g)) return true;
  }
  drivePlayer(g, v);
  return true;
}

function drivePlayer(g: Game, v: Entity): void {
  const p = g.player;
  const inp = g.input;
  const locked = p.stunT > 0;
  const mx = locked ? 0 : inp.moveX;
  const my = locked ? 0 : inp.moveY;
  steer(g, v, { x: mx, y: my, mag: Math.min(1, Math.sqrt(mx * mx + my * my)), brake: g.held(Button.Dash), roll: true }, damageTop(v));
  const impact = integrate(g, v);
  if (impact > 0) onImpact(g, v, null, impact);
  if (g.pressed(Button.Jump)) {
    if (statsOf(g, v).siren) {
      const on = !(v.flags & Flag.Siren);
      setFlag(v, Flag.Siren, on);
      vehicleEvent(g, v, on ? "siren_on" : "siren_off");
    } else vehicleEvent(g, v, "horn");
  }
  if ((v.ai.skidT ?? 0) > 0) v.ai.skidT -= g.dt;
  const spd = Math.abs(forwardSpeed(v));
  if (Math.abs(v.ai.slip ?? 0) > 3 && spd > 5 && (v.ai.skidT ?? 0) <= 0) {
    vehicleEvent(g, v, "skid");
    v.ai.skidT = 0.6;
  }
  v.anim = spd > 0.3 ? "move" : "idle";
  if (!v.gone && vdata(g).drive === v.id) ride(g, v);
}

/** Keep the player at the vehicle's centre. */
export function ride(g: Game, v: Entity): void {
  const p = g.player;
  p.x = v.x;
  p.y = v.y;
  p.vx = v.vx;
  p.vy = v.vy;
  p.dir = v.dir;
  p.facing = v.facing;
  setAnim(p, "idle");
}
