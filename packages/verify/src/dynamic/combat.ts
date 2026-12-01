/**
 * Combat: read telegraphs and hostile shots and get out of their way (after a
 * skill-dependent reaction delay and with skill-dependent reliability), attack
 * whatever is in reach, shoot what is out of reach, back off and heal when hurt.
 *
 * Evasion is a tiny local planner: each candidate move (eight directions, stay,
 * and a dash where the bot's skill uses it; in side view left, right, stay, each
 * with or without a jump) is rolled forward 0.6 s against the predicted shots
 * and the areas the noticed telegraphs will hit; the move with the fewest
 * predicted hits, closest to where the fight wants to be, wins.
 */
import { Button, Flag, SIDE, TOP, sideEnvelope, t5, type EntityView, type InputFrame, type Telegraph } from "@gen/spec";
import type { Bot } from "./bot";

export interface CombatOut {
  /** Movement the fight needs instead of the route (dodging, closing in, backing off). */
  move: { x: number; y: number } | null;
  buttons: number;
  aim: { x: number; y: number } | null;
  /** Side view: press jump this tick. */
  jump: boolean;
  /** The bot is fighting and should not run its route. */
  engaged: boolean;
  /** Getting out of a telegraph or a shot's way right now. */
  dodging: boolean;
  /** Distance to the chosen target's body edge (Infinity when none). */
  dist: number;
}

interface Noticed {
  first: number;
  dodge: boolean;
}

interface Option {
  x: number;
  y: number;
  jump: boolean;
  dash: boolean;
}

const H = 0.6;
const DT = 0.05;

export class Combat {
  private noticed = new Map<string, Noticed>();
  private nextAttack = 0;
  private nextShot = 0;
  private lastHeal = -999;
  private dodgeUntil = -1;
  private jumpUntil = -1;
  private dashAt = -1;
  private strafe = new WeakMap<Telegraph, number>();
  private lastDodge: Option | null = null;
  target: EntityView | null = null;

  constructor(readonly bot: Bot) {}

  private bodyY(e: EntityView): number {
    return this.bot.side ? e.y - e.h / 2 : e.y;
  }

  private inside(tg: Telegraph, x: number, y: number, pad: number): boolean {
    const dx = x - tg.x;
    const dy = y - tg.y;
    switch (tg.shape) {
      case "circle":
        return Math.hypot(dx, dy) <= tg.r + pad;
      case "ring": {
        const d = Math.hypot(dx, dy);
        return d >= tg.r - tg.w / 2 - pad && d <= tg.r + tg.w / 2 + pad;
      }
      case "cone": {
        // Cones are volleys of shots that fly on past the drawn radius.
        const d = Math.hypot(dx, dy);
        if (d > Math.max(tg.r, 12) + pad) return false;
        if (d < 0.9) return true;
        let a = Math.atan2(dy, dx) - tg.dir;
        while (a > Math.PI) a -= 2 * Math.PI;
        while (a < -Math.PI) a += 2 * Math.PI;
        return Math.abs(a) <= tg.w + Math.atan2(pad, d);
      }
      case "line":
      case "rect": {
        const c = Math.cos(tg.dir);
        const s = Math.sin(tg.dir);
        const along = dx * c + dy * s;
        const perp = Math.abs(-dx * s + dy * c);
        return along >= -pad && along <= tg.r + pad && perp <= tg.w / 2 + pad;
      }
    }
  }

  private speed(): number {
    const bot = this.bot;
    return bot.side ? t5(SIDE.runSpeed, bot.spec.player.speed) : t5(TOP.moveSpeed, bot.spec.player.speed);
  }

  /** Predicted hits for one option. */
  private danger(o: Option, tells: { tg: Telegraph; left: number }[], shots: EntityView[]): number {
    const bot = this.bot;
    const me = bot.me();
    const v = this.speed();
    const side = bot.side;
    const env = side ? sideEnvelope(bot.spec.player, bot.state.player.abilities) : null;
    const dashV = side ? SIDE.dashSpeed : TOP.dashSpeed;
    const dashT = side ? SIDE.dashTime : TOP.dashTime;
    let x = me.x;
    let y = side ? me.y - me.h / 2 : me.y;
    const n = Math.hypot(o.x, o.y) || 1;
    const ux = o.x / n;
    const uy = o.y / n;
    let hits = 0;
    const hitShot = new Set<number>();
    const hitTell = new Set<number>();
    for (let t = DT; t <= H + 1e-6; t += DT) {
      const dashing = o.dash && t <= dashT;
      const sp = dashing ? dashV : v * (o.x || o.y ? 1 : 0);
      const nx = x + ux * sp * DT;
      const ny = side ? y : y + uy * sp * DT;
      if (!this.blockedAt(nx, ny)) {
        x = nx;
        y = ny;
      }
      let jy = 0;
      if (side && o.jump && env) jy = Math.max(0, env.jumpSpeed * t - 0.5 * env.gravity * t * t);
      const py = y - jy;
      if (dashing) continue;
      for (const s of shots) {
        if (hitShot.has(s.id)) continue;
        const sx = s.x + s.vx * t;
        const sy = (side ? s.y - s.h / 2 : s.y) + s.vy * t;
        if (Math.hypot(sx - x, sy - py) < s.w / 2 + (side ? 0.55 : 0.42)) {
          hitShot.add(s.id);
          hits++;
        }
      }
      tells.forEach((d, i) => {
        const at = Math.max(DT, Math.min(H, d.left));
        // Lines and rects are charges and beams: dangerous for a while after they land.
        const span = d.tg.shape === "line" || d.tg.shape === "rect" ? 0.3 : 0;
        if (hitTell.has(i) || t < at - DT / 2 - 1e-6 || t > at + span + DT / 2 + 1e-6) return;
        if (this.inside(d.tg, x, py, side ? 0.45 : 0.4)) {
          hitTell.add(i);
          hits += 1.5;
        }
      });
    }
    return hits;
  }

  private blockedAt(x: number, y: number): boolean {
    const sim = this.bot.sim;
    if (this.bot.side) return sim.solidAt(x + 0.3, y) || sim.solidAt(x - 0.3, y) || sim.solidAt(x, y - 0.6);
    return sim.solidAt(x + 0.3, y) || sim.solidAt(x - 0.3, y) || sim.solidAt(x, y + 0.25) || sim.solidAt(x, y - 0.25);
  }

  update(_routeTo: { x: number; y: number } | null, opts: { boss?: string; huntRefs?: string[]; holdGround?: boolean } = {}): CombatOut {
    const bot = this.bot;
    const sk = bot.skill;
    const st = bot.sim.state;
    const me = bot.me();
    const out: CombatOut = { move: null, buttons: 0, aim: null, jump: false, engaged: false, dodging: false, dist: Infinity };
    const px = me.x;
    const py = this.bodyY(me);
    const t = bot.tick;
    const hpFrac = st.player.hp / Math.max(1, st.player.maxHp);
    const side = bot.side;

    if (hpFrac < sk.healAt && st.player.quickItem && t - this.lastHeal > 60) {
      this.lastHeal = t;
      out.buttons |= Button.Item;
    }

    // What the bot has noticed: telegraphs and shots seen for longer than its reaction time.
    const live = new Set<string>();
    const notice = (key: string, chance: number): boolean => {
      live.add(key);
      let n = this.noticed.get(key);
      if (!n) {
        n = { first: t, dodge: bot.rng.next() < chance };
        this.noticed.set(key, n);
      }
      return n.dodge && t - n.first >= sk.reaction * 60;
    };
    const tells: { tg: Telegraph; left: number }[] = [];
    const shots: EntityView[] = [];
    for (const e of st.entities) {
      if (e.kind === "projectile") {
        if (bot.hostileShots.has(e.id) && Math.hypot(e.x - px, e.y - me.y) < 12 && notice(`s${e.id}`, sk.dodge)) shots.push(e);
        continue;
      }
      if (!e.telegraphs.length || e.kind === "player") continue;
      e.telegraphs.forEach((tg, i) => {
        if (notice(`t${e.id}:${i}:${tg.shape}`, sk.dodge)) tells.push({ tg, left: Math.max(0, (1 - tg.t) * 0.7) });
      });
    }
    for (const k of this.noticed.keys()) if (!live.has(k)) this.noticed.delete(k);

    // Targeting.
    const reach = bot.meleeReach();
    const range = bot.shotRange();
    let target: EntityView | null = null;
    let td = Infinity;
    for (const e of st.entities) {
      if ((e.kind !== "enemy" && e.kind !== "boss") || e.hp <= 0 || e.anim === "dead" || (e.flags & Flag.Hidden) || !(e.flags & Flag.Hostile)) continue;
      const d = Math.hypot(e.x - px, this.bodyY(e) - py);
      let score = d;
      if (opts.boss && e.ref === opts.boss) score -= 3;
      if (opts.huntRefs?.includes(e.ref)) score -= 4;
      if (score < td) {
        td = score;
        target = e;
      }
    }
    this.target = target;
    let want: { x: number; y: number } | null = null;
    if (target) {
      const tx = target.x;
      const ty = this.bodyY(target);
      const dx = tx - px;
      const dy = ty - py;
      // Gap between the two bodies (side view: horizontal gap; top view: centre distance less the radius).
      const dist = side ? Math.hypot(Math.max(0, Math.abs(dx) - target.w / 2 - me.w / 2), Math.max(0, Math.abs(dy) - target.h / 2 - me.h / 2)) : Math.hypot(dx, dy) - Math.max(target.w, target.h) / 2;
      const isBoss = target.kind === "boss";
      const wanted = (isBoss && (!opts.boss || opts.boss === target.ref) && (opts.boss !== undefined || bot.sim.state.boss?.ref === target.ref)) || (opts.huntRefs?.includes(target.ref) ?? false);
      const engageR = wanted ? 40 : 2.2 + sk.aggression * 4;
      out.dist = dist;
      if (dist <= engageR) {
        out.engaged = true;
        out.aim = { x: dx, y: dy };
        const invuln = (target.flags & Flag.Invulnerable) !== 0;
        const sideOk = !side || Math.abs(dy) < 1.3 + target.h / 2;
        if (!invuln && dist <= reach + 0.1 && sideOk && t >= this.nextAttack) {
          if (bot.rng.next() >= sk.fumble) out.buttons |= Button.Attack;
          this.nextAttack = t + Math.round((sk.attackGap + 0.12) * 60);
        } else if (!invuln && dist <= range && t >= this.nextShot && bot.hasSecondary() && (dist > reach + 0.5 || !sideOk)) {
          out.buttons |= Button.Secondary;
          this.nextShot = t + Math.round((0.3 + sk.attackGap) * 60);
        }
        const keep = invuln ? 2.6 : isBoss ? reach * 0.85 : Math.max(0.35, reach * 0.75);
        const tooClose = isBoss ? Math.min(0.7, keep * 0.5) : keep * 0.5;
        if (hpFrac < sk.healAt * 0.8 && !st.player.quickItem && !isBoss && dist < 3) want = { x: -dx, y: side ? 0 : -dy };
        else if (dist > keep) want = { x: dx, y: side ? 0 : dy };
        else if (dist < tooClose) want = { x: -dx, y: side ? 0 : -dy };
        else want = { x: 0, y: 0 };
        if (opts.holdGround && !isBoss) want = { x: 0, y: 0 };
        if (side && dy < -1.6 && Math.abs(dx) < 3 && me.flags & Flag.Grounded && t >= this.jumpUntil) this.jumpUntil = t + 20;
      }
    }

    // A volley being aimed (cone telegraph): circle-strafe so the lock-on point is stale when it fires.
    if (!side) {
      for (const d of tells) {
        if (d.tg.shape !== "cone" || d.tg.t > 0.97) continue;
        const rx = px - d.tg.x;
        const ry = py - d.tg.y;
        const dist0 = Math.hypot(rx, ry) || 1;
        if (dist0 > 9) continue;
        let dir = this.strafe.get(d.tg) ?? 0;
        const tx = -ry / dist0;
        const ty = rx / dist0;
        if (!dir || this.blockedAt(px + tx * dir * 0.8, py + ty * dir * 0.8)) {
          dir = !this.blockedAt(px + tx * 0.8, py + ty * 0.8) ? 1 : -1;
          this.strafe.set(d.tg, dir);
        }
        // Close in a little while strafing: the cone is narrower near its origin.
        const inward = dist0 > 2.2 ? 0.45 : dist0 < 1.4 ? -0.4 : 0;
        out.move = { x: tx * dir - (rx / dist0) * inward, y: ty * dir - (ry / dist0) * inward };
        out.engaged = true;
        out.dodging = true;
        if (d.tg.t > 0.8 && sk.dashDodge && bot.hasAbility("dash") && st.player.cooldowns.dash >= 1) out.buttons |= Button.Dash;
        return out;
      }
    }

    // Side view: a volley about to fire at the player is dashed through (invulnerable while dashing).
    if (side && sk.dashDodge && bot.hasAbility("dash") && st.player.cooldowns.dash >= 1) {
      for (const d of tells) {
        if (d.tg.shape !== "cone" || d.tg.t < 0.8 || !this.inside(d.tg, px, py, 0.4)) continue;
        // Time the dash to the volley's arrival: the rest of the tell plus the shots' flight.
        const arrive = t + Math.round(((1 - d.tg.t) * 0.85 + Math.max(0, Math.hypot(px - d.tg.x, py - d.tg.y) - 0.8) / 9.5 - 0.06) * 60);
        this.dashAt = this.dashAt > t ? Math.min(this.dashAt, arrive) : arrive;
      }
      if (this.dashAt >= 0 && t >= this.dashAt) {
        this.dashAt = -1;
        const src = target ?? me;
        out.move = { x: Math.sign(src.x - px) || 1, y: 0 };
        out.buttons |= Button.Dash;
        out.engaged = true;
        out.dodging = true;
        this.lastDodge = { x: out.move.x, y: 0, jump: false, dash: true };
        this.dodgeUntil = t + 10;
        return out;
      }
    }

    // Evade.
    if (tells.length || shots.length) {
      const base = want ?? { x: 0, y: 0 };
      const opts2: Option[] = [];
      const dashOk = sk.dashDodge && bot.hasAbility("dash") && st.player.cooldowns.dash >= 1;
      if (side) {
        for (const mx of [-1, 0, 1]) for (const jump of [false, true]) opts2.push({ x: mx, y: 0, jump, dash: false });
        if (dashOk) for (const mx of [-1, 1]) opts2.push({ x: mx, y: 0, jump: false, dash: true });
      } else {
        opts2.push({ x: 0, y: 0, jump: false, dash: false });
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          opts2.push({ x: Math.cos(a), y: Math.sin(a), jump: false, dash: false });
          if (dashOk) opts2.push({ x: Math.cos(a), y: Math.sin(a), jump: false, dash: true });
        }
      }
      const now = this.danger({ x: base.x, y: base.y, jump: false, dash: false }, tells, shots);
      if (now > 0) {
        let best: Option | null = null;
        let bs = Infinity;
        const bn = Math.hypot(base.x, base.y) || 1;
        for (const o of opts2) {
          const d = this.danger(o, tells, shots);
          const on = Math.hypot(o.x, o.y) || 1;
          const align = (o.x * base.x + o.y * base.y) / (on * bn);
          // Prefer keeping the previous dodge (no dithering), then following the fight.
          const keep = this.lastDodge && this.lastDodge.x === o.x && this.lastDodge.y === o.y && this.lastDodge.jump === o.jump ? -0.3 : 0;
          const score = d * 10 - align * 0.4 + (o.dash ? 0.8 : 0) + (o.jump ? 0.2 : 0) + keep;
          if (score < bs) {
            bs = score;
            best = o;
          }
        }
        if (best && this.danger(best, tells, shots) < now) {
          out.move = { x: best.x, y: best.y };
          out.engaged = true;
          out.dodging = true;
          if (best.jump && me.flags & Flag.Grounded) this.jumpUntil = t + 26;
          if (best.dash) out.buttons |= Button.Dash;
          this.lastDodge = best;
          this.dodgeUntil = t + 6;
          return out;
        }
      }
    }
    if (t < this.jumpUntil) out.jump = true;
    if (t < this.dodgeUntil && this.lastDodge) {
      out.move = { x: this.lastDodge.x, y: this.lastDodge.y };
      out.dodging = true;
      out.engaged = true;
      return out;
    }
    this.lastDodge = null;
    if (out.engaged && want) out.move = side ? { x: Math.abs(want.x) < 0.2 ? 0 : Math.sign(want.x), y: 0 } : want;
    return out;
  }

  /** Overlay the fight's buttons and aim onto a route input. */
  static merge(input: InputFrame, c: CombatOut, side: boolean): InputFrame {
    const out: InputFrame = { ...input, buttons: input.buttons | c.buttons };
    if (c.aim) {
      out.aimX = c.aim.x;
      out.aimY = c.aim.y;
      if (side && (c.buttons & (Button.Attack | Button.Secondary)) && Math.abs(out.moveX) < 0.2) {
        // Face the target: a nudge of movement turns the player.
        out.moveX = Math.sign(c.aim.x) * 0.25;
      }
    }
    return out;
  }
}
