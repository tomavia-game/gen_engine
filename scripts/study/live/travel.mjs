// How the live player travels in an open world, as pure functions (used by act.mjs in the page loop and by
// drive-check.ts against the real sim in Node).
//
// The rule a person follows: when the marker is more than RIDE_OVER tiles away by route and a vehicle or a
// mount is at hand (one the player owns first, then a parked one, as the Node bot's drive.ts boards), get on
// and ride; on foot, run for anything over a few tiles. Driving follows the road route with a look-ahead
// point, eases the steering near the route line (the steer key is held for only part of each slice, in
// proportion to the error, instead of full lock) and slows before sharp turns.

/** Ride when the marker is further than this by route (tiles). */
export const RIDE_OVER = 25;
/** Walk this far to a vehicle the player owns, or to any parked one (tiles). */
export const FETCH_OWNED = 30;
export const FETCH_PARKED = 14;
/** Run on foot when the marker is further than this (tiles). */
export const RUN_OVER = 4;
/** Get off within this distance of a target that needs feet (tiles; targets are often off the road). */
export const DISMOUNT = 10;

const FLAG = { Driving: 1 << 13, Owned: 1 << 17, Wrecking: 1 << 18, Wrecked: 1 << 23 };

/**
 * The vehicle or mount to take, or null: owned within FETCH_OWNED first, then a parked one (nobody driving)
 * within FETCH_PARKED, nearest first. `near` are vehicles with { id, d, flags, vk }; boats only when `water`.
 */
export function pickRide(near, { water = false, skip = [], routeLeft = Infinity } = {}) {
  // Worth the walk only when it is short against the trip (a person does not walk 20 tiles off a 45-tile
  // trip to fetch a car).
  const worth = (v) => v.d <= Math.max(6, routeLeft * 0.35);
  const ok = (v) => worth(v) && v.kind === "vehicle" && !(v.flags & (FLAG.Wrecking | FLAG.Wrecked)) && (water || v.vk !== "boat") && !skip.includes(v.id) && v.hp !== 0;
  const owned = near.filter((v) => ok(v) && v.flags & FLAG.Owned && v.d <= FETCH_OWNED).sort((a, b) => a.d - b.d)[0];
  if (owned) return owned;
  return near.filter((v) => ok(v) && !(v.flags & FLAG.Driving) && v.d <= FETCH_PARKED).sort((a, b) => a.d - b.d)[0] ?? null;
}

/** Length of a polyline from p through pts. */
export function routeLength(p, pts) {
  let len = 0, a = p;
  for (const q of pts) {
    len += Math.hypot(q.x - a.x, q.y - a.y);
    a = q;
  }
  return len;
}

const ang = (a) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

/** The point `dist` tiles along the polyline from p (the last point when it is shorter). */
export function along(p, pts, dist) {
  let a = p, left = dist;
  for (const q of pts) {
    const l = Math.hypot(q.x - a.x, q.y - a.y);
    if (l >= left && l > 0) return { x: a.x + ((q.x - a.x) * left) / l, y: a.y + ((q.y - a.y) * left) / l };
    left -= l;
    a = q;
  }
  return a;
}

/**
 * One slice of driving along `route` (points, consumed as they are passed): the keys to hold and for how
 * many ticks, as phases. `v` is { x, y, dir, speed, maxSpeed }.
 */
export function steerPlan(v, route, slice = 12) {
  while (route.length > 1 && Math.hypot(route[0].x - v.x, route[0].y - v.y) < 4) route.shift();
  const speed = Math.abs(v.speed ?? 0), top = Math.max(1, v.maxSpeed ?? 10);
  const look = along(v, route, 5 + speed * 0.35);
  const err = ang(Math.atan2(look.y - v.y, look.x - v.x) - v.dir);
  // How sharp the route turns ahead: the heading to the look point against the heading after it.
  const further = along(v, route, 5 + speed * 0.35 + 8);
  const turn = Math.abs(ang(Math.atan2(further.y - look.y, further.x - look.x) - Math.atan2(look.y - v.y, look.x - v.x)));
  const left = routeLength(v, route);
  let throttle = "KeyW";
  if (Math.abs(err) > 1.6 && speed > 3) throttle = "KeyS"; // far off the line at speed: brake
  else if ((turn > (50 * Math.PI) / 180 || Math.abs(err) > 0.7) && speed > top * 0.55) throttle = ""; // ease off before a sharp turn
  else if (left < 6 + speed * 0.5 && speed > 4) throttle = "KeyS"; // arriving: slow down
  // Proportional steering: hold the key for a share of the slice, none inside a small dead band.
  const duty = Math.abs(err) < 0.06 ? 0 : Math.min(1, Math.abs(err) / 0.5);
  const steerTicks = Math.round(duty * slice);
  const key = err > 0 ? "KeyD" : "KeyA";
  const base = throttle ? [throttle] : [];
  const phases = [];
  if (steerTicks > 0) phases.push({ keys: [...base, key], ticks: steerTicks });
  if (slice - steerTicks > 0) phases.push({ keys: base, ticks: slice - steerTicks });
  return { phases, err, turn, look, left };
}

/** Ride on to a target further than this; nearer, get off and walk when the step needs feet (tiles). */
export const FOOT_RIDE = 8;
/** Steps about the vehicle itself: stay on. */
const VEHICLE_STEP = /\b(drive|steer|race|deliver it|park|lose the|escape|chase|ram|wreck|tail|get in|get on|ride)\b/i;
/** Steps done on foot: a person, a creature, a thing to use; the how line says walk, feed, talk or press interact. */
const FOOT_STEP = /\{interact\}|\b(walk up|walk over|walk to|feed|talk|tame|pick up|collect|search|open|use|buy|give|hand|press e)\b/i;

/** Does this guide step need the player on foot? `target` is the guide's target (an entity id means a person or creature). */
export function needsFeet(guide, target) {
  const text = `${guide?.how ?? ""} ${guide?.text ?? ""}`;
  if (VEHICLE_STEP.test(text)) return false;
  return FOOT_STEP.test(text) || target?.entity !== undefined;
}

/**
 * Get off now: the step needs feet and its target is within a short ride, or within RIDE_OVER while the ride
 * has stopped getting closer (the road ends short of a creature in a field). Speed does not matter: brake
 * first.
 */
export function dismountNow({ dist, feet, stalled = false }) {
  return feet && (dist < FOOT_RIDE || (stalled && dist < RIDE_OVER));
}

/** Tracks whether a ride is still getting closer to its target: stalled after 3 sim s without 1 tile gained. */
export class Approach {
  constructor() {
    this.key = "";
    this.best = Infinity;
    this.since = 0;
  }
  stalled(key, dist, tick) {
    if (key !== this.key || dist < this.best - 1) {
      if (key !== this.key) this.key = key;
      this.best = dist;
      this.since = tick;
      return false;
    }
    return tick - this.since > 180;
  }
}
