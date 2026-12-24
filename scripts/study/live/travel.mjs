export const RIDE_OVER = 25;
export const FETCH_OWNED = 30;
export const FETCH_PARKED = 14;
export const RUN_OVER = 4;
export const DISMOUNT = 10;

const FLAG = { Driving: 1 << 13, Owned: 1 << 17, Wrecking: 1 << 18, Wrecked: 1 << 23 };

export function pickRide(near, { water = false, skip = [], routeLeft = Infinity } = {}) {
  const worth = (v) => v.d <= Math.max(6, routeLeft * 0.35);
  const ok = (v) => worth(v) && v.kind === "vehicle" && !(v.flags & (FLAG.Wrecking | FLAG.Wrecked)) && (water || v.vk !== "boat") && !skip.includes(v.id) && v.hp !== 0;
  const owned = near.filter((v) => ok(v) && v.flags & FLAG.Owned && v.d <= FETCH_OWNED).sort((a, b) => a.d - b.d)[0];
  if (owned) return owned;
  return near.filter((v) => ok(v) && !(v.flags & FLAG.Driving) && v.d <= FETCH_PARKED).sort((a, b) => a.d - b.d)[0] ?? null;
}

export function routeLength(p, pts) {
  if (!Array.isArray(pts)) return 0;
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

export function steerPlan(v, route, slice = 12) {
  while (route.length > 1 && Math.hypot(route[0].x - v.x, route[0].y - v.y) < 4) route.shift();
  const speed = Math.abs(v.speed ?? 0), top = Math.max(1, v.maxSpeed ?? 10);
  const look = along(v, route, 5 + speed * 0.35);
  const err = ang(Math.atan2(look.y - v.y, look.x - v.x) - v.dir);
  const further = along(v, route, 5 + speed * 0.35 + 8);
  const turn = Math.abs(ang(Math.atan2(further.y - look.y, further.x - look.x) - Math.atan2(look.y - v.y, look.x - v.x)));
  const left = routeLength(v, route);
  let throttle = "KeyW";
  if (Math.abs(err) > 1.6 && speed > 3) throttle = "KeyS";
  else if ((turn > (50 * Math.PI) / 180 || Math.abs(err) > 0.7) && speed > top * 0.55) throttle = "";
  else if (left < 6 + speed * 0.5 && speed > 4) throttle = "KeyS";
  const duty = Math.abs(err) < 0.06 ? 0 : Math.min(1, Math.abs(err) / 0.5);
  const steerTicks = Math.round(duty * slice);
  const key = err > 0 ? "KeyD" : "KeyA";
  const base = throttle ? [throttle] : [];
  const phases = [];
  if (steerTicks > 0) phases.push({ keys: [...base, key], ticks: steerTicks });
  if (slice - steerTicks > 0) phases.push({ keys: base, ticks: slice - steerTicks });
  return { phases, err, turn, look, left };
}

export const FOOT_RIDE = 8;
const VEHICLE_STEP = /\b(drive|steer|race|deliver it|park|lose the|escape|chase|ram|wreck|tail|get in|get on|ride)\b/i;
const FOOT_STEP = /\{interact\}|\b(walk up|walk over|walk to|feed|talk|tame|pick up|collect|search|open|use|buy|give|hand|press e|break|aim at|chop|dig|mine|gather|craft|build|place)\b/i;

export function needsFeet(guide, target) {
  const text = `${guide?.how ?? ""} ${guide?.text ?? ""}`;
  if (VEHICLE_STEP.test(text)) return false;
  return FOOT_STEP.test(text) || target?.entity !== undefined;
}

export function dismountNow({ dist, feet, stalled = false }) {
  return feet && (dist < FOOT_RIDE || (stalled && dist < RIDE_OVER));
}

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

export const TURN_RATE = 2.2;
export const TURN_FIRST = 0.6;

export function viewAngle(me, p) {
  const bx = p.x - me.x, by = p.y - me.y;
  const fx = Math.sin(me.yaw), fy = -Math.cos(me.yaw);
  return Math.atan2(fx * by - fy * bx, fx * bx + fy * by);
}

export function footSteer(me, p) {
  const ang = viewAngle(me, p);
  const turn = Math.abs(ang) > 0.15 ? ang * 0.85 : 0;
  return { ang, turn, turnKey: ang > 0 ? "KeyX" : "KeyZ", forward: Math.abs(ang) <= TURN_FIRST };
}

export const turnMs = (rad) => Math.max(40, Math.min(900, (Math.abs(rad) / TURN_RATE) * 1000));

export function footSteerOld(me, p) {
  const ang = viewAngle(me, p);
  const keys = Math.abs(ang) > 1.6 ? [] : ["KeyW"];
  if (Math.abs(ang) > 0.25) keys.push(ang > 0 ? "KeyX" : "KeyZ");
  return { keys, ang, turnOnly: false };
}
