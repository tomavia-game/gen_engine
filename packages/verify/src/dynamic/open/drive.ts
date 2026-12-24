import { Button, ECONOMY, Flag, NO_INPUT, t5, Tile, VEHICLE, WANTED, type EntityView, type InputFrame } from "@gen/spec";
import type { OpenBot } from "./bot";
import { fitRoute } from "./fit";
import { along, project, RoadMap, type Route } from "./roads";

const SHARP = (50 * Math.PI) / 180;
const SIDESTEP = 1.0;
const FETCH = 14;
const FAST_WALK = 0.5;
const topSpeed = (v: { kind: string; speed: number }) => t5(VEHICLE.topSpeed, v.speed) * ((VEHICLE.kind as Record<string, { speed: number }>)[v.kind]?.speed ?? 1);
const HIDE = 45;
const SNAG = 12;
const MISSED = 6;
export const DISMOUNT = 14;

export interface DriveOpts {
  stay?: boolean;
  mustDrive?: boolean;
  full?: boolean;
  noBike?: boolean;
  fetch?: number;
  fast?: boolean;
  not?: number;
  clear?: boolean;
}

export class Driver {
  route: Route | null = null;
  private routeGoal = { x: NaN, y: NaN };
  private routeT = -999;
  private lastPos = { x: 0, y: 0, t: 0, sp: 0 };
  private reverseUntil = -1;
  private reverses = 0;
  private sideUntil = -1;
  private sideFlip = false;
  private sideSign = 0;
  private wedged = { id: -1, t: -1e9 };
  private wedges = new Map<number, { n: number; t: number }>();
  private snag = { id: -1, x: 0, y: 0 };
  private presses = { n: 0, t: -1e9 };
  private fit: { id: number; x: number; y: number; none: boolean } | null = null;
  private backT = 0;
  private turnUntil = -1;
  private noDriveUntil = -1;
  private exitT = -999;
  private boardT = -999;
  private escapeGoal: { x: number; y: number; t: number } | null = null;
  private escapeSince = -1;
  private garageGoal: { x: number; y: number } | null = null;
  private garages: { x: number; y: number }[] | null = null;
  private hideGoal = "";
  private hideFailed = new Map<string, number>();
  private roadCache: { area: string; map: RoadMap } | null = null;

  constructor(readonly bot: OpenBot) {}

  onRetry(): void {
    this.route = null;
    this.kturn = null;
    this.reverses = 0;
    this.snag.id = -1;
    this.fit = null;
    this.noDriveUntil = -1;
    this.escapeGoal = null;
  }

  private roads(): RoadMap | null {
    const a = this.bot.area();
    if (!a.open) return null;
    if (this.roadCache?.area !== a.id) this.roadCache = { area: a.id, map: this.bot.nav().roads ?? new RoadMap(a) };
    return this.roadCache.map;
  }

  get detourLeft(): number | null {
    const v = this.vehicleView();
    return v && this.route && this.fit?.id === v.id && !this.fit.none ? Math.max(0, this.route.length - project(this.route.points, v.x, v.y).at) : null;
  }

  tooWide(x: number, y: number): string | null {
    const f = this.fit;
    if (!f?.none || Math.hypot(f.x - x, f.y - y) > 3) return null;
    return `no way to ${x.toFixed(1)},${y.toFixed(1)} is wide enough for the ${this.bot.state.entities.find((e) => e.id === f.id)?.ref ?? "vehicle"}`;
  }

  private vehicleView(): EntityView | undefined {
    const v = this.bot.state.open?.vehicle;
    return v ? this.bot.state.entities.find((e) => e.id === v.entity) : undefined;
  }

  insteadOf(id: number): EntityView | null {
    const w = this.wedges.get(id);
    if (!w || w.n < 2 || this.bot.tick - w.t > 120 * 60) return null;
    return this.candidate({ not: id, mustDrive: true, fetch: FETCH * 3 });
  }

  candidate(o: DriveOpts = {}): EntityView | null {
    const st = this.bot.state;
    const p = this.bot.me();
    const hot = st.player.abilities.includes("hotwire") && !this.lawShy();
    let best: EntityView | null = null;
    let bs = Infinity;
    for (const e of st.entities) {
      if (e.kind !== "vehicle" || e.hp <= 0 || (e.flags & Flag.Wrecking) || e.id === o.not || (this.bot.handled && e.id === st.open?.stealth?.target)) continue;
      const def = this.bot.spec.vehicles?.find((v) => v.id === e.ref);
      if (!def || def.kind === "boat") continue;
      const owned = !!(e.flags & Flag.Owned);
      if (!owned && !hot) continue;
      if (e.flags & Flag.Pursuing) continue;
      if (e.id === this.wedged.id && st.tick - this.wedged.t < (o.mustDrive ? 4 : 30) * 60) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d > (o.fetch ?? FETCH)) continue;
      if (o.clear && this.onDoorway(e)) continue;
      const moving = Math.hypot(e.vx, e.vy) > 1;
      const score = d - (o.fast ? topSpeed(def) * FAST_WALK : 0) + (owned ? -6 : 0) + (e.flags & Flag.Driving || moving ? 8 : 0) + (o.noBike && def.kind === "bike" ? 12 : 0) + (o.noBike && (def.kind === "heavy" || def.kind === "cart") ? 30 : 0);
      if (score < bs || (score === bs && best && e.id < best.id)) {
        bs = score;
        best = e;
      }
    }
    return best;
  }

  private lawShy(): boolean {
    const bot = this.bot;
    const qv = bot.quest ? bot.state.quests.find((q) => q.id === bot.quest && q.state === "active") : undefined;
    const stages = qv ? bot.spec.quests.find((x) => x.id === bot.quest)?.stages : undefined;
    if (!qv || !stages) return false;
    if (["tail", "chase", "drive", "race", "steal", "escape"].includes(stages[qv.stage]?.objective.type ?? "")) return false;
    return stages.slice(qv.stage).some((s) => (s.fail ?? []).some((f) => f.kind === "spotted"));
  }

  private onDoorway(e: EntityView): boolean {
    const r = Math.max(e.w, e.h) / 2 + 1;
    return this.bot.area().exits.some((x) => e.x > x.rect.x - r && e.x < x.rect.x + x.rect.w + r && e.y > x.rect.y - r && e.y < x.rect.y + x.rect.h + r);
  }

  wantsToDrive(x: number, y: number, r: number): boolean {
    const bot = this.bot;
    if (!bot.area().open || bot.opts.driveOver === Infinity) return false;
    if (bot.tick < this.noDriveUntil) return false;
    const p = bot.me();
    const straight = Math.hypot(p.x - x, p.y - y);
    if (bot.driving()) return straight > Math.max(DISMOUNT, r + 2);
    if (straight < bot.opts.driveOver * 0.6) return false;
    const roads = this.roads();
    const dist = roads ? roads.distance(p.x, p.y, x, y, "car") : straight;
    if (dist < bot.opts.driveOver) return false;
    this.fetchFor = Math.min(30, Math.max(FETCH, dist / 5));
    return !!this.candidate({ fetch: this.fetchFor });
  }
  private fetchFor = FETCH;

  driveTo(x: number, y: number, r: number, o: DriveOpts = {}): null | "walk" {
    const bot = this.bot;
    if (!bot.driving()) {
      const c = this.candidate({ fetch: this.fetchFor, ...o });
      if (!c) return "walk";
      return this.board(c, !o.mustDrive && !o.stay);
    }
    const res = this.steer(x, y, o, o.mustDrive ? Math.max(1.5, r) : Math.max(DISMOUNT, r + 2));
    if (res === "walk") return "walk";
    if (res === "out") return null;
    bot.step(res);
    return null;
  }

  followInput(x: number, y: number, o: DriveOpts = {}): InputFrame | null {
    const res = this.steer(x, y, o);
    if (res === "out") return null;
    return typeof res === "string" ? { ...NO_INPUT } : res;
  }

  ramInput(x: number, y: number, mag = 1): InputFrame {
    const v = this.vehicleView();
    if (!v) return { ...NO_INPUT };
    if (this.headway(v, true) === "out") return { ...NO_INPUT };
    if (this.bot.tick < this.reverseUntil) return { ...NO_INPUT, moveX: -Math.cos(v.dir) * 0.8, moveY: -Math.sin(v.dir) * 0.8 };
    const [dx, dy] = uTurn(v.dir, x - v.x, y - v.y);
    const n = Math.hypot(dx, dy) || 1;
    return { ...NO_INPUT, moveX: (dx / n) * mag, moveY: (dy / n) * mag };
  }

  coast(): void {
    const v = this.vehicleView();
    if (v) this.lastPos = { x: v.x, y: v.y, t: this.bot.tick, sp: Math.hypot(v.vx, v.vy) };
  }

  brakeInput(): InputFrame {
    const v = this.vehicleView();
    const mount = this.bot.spec.vehicles?.find((d) => d.id === v?.ref)?.kind === "mount";
    return v && !mount && Math.hypot(v.vx, v.vy) > 1 ? { ...NO_INPUT, buttons: Button.Dash } : { ...NO_INPUT };
  }

  private headway(v: EntityView, stay: boolean): "out" | null {
    const bot = this.bot;
    const t = bot.tick;
    if (t - this.lastPos.t < 60) return null;
    const moved = Math.hypot(v.x - this.lastPos.x, v.y - this.lastPos.y);
    const sp = Math.hypot(v.vx, v.vy);
    const gaining = sp > this.lastPos.sp + 0.6 && sp > 1;
    this.lastPos = { x: v.x, y: v.y, t, sp };
    if (t < this.sideUntil) return null;
    const stuck = !gaining && (moved < 0.5 || (moved < 1.5 && sp < 1));
    if (stuck && t >= this.reverseUntil) {
      if (bot.opts.debug) bot.say(`no headway at ${v.x.toFixed(1)},${v.y.toFixed(1)} dir ${v.dir.toFixed(2)} speed ${Math.hypot(v.vx, v.vy).toFixed(1)} route ${JSON.stringify(this.route?.points.slice(0, 4).map((q) => [Math.round(q.x), Math.round(q.y)]))} reverses ${this.reverses}`);
      this.reverses++;
      if (!this.nearSnag(v)) this.snag = { id: v.id, x: v.x, y: v.y };
      if (this.reverses > 3 && !stay && !this.goRound(v)) {
        bot.say("vehicle stuck: getting out to walk");
        this.wedged = { id: v.id, t };
        this.wedges.set(v.id, { n: Math.max(this.fit?.none ? 2 : 1, (this.wedges.get(v.id)?.n ?? 0) + 1), t });
        this.noDriveUntil = t + 20 * 60;
        this.reverses = 0;
        this.getOut();
        return "out";
      }
      if (this.reverses > 3) this.reverses = 0;
      this.reverseUntil = t + 60;
      if (this.reverses >= 2) {
        this.sideUntil = this.reverseUntil + 50 + 40 * (this.reverses - 2);
        this.sideFlip = this.reverses >= 3;
        this.sideSign = 0;
      }
      this.route = null;
    } else if (moved >= 4 && (stay || !this.nearSnag(v))) this.reverses = 0;
    return null;
  }

  private steer(x: number, y: number, o: DriveOpts, within = Infinity): InputFrame | "walk" | "out" {
    const bot = this.bot;
    const v = this.vehicleView();
    if (!v) return "walk";
    const t = bot.tick;
    const route = this.routeFor(v, x, y);
    if (!route) return "walk";
    const speed = Math.hypot(v.vx, v.vy);
    const at = project(route.points, v.x, v.y).at;
    const wayOn = along(route.points, at + 10);
    if (this.kturn) {
      const k = this.turnRound(v);
      if (k) {
        this.coast();
        return k;
      }
    }
    this.aim = { x, y, within };
    if (this.headway(v, !!o.stay) === "out") return "out";
    const hover = bot.spec.vehicles?.find((d) => d.id === v.ref)?.kind === "hover";
    let ahead = 6 + speed * 0.35;
    let look = along(route.points, at + ahead);
    while (ahead > 1.5 && !this.lineDry(v, look, hover)) {
      ahead *= 0.6;
      look = along(route.points, at + ahead);
    }
    let dx = look.x - v.x;
    let dy = look.y - v.y;
    let mag = 1;
    const back = angle(Math.atan2(wayOn.y - v.y, wayOn.x - v.x) - v.dir);
    if (t >= this.reverseUntil && t - this.kturnEnd > 120 && speed < 3 && route.length - at > 10 && Math.abs(back) > UTURN && this.canTurnRound(v)) {
      this.kturn = { id: v.id, h: Math.atan2(wayOn.y - v.y, wayOn.x - v.x), s: Math.sign(back) || 1, ph: 1, t0: t, until: t + 10 * 60 };
      const k = this.turnRound(v);
      if (k) {
        this.coast();
        return k;
      }
    }
    if (t < this.reverseUntil && Math.abs(angle(Math.atan2(dy, dx) - v.dir)) > UTURN) this.turnUntil = Math.max(this.turnUntil, this.reverseUntil + 60);
    if (t < this.reverseUntil && t >= this.turnUntil) {
      const hx = Math.cos(v.dir);
      const hy = Math.sin(v.dir);
      dx = -hx;
      dy = -hy;
      mag = 0.8;
    } else if (t < this.sideUntil && t >= this.turnUntil) {
      const hx = Math.cos(v.dir);
      const hy = Math.sin(v.dir);
      if (!this.sideSign) this.sideSign = (hx * dy - hy * dx >= 0 ? 1 : -1) * (this.sideFlip ? -1 : 1);
      const a = v.dir + this.sideSign * SIDESTEP;
      dx = Math.cos(a);
      dy = Math.sin(a);
      mag = 0.7;
    } else {
      const far = along(route.points, at + 14 + speed * 0.5);
      const a1 = Math.atan2(look.y - v.y, look.x - v.x);
      const a2 = Math.atan2(far.y - look.y, far.x - look.x);
      const turn = Math.abs(angle(a2 - a1));
      if (turn > SHARP && speed > 7) mag = 0.35;
      const left = Math.hypot(x - v.x, y - v.y);
      if (!o.full && left < 10 + speed * 0.5) mag = Math.min(mag, 0.45);
      const fwd = v.vx * Math.cos(v.dir) + v.vy * Math.sin(v.dir);
      this.backT = fwd < -0.5 ? this.backT + 1 : Math.max(0, this.backT - 2);
      if (this.backT > 120 || t < this.turnUntil) {
        if (this.backT > 120) (this.turnUntil = t + 120), (this.backT = 0);
        [dx, dy] = uTurn(v.dir, dx, dy);
      } else [dx, dy] = this.roundParked(v, dx, dy);
    }
    const n = Math.hypot(dx, dy) || 1;
    return { ...NO_INPUT, moveX: (dx / n) * mag, moveY: (dy / n) * mag };
  }

  private kturn: { id: number; h: number; s: number; ph: 1 | -1; t0: number; until: number } | null = null;
  private kturnEnd = -1e9;

  private canTurnRound(v: EntityView): boolean {
    const kind = this.bot.spec.vehicles?.find((d) => d.id === v.ref)?.kind;
    return kind === "car" || kind === "fast_car" || kind === "heavy" || kind === "cart";
  }

  private turnRound(v: EntityView): InputFrame | null {
    const k = this.kturn!;
    const t = this.bot.tick;
    const diff = angle(k.h - v.dir);
    if (Math.abs(diff) < 0.45 || t > k.until || k.id !== v.id) {
      this.kturn = null;
      this.kturnEnd = t;
      this.lastPos = { x: v.x, y: v.y, t, sp: 0 };
      return null;
    }
    const sp = Math.hypot(v.vx, v.vy);
    const fwd = v.vx * Math.cos(v.dir) + v.vy * Math.sin(v.dir);
    const inPhase = t - k.t0;
    const stalled = inPhase > 30 && sp < 0.2;
    if (k.ph === 1 && (inPhase > 132 || stalled || (inPhase > 12 && this.wallNear(v, 1)))) (k.ph = -1), (k.t0 = t);
    else if (k.ph === -1 && (inPhase > 96 || stalled || (inPhase > 12 && this.wallNear(v, -1)))) (k.ph = 1), (k.t0 = t);
    const a = k.ph === 1 ? v.dir + k.s * 1.4 : v.dir - k.s * (Math.PI - 0.7);
    const mag = k.ph === 1 ? (fwd < -0.3 ? 0.2 : 0.55) : fwd > 0.3 ? 0.2 : 0.55;
    return { ...NO_INPUT, moveX: Math.cos(a) * mag, moveY: Math.sin(a) * mag };
  }

  private wallNear(v: EntityView, dir: 1 | -1): boolean {
    const a = this.bot.area();
    const half = Math.max(v.w, v.h) / 2;
    const hx = Math.cos(v.dir) * dir;
    const hy = Math.sin(v.dir) * dir;
    for (const d of [half + 0.3, half + 0.8]) {
      for (const s of [-half * 0.8, 0, half * 0.8]) {
        const x = Math.floor(v.x + hx * d - hy * s);
        const y = Math.floor(v.y + hy * d + hx * s);
        const tile = x < 0 || y < 0 || x >= a.w || y >= a.h ? Tile.Solid : a.tiles[y * a.w + x]!;
        if (tile === Tile.Solid || tile === Tile.Pit || tile === Tile.Low || tile === Tile.Water) return true;
      }
    }
    return false;
  }

  private lineDry(v: EntityView, p: { x: number; y: number }, hover: boolean): boolean {
    const a = this.bot.area();
    const half = Math.max(v.w, v.h) / 2;
    const d = Math.hypot(p.x - v.x, p.y - v.y);
    const n = Math.ceil(d / 0.4);
    for (let i = 1; i <= n; i++) {
      const cx = v.x + ((p.x - v.x) * i) / n;
      const cy = v.y + ((p.y - v.y) * i) / n;
      for (const [ox, oy] of [[-half, -half], [half, -half], [-half, half], [half, half]] as const) {
        const x = Math.floor(cx + ox);
        const y = Math.floor(cy + oy);
        const t = x < 0 || y < 0 || x >= a.w || y >= a.h ? Tile.Solid : a.tiles[y * a.w + x]!;
        if (t === Tile.Solid || t === Tile.Pit || t === Tile.Low || (t === Tile.Water && !hover)) return false;
      }
    }
    return true;
  }

  private roundParked(v: EntityView, dx: number, dy: number): [number, number] {
    const n = Math.hypot(dx, dy) || 1;
    const ux = dx / n;
    const uy = dy / n;
    let best: { along: number; side: number; half: number } | null = null;
    for (const e of this.bot.state.entities) {
      if (e.kind !== "vehicle" || e.id === v.id || Math.hypot(e.vx, e.vy) > 0.5) continue;
      const rx = e.x - v.x;
      const ry = e.y - v.y;
      const along = rx * ux + ry * uy;
      if (along <= 0 || along > 7) continue;
      const side = -rx * uy + ry * ux;
      const half = (Math.max(e.w, e.h) + Math.max(v.w, v.h)) / 2 + 0.3;
      if (Math.abs(side) >= half) continue;
      if (!best || along < best.along) best = { along, side, half };
    }
    if (!best) return [dx, dy];
    const s = best.side >= 0 ? -1 : 1;
    const need = (best.half - Math.abs(best.side)) / Math.max(1.5, best.along);
    return [ux + -uy * s * Math.min(2, need * 2), uy + ux * s * Math.min(2, need * 2)];
  }

  private nearSnag(v: EntityView): boolean {
    return this.snag.id === v.id && Math.hypot(v.x - this.snag.x, v.y - this.snag.y) <= SNAG;
  }

  private aim = { x: 0, y: 0, within: Infinity };

  private goRound(v: EntityView): boolean {
    const { x, y, within } = this.aim;
    const f = this.fit;
    if (within === Infinity || (f && f.id === v.id && Math.hypot(f.x - x, f.y - y) <= 3)) return false;
    this.planFit(v, x, y, within);
    this.bot.say(this.tooWide(x, y) ?? `the way is too narrow for the ${v.ref} at ${v.x.toFixed(1)},${v.y.toFixed(1)}: going round, ${Math.round(this.route!.length)} tiles`);
    return !this.fit!.none;
  }

  private planFit(v: EntityView, x: number, y: number, within: number): void {
    const bot = this.bot;
    const kind = bot.spec.vehicles?.find((d) => d.id === v.ref)?.kind ?? "car";
    const parked = bot.state.entities.filter((e) => e.kind === "vehicle" && e.id !== v.id && Math.hypot(e.vx, e.vy) < 0.5);
    const route = fitRoute(bot.area(), bot.sim, { x: v.x, y: v.y, size: Math.max(v.w, v.h), kind }, { x, y }, within, parked);
    this.fit = { id: v.id, x, y, none: !route };
    if (!route) return;
    this.route = route;
    this.routeGoal = { x, y };
    this.routeT = bot.tick;
  }

  private routeFor(v: EntityView, x: number, y: number): Route | null {
    const t = this.bot.tick;
    const f = this.fit;
    if (f && !f.none && f.id === v.id && Math.hypot(f.x - x, f.y - y) <= 3) {
      if (!this.route || project(this.route.points, v.x, v.y).off > 5) this.planFit(v, x, y, this.aim.within);
      if (this.route) return this.route;
    } else if (f && Math.hypot(f.x - x, f.y - y) > 3) this.fit = null;
    const stale = !this.route || Math.hypot(this.routeGoal.x - x, this.routeGoal.y - y) > 3 || t - this.routeT > 300 || project(this.route.points, v.x, v.y).off > 8;
    if (stale) {
      const roads = this.roads();
      const kind = this.bot.spec.vehicles?.find((d) => d.id === v.ref)?.kind;
      this.route = roads ? roads.route(v.x, v.y, x, y, kind === "hover" ? "hover" : "car") : { points: [{ x: v.x, y: v.y }, { x, y }], length: Math.hypot(x - v.x, y - v.y) };
      this.routeGoal = { x, y };
      this.routeT = t;
    }
    return this.route;
  }

  private board(c: EntityView, mayWalk = false): null | "walk" {
    const bot = this.bot;
    const p = bot.me();
    const d = Math.max(0, Math.hypot(c.x - p.x, c.y - p.y) - Math.max(c.w, c.h) / 2);
    if (d < 1.4) {
      const other = bot.state.entities.find((e) => e.id !== c.id && e.kind !== "vehicle" && (e.flags & Flag.Interactable) && Math.hypot(e.x - p.x, e.y - p.y) - Math.max(e.w, e.h) / 2 <= d + 0.3);
      if (other) {
        const ax = c.x - other.x;
        const ay = c.y - other.y;
        const al = Math.hypot(ax, ay) || 1;
        const r = Math.max(c.w, c.h) / 2 + 0.9;
        const res = bot.nav().drive(c.x + (ax / al) * r, c.y + (ay / al) * r, 0.4);
        bot.step(res.kind === "move" ? res.input : NO_INPUT);
        return null;
      }
      if (bot.tick - this.boardT > 40) {
        this.presses = { n: bot.tick - this.presses.t < 5 * 60 ? this.presses.n + 1 : 1, t: bot.tick };
        if (mayWalk && this.presses.n > MISSED) {
          bot.say(`cannot get into ${c.ref}: walking`);
          this.presses.n = 0;
          this.noDriveUntil = bot.tick + 20 * 60;
          return "walk";
        }
        this.boardT = bot.tick;
        bot.say(`board ${c.ref}`);
        bot.step({ ...NO_INPUT, buttons: Button.Interact });
      } else bot.step(NO_INPUT);
      return null;
    }
    const res = bot.nav().drive(c.x, c.y, 1.0 + Math.max(c.w, c.h) / 2);
    if (res.kind === "move") {
      bot.step(res.input);
      return null;
    }
    if (res.kind === "arrived") {
      bot.step({ ...NO_INPUT, buttons: Button.Interact });
      return null;
    }
    this.noDriveUntil = bot.tick + 10 * 60;
    return "walk";
  }

  getOut(): void {
    const bot = this.bot;
    const v = this.vehicleView();
    const slow = !v || Math.hypot(v.vx, v.vy) < 2;
    if (slow && bot.tick - this.exitT > 40) {
      this.exitT = bot.tick;
      bot.step({ ...NO_INPUT, buttons: Button.Interact });
      return;
    }
    if (v && !slow) bot.step({ ...NO_INPUT, buttons: Button.Dash });
    else bot.step(NO_INPUT);
  }

  escape(outrun = false): void {
    const bot = this.bot;
    const w = bot.state.open?.wanted;
    if (!w || w.level <= 0) {
      this.escapeSince = -1;
      bot.idle();
      return;
    }
    const p = bot.me();
    const t = bot.tick;
    if (this.escapeSince < 0) this.escapeSince = t;
    const gar = outrun ? null : this.garage();
    if (gar) {
      const d = Math.hypot(gar.x - p.x, gar.y - p.y);
      if (d < 60 || t - this.escapeSince > 25 * 60) {
        if (this.garageGoal !== gar) bot.say(`escape through the garage at ${gar.x.toFixed(0)},${gar.y.toFixed(0)}`);
        this.garageGoal = gar;
        if (bot.driving() || (d > 20 && this.candidate())) {
          if (this.driveTo(gar.x, gar.y, 1.5) === null) return;
        }
        if (d < 1.8) {
          bot.step({ ...NO_INPUT, buttons: (t & 31) === 0 ? Button.Interact : 0 });
          return;
        }
        const r = bot.nav().drive(gar.x, gar.y, 1.4);
        if (r.kind === "move") {
          bot.step(r.input);
          return;
        }
      }
    }
    if (!bot.area().open) {
      bot.idle();
      return;
    }
    const hide = outrun ? null : this.hideout();
    if (hide) {
      if (this.hideGoal !== hide.id) bot.say(`hide in ${hide.to} (door at ${hide.x.toFixed(0)},${hide.y.toFixed(0)})`);
      this.hideGoal = hide.id;
      if (bot.travel(hide.x, hide.y, 0, `hide in ${hide.to}`, false) !== null) this.hideFailed.set(hide.id, t);
      return;
    }
    const radius = w.search?.r ?? WANTED.searchRadius[Math.min(5, w.level)] ?? 40;
    const cx = w.search?.x ?? p.x;
    const cy = w.search?.y ?? p.y;
    const outside = Math.hypot(p.x - cx, p.y - cy) > radius + 6;
    const pursuers = bot.state.entities.filter((e) => e.flags & Flag.Pursuing);
    const seen = !w.searching;
    if (outside && !seen) {
      bot.idle();
      return;
    }
    const g = this.escapeGoal;
    if (!g || t - g.t > 15 * 60 || Math.hypot(p.x - g.x, p.y - g.y) < 8) {
      this.escapeGoal = this.pickEscape(cx, cy, radius, pursuers);
      bot.say(`escape toward ${this.escapeGoal.x.toFixed(0)},${this.escapeGoal.y.toFixed(0)} (circle ${cx.toFixed(0)},${cy.toFixed(0)} r${radius})`);
    }
    const e = this.escapeGoal!;
    if (bot.driving() || this.candidate()) {
      if (this.driveTo(e.x, e.y, 4) === null) return;
    }
    const res = bot.nav().drive(e.x, e.y, 4);
    if (res.kind === "move") {
      bot.step({ ...res.input, buttons: res.input.buttons | (bot.state.player.abilities.includes("sprint") ? Button.Dash : 0) });
    } else {
      this.escapeGoal = null;
      bot.idle();
    }
  }

  private hideout(): { id: string; to: string; x: number; y: number } | null {
    const bot = this.bot;
    const area = bot.area();
    const p = bot.me();
    let best: { id: string; to: string; x: number; y: number } | null = null;
    let bd = HIDE;
    const lawInside = new Set((area.open?.pois ?? []).filter((q) => q.kind === "station" && q.interior).map((q) => q.interior!));
    for (const ex of area.exits) {
      if (ex.gate || !ex.toArea.startsWith("int_") || lawInside.has(ex.toArea)) continue;
      const failed = this.hideFailed.get(ex.id);
      if (failed !== undefined && bot.tick - failed < 30 * 60) continue;
      const x = ex.rect.x + ex.rect.w / 2;
      const y = ex.rect.y + ex.rect.h / 2;
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < bd) (bd = d), (best = { id: ex.id, to: ex.toArea, x, y });
    }
    return best;
  }

  private garage(): { x: number; y: number } | null {
    const bot = this.bot;
    const area = bot.area();
    if (!area.open) return null;
    const cur = bot.spec.progression.currency;
    if (!cur || (bot.state.player.inventory[cur] ?? 0) < (ECONOMY.price[ECONOMY.garage] ?? Infinity)) return null;
    this.garages ??= area.spawns.filter((s) => s.kind === "object" && bot.body.know.typeOf(s) === "garage").map((s) => ({ x: s.x, y: s.y }));
    const p = bot.me();
    let best: { x: number; y: number } | null = null;
    let bd = Infinity;
    for (const g of this.garages) {
      const d = Math.hypot(g.x - p.x, g.y - p.y);
      if (d < bd) {
        bd = d;
        best = g;
      }
    }
    return best;
  }

  private pickEscape(cx: number, cy: number, radius: number, pursuers: EntityView[]): { x: number; y: number; t: number } {
    const bot = this.bot;
    const p = bot.me();
    const roads = this.roads();
    const t = bot.tick;
    if (!roads) return { x: p.x + (p.x - cx), y: p.y + (p.y - cy), t };
    let best = { x: p.x, y: p.y, t };
    let bs = -Infinity;
    let ax = p.x - cx;
    let ay = p.y - cy;
    if (pursuers.length) {
      let sx = 0;
      let sy = 0;
      for (const e of pursuers) {
        sx += e.x;
        sy += e.y;
      }
      ax = p.x - sx / pursuers.length;
      ay = p.y - sy / pursuers.length;
    }
    const al = Math.hypot(ax, ay) || 1;
    const area = bot.area();
    roads.nodes.forEach((n, i) => {
      const deg = roads.adj[i]!.filter((a) => a.kind !== "water" && a.kind !== "path").length;
      if (deg < 2) return;
      if (n.x < 14 || n.y < 14 || n.x > area.w - 14 || n.y > area.h - 14) return;
      const fromMe = Math.hypot(n.x - p.x, n.y - p.y);
      if (fromMe < Math.min(radius, 50) * 0.8 || fromMe > radius * 2 + 40) return;
      const fromC = Math.hypot(n.x - cx, n.y - cy);
      let near = Infinity;
      for (const e of pursuers) near = Math.min(near, Math.hypot(e.x - n.x, e.y - n.y));
      const along = ((n.x - p.x) * ax + (n.y - p.y) * ay) / (al * fromMe);
      const score = Math.min(near, 80) * 0.5 + along * 30 + Math.min(fromC, radius + 20) * 0.3 - fromMe * 0.2 + bot.body.rng.next() * 4;
      if (score > bs) {
        bs = score;
        best = { x: n.x, y: n.y, t };
      }
    });
    return best;
  }
}

const UTURN = (115 * Math.PI) / 180;

function uTurn(dir: number, dx: number, dy: number): [number, number] {
  const want = Math.atan2(dy, dx);
  const diff = angle(want - dir);
  if (Math.abs(diff) < UTURN) return [dx, dy];
  const a = dir + Math.sign(diff || 1) * (Math.PI / 2);
  return [Math.cos(a), Math.sin(a)];
}

function angle(a: number): number {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}
