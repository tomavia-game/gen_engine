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
import { Button, Flag, SIDE, SIM_BOSS_BODY, TOP, sideEnvelope, t5, type EntityView, type InputFrame, type Telegraph } from "@gen/spec";
import type { Bot } from "./bot";
import { PlainDodge } from "./human/plain";

export interface CombatOut {
  /** Movement the fight needs instead of the route (dodging, closing in, backing off). */
  move: { x: number; y: number } | null;
  /**
   * Top view: the fight wants to close in, but a wall stands on the straight line to the target. Walking that line
   * pushes into the wall for ever (sunken-library at tough: a pillar between the bot and a boss waiting at home), so
   * the bot walks its planned path to the target instead, unless it is dodging.
   */
  detour?: boolean;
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
  /** Predicted hits (noticed telegraphs, shots, bodies) in the next moments if the bot stands still. */
  threat: number;
  /** Predicted hits left after the quick evasion this tick chose (0: the quick planner is confident). */
  residual: number;
}

interface Noticed {
  first: number;
  dodge: boolean;
  t0?: number;
  /** A person only: their reaction time to this one (seconds) and how well they knew its kind when it appeared. */
  react?: number;
  fam?: number;
}

interface Option {
  x: number;
  y: number;
  jump: boolean;
  dash: boolean;
  /** Seconds before the dash fires (0: now). Dashes are invulnerable, so they are timed to the hit. */
  delay?: number;
}

const H = 0.8;
const CHARGE_SPEED = 14;
interface Tell {
  tg: Telegraph;
  left: number;
  /** The hostile the telegraph starts at (charges move it along the line). */
  body?: EntityView;
  /**
   * A boss's body dash under the boss body rule (simulation version 2, rearStart): its line starts at the body's
   * rear edge, so the body's centre starts `from` (on the line) and runs at most `runMax`. Absent: the line starts
   * at the centre and the centre runs its length, as in every game without the rule.
   */
  from?: { x: number; y: number };
  runMax?: number;
  /** Its notice key, and how well a person knew its kind when it appeared (plain fights, human/plain.ts). */
  key?: string;
  fam?: number;
}
/** A narrow, long cone is a volley of shots that flies on past the drawn radius; a wide short one is a swing. */
const volley = (tg: Telegraph) => tg.shape === "cone" && tg.r >= 5 && tg.w < 0.9;
const DT = 0.05;

/**
 * A boss's body dash under the boss body rule (simulation version 2): the sim draws its line from the body's rear
 * edge to where its front stops (sim boss/helpers.ts dashLine), not from the body's centre. The body is the one
 * whose centre sits on the line within its own reach of the start; its centre then runs the line's length less
 * the two half-bodies. Null for any other line.
 */
export function rearStart(tg: Telegraph, e: EntityView, ey: number): { from: { x: number; y: number }; runMax: number } | null {
  const c = Math.cos(tg.dir);
  const s = Math.sin(tg.dir);
  const along = (e.x - tg.x) * c + (ey - tg.y) * s;
  const across = Math.abs(-(e.x - tg.x) * s + (ey - tg.y) * c);
  const reach = (e.w / 2) * Math.abs(c) + (e.h / 2) * Math.abs(s);
  if (across >= 0.8 || along < 0 || along > reach + 0.8) return null;
  return { from: { x: tg.x + c * along, y: tg.y + s * along }, runMax: Math.max(0, tg.r - 2 * along) };
}

export class Combat {
  private noticed = new Map<string, Noticed>();
  /** With a person at the controls: how well the warnings acted on right now are known (0..1). */
  familiar = 0;
  private nextAttack = 0;
  private nextShot = 0;
  private lastHeal = -999;
  private dodgeUntil = -1;
  private jumpUntil = -1;
  private dashAt = -1;
  private backoff = -1;
  private dashDir: { x: number; y: number } | null = null;
  private archOf = new Map<string, string>();

  private arch(ref: string): string {
    let a = this.archOf.get(ref);
    if (a === undefined) {
      a = this.bot.spec.enemies.find((e) => e.id === ref)?.archetype ?? "";
      this.archOf.set(ref, a);
    }
    return a;
  }
  private strafe = new WeakMap<Telegraph, number>();
  private lastDodge: Option | null = null;
  target: EntityView | null = null;
  /**
   * Foes the bot fought without getting them any lower (out of its line of
   * fire, or healed as fast as it hits): by entity id, its best (lowest) health
   * and when it last got there. A player would leave such a foe and walk on.
   */
  private headway = new Map<number, { hp: number; t: number; since: number }>();
  /** Entity id -> tick until which it is not targeted. */
  private ignored = new Map<number, number>();
  /** Last evasion decision, for debugging. */
  note = "";

  constructor(readonly bot: Bot) {}

  /** Fighting `e` now: give up on it for a while after 8 s without a new low in its health. */
  private noteHeadway(e: EntityView, t: number): void {
    const h = this.headway.get(e.id);
    if (!h || t - h.t > 120) {
      // A fresh engagement (or one long interrupted) starts the clock again.
      this.headway.set(e.id, { hp: e.hp, t, since: t });
      return;
    }
    h.t = t;
    if (e.hp < h.hp - 0.01) {
      h.hp = e.hp;
      h.since = t;
    } else if (t - h.since > 8 * 60) {
      this.ignored.set(e.id, t + 20 * 60);
      this.headway.delete(e.id);
    }
  }

  /** Has the bot given up on this foe for now (eight seconds of fighting it without a new low in its health)? */
  gaveUpOn(id: number): boolean {
    return (this.ignored.get(id) ?? -1) > this.bot.tick;
  }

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
        if (d > (volley(tg) ? Math.max(tg.r, 12) : tg.r) + pad) return false;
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

  private envKey = "";
  private envCache: ReturnType<typeof sideEnvelope> | null = null;
  private envelope(): ReturnType<typeof sideEnvelope> {
    const ab = this.bot.state.player.abilities;
    const k = ab.join(",");
    if (k !== this.envKey || !this.envCache) {
      this.envKey = k;
      this.envCache = sideEnvelope(this.bot.spec.player, ab);
    }
    return this.envCache;
  }

  private speed(): number {
    const bot = this.bot;
    return bot.side ? t5(SIDE.runSpeed, bot.spec.player.speed) : t5(TOP.moveSpeed, bot.spec.player.speed);
  }

  /** Predicted hits for one option. */
  private danger(o: Option, tells: Tell[], shots: EntityView[], bodies: EntityView[] = []): number {
    const bot = this.bot;
    const me = bot.me();
    const v = this.speed();
    const side = bot.side;
    const env = side ? this.envelope() : null;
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
    const hitBody = new Set<number>();
    const d0 = o.delay ?? 0;
    for (let t = DT; t <= H + 1e-6; t += DT) {
      const dashing = o.dash && t > d0 && t <= d0 + dashT + 1e-6;
      const moving = !o.dash || t > d0;
      const sp = dashing ? dashV : moving ? v * (o.x || o.y ? 1 : 0) : 0;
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
      // Touching a hostile body hurts too (a boss walking into the player, a charger's run).
      for (const b of bodies) {
        if (hitBody.has(b.id)) continue;
        const bx = b.x + b.vx * t;
        const by = (side ? b.y - b.h / 2 : b.y) + b.vy * t;
        if (Math.abs(bx - x) < b.w / 2 + 0.3 && Math.abs(by - py) < b.h / 2 + (side ? 0.7 : 0.25)) {
          hitBody.add(b.id);
          hits += 0.8;
        }
      }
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
        if (d.body && d.tg.shape === "line") {
          // A charge: the body itself runs along the line once the tell ends.
          if (hitTell.has(i) || t < d.left) return;
          const run = Math.min(d.runMax ?? d.tg.r, (t - d.left) * CHARGE_SPEED);
          const bx = (d.from?.x ?? d.tg.x) + Math.cos(d.tg.dir) * run;
          const by = (d.from?.y ?? d.tg.y) + Math.sin(d.tg.dir) * run;
          if (Math.abs(bx - x) < d.body.w / 2 + 0.35 && Math.abs(by - py) < d.body.h / 2 + (side ? 0.75 : 0.3)) {
            hitTell.add(i);
            hits += 1.5;
          }
          return;
        }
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

  /**
   * Top view: is the straight line to a target free of walls? A ranged weapon held at stand-off
   * distance behind a wall only hits the wall; the bot then closes in instead (#68's wave field).
   */
  private lineClear(x0: number, y0: number, x1: number, y1: number): boolean {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.25);
    for (let i = 1; i < n; i++) if (this.bot.sim.solidAt(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n)) return false;
    return true;
  }

  private blockedAt(x: number, y: number): boolean {
    const sim = this.bot.sim;
    if (this.bot.side) return sim.solidAt(x + 0.3, y) || sim.solidAt(x - 0.3, y) || sim.solidAt(x, y - 0.6);
    return sim.solidAt(x + 0.3, y) || sim.solidAt(x - 0.3, y) || sim.solidAt(x, y + 0.25) || sim.solidAt(x, y - 0.25);
  }

  update(_routeTo: { x: number; y: number } | null, opts: { boss?: string; huntRefs?: string[]; provoke?: boolean; holdGround?: boolean; engageR?: number; within?: { x: number; y: number; w: number; h: number } } = {}): CombatOut {
    const bot = this.bot;
    const sk = bot.skill;
    const st = bot.sim.state;
    const me = bot.me();
    const out: CombatOut = { move: null, buttons: 0, aim: null, jump: false, engaged: false, dodging: false, dist: Infinity, threat: 0, residual: 0 };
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
    const human = bot.human;
    let famSum = 0;
    let famN = 0;
    const notice = (key: string, chance: number, kind = ""): boolean => {
      live.add(key);
      let n = this.noticed.get(key);
      if (!n) {
        if (human) {
          // A person: how well this kind of warning is known decides whether it is caught and how fast.
          const f = human.see(kind || key);
          n = { first: t, dodge: human.rng.next() < human.noticeChance(f), react: human.reactionFor(f), fam: f };
        } else n = { first: t, dodge: bot.rng.next() < chance };
        this.noticed.set(key, n);
      }
      const ok = n.dodge && t - n.first >= (n.react ?? sk.reaction) * 60;
      if (ok && n.fam !== undefined) {
        famSum += n.fam;
        famN++;
      }
      return ok;
    };
    const tells: Tell[] = [];
    const shots: EntityView[] = [];
    // A game with the boss body rule draws a boss's body dash from the body's rear edge (sim boss/helpers.ts dashLine).
    const bodyRule = (bot.spec.meta.sim ?? 1) >= SIM_BOSS_BODY;
    for (const e of st.entities) {
      if (e.kind === "projectile") {
        if (bot.hostileShots.has(e.id) && Math.hypot(e.x - px, e.y - me.y) < 12 && notice(`s${e.id}`, sk.dodge, "shot")) shots.push(e);
        continue;
      }
      if (!e.telegraphs.length || e.kind === "player") continue;
      e.telegraphs.forEach((tg, i) => {
        const key = `t${e.id}:${i}:${tg.shape}`;
        if (!notice(key, sk.dodge, `${e.ref}:${e.anim}:${tg.shape}`)) return;
        // Tells fill linearly: their rate so far says how long is left.
        const n = this.noticed.get(key)!;
        n.t0 ??= tg.t;
        const el = (t - n.first) / 60;
        const rate = el > 0.05 && tg.t > n.t0 ? (tg.t - n.t0) / el : 1 / 0.7;
        const own = (e.kind === "enemy" || e.kind === "boss") && Math.hypot(tg.x - e.x, tg.y - this.bodyY(e)) < 0.8;
        const rear = !own && bodyRule && e.kind === "boss" && tg.shape === "line" ? rearStart(tg, e, this.bodyY(e)) : null;
        tells.push({ tg, left: Math.max(0, (1 - tg.t) / Math.max(0.3, rate)), body: own || rear ? e : undefined, ...(rear ?? {}), key, fam: n.fam });
      });
    }
    for (const k of this.noticed.keys()) if (!live.has(k)) this.noticed.delete(k);
    this.familiar = famN ? famSum / famN : 0;

    // Targeting: the boss in a fight, pylons while it is shielded, healers and spawners before the rest.
    const reach = bot.meleeReach();
    const range = bot.shotRange();
    const bossShielded = st.entities.some((e) => e.kind === "boss" && e.hp > 0 && (e.flags & Flag.Shielded));
    let target: EntityView | null = null;
    let td = Infinity;
    for (const e of st.entities) {
      // Shield pylons are raised by the boss (they have no spec entry); a spec's own pylon is scenery or a defend target.
      const pylon = e.kind === "object" && e.variant === "pylon" && e.hp > 0 && bossShielded && !bot.spec.objects.some((o) => o.id === e.ref);
      if (!pylon && ((e.kind !== "enemy" && e.kind !== "boss") || e.hp <= 0 || e.anim === "dead" || (e.flags & Flag.Hidden) || !(e.flags & Flag.Hostile || (opts.provoke && e.flags & Flag.Neutral && opts.huntRefs?.includes(e.ref))))) continue;
      if (e.kind === "enemy" && (this.ignored.get(e.id) ?? -1) > t && !opts.huntRefs?.includes(e.ref)) continue;
      // Sealed in a room: only its own foes matter (and can be reached).
      const w = opts.within;
      if (w && !pylon && (e.x < w.x - 0.5 || e.x > w.x + w.w + 0.5 || e.y < w.y - 0.5 || e.y > w.y + w.h + 0.5)) continue;
      const d = Math.hypot(e.x - px, this.bodyY(e) - py);
      let score = d;
      const arch = e.kind === "enemy" ? this.arch(e.ref) : "";
      if (opts.boss && e.ref === opts.boss) score -= bossShielded ? -6 : 3;
      if (pylon) score -= 8;
      if (arch === "healer" || arch === "spawner") score -= 4;
      // With a gun, a person drops the gunmen close by first (a boss's summoned shooters fire
      // from all sides while the boss is dodged), then turns back to the boss.
      if (bot.opts.gunner && (arch === "shooter" || arch === "sniper") && d < 9) score -= 6;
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
      // Gap between the two bodies.
      const dist = side ? Math.hypot(Math.max(0, Math.abs(dx) - target.w / 2 - me.w / 2), Math.max(0, Math.abs(dy) - target.h / 2 - me.h / 2)) : Math.max(0, Math.hypot(dx, dy) - Math.max(target.w, target.h) / 2 - 0.3);
      const isBoss = target.kind === "boss";
      const pylon = target.kind === "object";
      const fightOn = isBoss && bot.sim.state.boss?.ref === target.ref;
      const wanted = pylon || (isBoss && (opts.boss === target.ref || fightOn)) || (opts.huntRefs?.includes(target.ref) ?? false);
      const engageR = wanted ? 40 : Math.max(opts.engageR ?? 0, 2.2 + sk.aggression * 4);
      out.dist = dist;
      // With nothing that hurts enemies (a peaceful game), the bot only gets out of their way.
      if (dist <= engageR && bot.canFight()) {
        out.engaged = true;
        if (target.kind === "enemy" && !wanted) this.noteHeadway(target, t);
        out.aim = { x: dx, y: dy };
        const invuln = (target.flags & (Flag.Invulnerable | Flag.Shielded)) !== 0 && !pylon;
        const sideOk = !side || Math.abs(dy) < 1.3 + target.h / 2;
        // A boss is open in its recovery: idle or moving with nothing telegraphed, or stunned.
        const busy = isBoss && (target.telegraphs.length > 0 || target.anim === "dash" || target.anim === "attack" || target.anim === "cast" || target.anim === "tell");
        // Telegraphs the bot has not noticed yet, or that would not reach it, do not keep it away.
        const open = !invuln && (bot.opts.fearless || !busy || target.anim === "stun" || target.anim === "hurt" || !tells.some((d) => this.inside(d.tg, px, py, 1.2)));
        // Shield-bearers: hit them from behind (or when their shield is down after a bash).
        const arch = target.kind === "enemy" ? this.arch(target.ref) : "";
        const behind = arch === "shielded" && Math.sign(dx) === Math.sign(target.facing) ? false : arch === "shielded" ? (side ? -dx * target.facing < 0 : Math.cos(target.dir) * -dx + Math.sin(target.dir) * -dy < 0) : true;
        void behind;
        // A gun in hand (bot.opts.gunner): shots need no opening and no step back after them.
        const gun = bot.opts.gunner && !side && bot.primaryRanged();
        if (!invuln && dist <= reach + 0.1 && sideOk && t >= this.nextAttack && (open || !isBoss || gun)) {
          if (bot.rng.next() >= sk.fumble) out.buttons |= Button.Attack;
          this.nextAttack = t + Math.round((sk.attackGap + 0.12) * 60);
          if (isBoss && target.anim !== "stun" && !bot.opts.fearless && !gun) this.backoff = t + Math.round(6 + 10 * (1 - sk.aggression));
        } else if (!invuln && dist <= range && t >= this.nextShot && bot.hasSecondary() && (dist > reach + 0.5 || !sideOk || (isBoss && !open)) && !(human?.plain && ((isBoss && !open) || this.secondaryMelee()))) {
          // A plain person (human/plain.ts) fights with one button, as the scripted player did: a second weapon only
          // when it shoots, at a foe out of the first one's reach, and never to poke a boss from the edge of a warning.
          out.buttons |= Button.Secondary;
          this.nextShot = t + Math.round((0.3 + sk.attackGap) * 60);
        }
        // With a gun: stand off at well inside its range, where telegraphs give time to step aside
        // and bodies (a dash, a sweep) cannot reach; closer only when the range is short.
        const gunKeep = Math.min(7, Math.max(3, reach * 0.65));
        const keep = gun ? gunKeep : invuln ? 2.8 : isBoss ? (open ? reach * 0.75 : Math.max(2.4, reach + 0.8)) : Math.max(0.35, reach * 0.75);
        const tooClose = gun ? keep - 1.5 : isBoss ? (open ? 0.5 : keep - 0.6) : keep * 0.5;
        if (hpFrac < sk.healAt * 0.8 && !st.player.quickItem && !isBoss && dist < 3) want = { x: -dx, y: side ? 0 : -dy };
        else if (isBoss && t < this.backoff) want = { x: -dx, y: side ? 0 : -dy };
        else if (arch === "shielded" && !side && dist < 3) {
          // Circle round to its back.
          const fx = Math.cos(target.dir);
          const fy = Math.sin(target.dir);
          want = { x: tx - fx * 1.4 - px, y: ty - fy * 1.4 - py };
        } else if (arch === "shielded" && side && dist < 1.5 && Math.sign(-dx) === Math.sign(target.facing) && me.flags & Flag.Grounded && t >= this.jumpUntil) {
          // Facing us: jump over it.
          this.jumpUntil = t + 24;
          want = { x: dx, y: 0 };
        // Regional games only (the wave field this was written for): in an open world's boss rooms the same step
        // walks the bot into the boss (open_saltmarrow seed 5, the Nightjar Tower), so open worlds keep their distance as before.
        } else if (dist > keep || (!side && !bot.spec.open && reach > 2 && !this.lineClear(px, py, tx, ty))) {
          want = { x: dx, y: side ? 0 : dy };
          // Boss fights only: ordinary fights keep their straight steering (a one-life replay through rooms of
          // pillars, paper-fox's Ink Study, plays differently and is lost otherwise; replay gate of 16 December).
          if (isBoss && !side && !bot.spec.open && !this.lineClear(px, py, tx, ty)) out.detour = true;
        }
        else if (dist < tooClose) want = { x: -dx, y: side ? 0 : -dy };
        else want = { x: 0, y: 0 };
        if (opts.holdGround && !isBoss) want = { x: 0, y: 0 };
        if (side && dy < -1.6 && Math.abs(dx) < 3 && me.flags & Flag.Grounded && t >= this.jumpUntil && !busy) this.jumpUntil = t + 20;
      }
    }

    const bodies = st.entities.filter((e) => (e.kind === "enemy" || e.kind === "boss") && e.hp > 0 && (e.flags & Flag.Hostile) && !(e.flags & Flag.Hidden) && Math.abs(e.x - px) < 5 && Math.abs(e.y - me.y) < 5 && (e.kind === "boss" || e.anim === "dash"));
    if (tells.length || shots.length || bodies.length) {
      out.threat = Math.max(this.danger({ x: 0, y: 0, jump: false, dash: false }, tells, shots, bodies),
        want ? this.danger({ x: want.x, y: want.y, jump: false, dash: false }, tells, shots, bodies) : 0);
      out.residual = out.threat;
    }

    // A person who cannot plan (human/plain.ts): the shortest way out of what they noticed, nothing simulated.
    if (human?.plain) return this.plainStep(out, want, tells, shots, me, px, py, t);

    // A volley being aimed (cone telegraph): circle-strafe so the lock-on point is stale when it fires.
    if (!side) {
      for (const d of tells) {
        if (d.tg.shape !== "cone" || !volley(d.tg) || d.tg.t > 0.97) continue;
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

    // A dash scheduled by the planner fires now.
    if (this.dashDir && this.dashAt >= 0 && t >= this.dashAt) {
      const dd = this.dashDir;
      this.dashAt = -1;
      this.dashDir = null;
      out.move = dd;
      out.buttons |= Button.Dash;
      out.engaged = true;
      out.dodging = true;
      this.lastDodge = { x: dd.x, y: dd.y, jump: false, dash: true };
      this.dodgeUntil = t + 10;
      return out;
    }
    if (this.dashDir && this.dashAt >= 0) {
      out.move = { x: 0, y: 0 };
      out.engaged = true;
      out.dodging = true;
      return out;
    }

    // Side view: a volley about to fire at the player is dashed through (invulnerable while dashing).
    if (side && sk.dashDodge && bot.hasAbility("dash") && st.player.cooldowns.dash >= 1) {
      for (const d of tells) {
        if (d.tg.shape !== "cone" || !volley(d.tg) || d.tg.t < 0.8 || !this.inside(d.tg, px, py, 0.4)) continue;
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
    if (tells.length || shots.length || bodies.some((b) => Math.hypot(b.x - px, this.bodyY(b) - py) < Math.max(b.w, b.h) / 2 + 1.2)) {
      const base = want ?? { x: 0, y: 0 };
      const opts2: Option[] = [];
      const dashOk = sk.dashDodge && bot.hasAbility("dash") && st.player.cooldowns.dash >= 1;
      if (side) {
        for (const mx of [-1, 0, 1]) for (const jump of [false, true]) opts2.push({ x: mx, y: 0, jump, dash: false });
        if (dashOk) for (const mx of [-1, 1]) {
          opts2.push({ x: mx, y: 0, jump: false, dash: true });
          for (const d of tells) for (let k = -1; k <= 6; k++) {
            const delay = d.left + k * 0.05;
            if (delay > 0.05 && delay < H - 0.1) opts2.push({ x: mx, y: 0, jump: false, dash: true, delay });
          }
        }
      } else {
        opts2.push({ x: 0, y: 0, jump: false, dash: false });
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          opts2.push({ x: Math.cos(a), y: Math.sin(a), jump: false, dash: false });
          if (dashOk) {
            opts2.push({ x: Math.cos(a), y: Math.sin(a), jump: false, dash: true });
            for (const d of tells) for (let k = -1; k <= 4; k += 1) {
              const delay = d.left + k * 0.06;
              if (delay > 0.05 && delay < H - 0.1) opts2.push({ x: Math.cos(a), y: Math.sin(a), jump: false, dash: true, delay });
            }
          }
        }
      }
      const now = this.danger({ x: base.x, y: base.y, jump: false, dash: false }, tells, shots, bodies);
      this.note = `t=${t} now=${now.toFixed(1)} tells=${tells.map((d) => `${d.tg.shape}:${d.tg.t.toFixed(2)}/${d.left.toFixed(2)}`).join(",")} shots=${shots.length} bodies=${bodies.length}`;
      if (now > 0) {
        let best: Option | null = null;
        let bs = Infinity;
        const bn = Math.hypot(base.x, base.y) || 1;
        for (const o of opts2) {
          const d = this.danger(o, tells, shots, bodies);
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
        if (best) this.note += ` best=${best.x},${best.y}${best.jump ? "J" : ""}${best.dash ? `D${(best.delay ?? 0).toFixed(2)}` : ""}:${this.danger(best, tells, shots, bodies).toFixed(1)}`;
        const bestD = best ? this.danger(best, tells, shots, bodies) : now;
        out.residual = Math.min(now, bestD);
        if (best && bestD < now) {
          if (best.dash && (best.delay ?? 0) > 0.03) {
            // Wait for the hit, then dash through it.
            this.dashAt = t + Math.round((best.delay ?? 0) * 60);
            this.dashDir = { x: best.x, y: best.y };
            out.move = { x: 0, y: 0 };
            out.engaged = true;
            out.dodging = true;
            return out;
          }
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

  private plain: PlainDodge | null = null;
  private secondaryMelee(): boolean {
    const id = this.bot.state.player.weapons.secondary;
    return this.bot.spec.weapons.find((w) => w.id === id)?.kind.startsWith("melee") ?? false;
  }
  /** The plain person's evasion (human/plain.ts) in place of the planners; the fight's spacing when it has none. */
  private plainStep(out: CombatOut, want: { x: number; y: number } | null, tells: Tell[], shots: EntityView[], me: EntityView, px: number, py: number, t: number): CombatOut {
    const bot = this.bot;
    const side = bot.side;
    this.plain ??= new PlainDodge(bot.human!);
    const m = this.plain.decide({
      side, px, py, me, tick: t, shots, entities: bot.sim.state.entities,
      tells: tells.map((d) => ({ key: d.key ?? "", tg: d.tg, left: d.left, body: d.body, fam: d.fam ?? 0 })),
      jumpHeight: side ? this.envelope().jumpHeight : 0,
      speed: this.speed(),
      inside: (tg, x, y, pad) => this.inside(tg, x, y, pad),
      solidAt: (x, y) => bot.sim.solidAt(x, y),
      bodyY: (e) => this.bodyY(e),
    });
    if (m) {
      out.move = m.move;
      out.engaged = true;
      out.dodging = true;
      // Held long enough for a full jump (stepFight releases and presses again).
      if (m.jump && me.flags & Flag.Grounded) this.jumpUntil = t + 26;
    }
    if (t < this.jumpUntil) out.jump = true;
    if (!m && out.engaged && want) out.move = side ? { x: Math.abs(want.x) < 0.2 ? 0 : Math.sign(want.x), y: 0 } : want;
    // Nothing here is a forecast: the planners' residual would send the bot to dodge.ts, which a plain person never uses.
    out.residual = 0;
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
