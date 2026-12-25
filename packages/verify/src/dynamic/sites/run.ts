import { Button, Flag, NO_INPUT, SITE_TUNING, Tile, type EntityView, type InputFrame, type PowerId, type PowerView, type Site, type SiteStep } from "@gen/spec";
import type { Bot } from "../bot";
import { duelInput } from "./duel";
import { findLeap, leap } from "./jump";
import { around, clearLine } from "./path";
import { PourRunner } from "./pour";
import type { Task } from "../types";

export type SitePlayer = (bot: Bot, site: Site) => boolean;

const PLAYERS = new Map<PowerId, SitePlayer>();

export const registerSitePlayer = (power: PowerId, play: SitePlayer): void => void PLAYERS.set(power, play);

export interface SiteTry {
  id: string;
  kind: string;
  role: string;
  region: string;
  passed: boolean;
  behind: boolean;
  tries: number;
  seconds: number;
  note: string;
}

const STEP_SECONDS = 14;
const HUMAN_STILL = 40;
const SLIPS = 6;
const PRESS_LAG = 30;
const GIVE_UP = 14;
const OVERRUN = 0.5;

export class SiteRunner {
  readonly tries = new Map<string, SiteTry>();
  private site: Site | undefined;
  private i = 0;
  private at = 0;
  private t0 = 0;
  private hold = false;
  private seenAway = false;
  private pressT = -99;
  private from = { x: 0, y: 0 };
  private last = { x: 0, y: 0, t: 0 };
  private stillT = 0;
  private slips = 0;
  private pauseUntil = -1;
  off = false;
  asleep = false;
  uses = 0;

  private readonly pours: PourRunner;

  constructor(private readonly bot: Bot) {
    this.pours = new PourRunner(bot, () => this.off);
  }

  get task(): Task | null {
    return this.asleep ? null : this.pours.task;
  }

  private get power(): PowerView {
    return this.bot.state.power!;
  }

  passedHere(): number {
    return this.power?.passed?.length ?? 0;
  }

  private key(s: Site): string {
    return `${this.bot.state.areaId}/${s.id}`;
  }

  current(): Site | undefined {
    const p = this.bot.me();
    const y = this.bot.side ? p.y - p.h / 2 : p.y;
    const done = this.power?.passed ?? [];
    return this.bot.area.sites?.find((s) => s.required && p.x >= s.rect.x && p.x < s.rect.x + s.rect.w && y >= s.rect.y && y < s.rect.y + s.rect.h && !done.includes(this.key(s)));
  }

  play(): boolean {
    if (this.asleep) return false;
    const bot = this.bot;
    const s = this.power ? this.current() : undefined;
    this.settle();
    const thrown = s?.power === "pour" && !s.duel;
    if (!thrown) this.pours.leave();
    if (!s) {
      this.site = undefined;
      this.hold = false;
      return this.onward();
    }
    const key = this.key(s);
    const t = this.tries.get(key) ?? { id: s.id, kind: s.kind, role: s.role, region: bot.know.regionOf(bot.state.areaId), passed: false, behind: this.behind(s), tries: 1, seconds: 0, note: "" };
    this.tries.set(key, t);
    if (thrown) {
      this.site = undefined;
      this.hold = false;
      return this.fend(s) || this.pours.play(s, t);
    }
    if (this.site !== s) {
      this.site = s;
      this.relocate(s);
      bot.say(`site ${s.id} (${s.kind}) begins`);
    } else if (this.jumped()) {
      if (s.plan[this.i]?.do !== "use") this.again(s, t, "put back");
    }
    if (t.tries > GIVE_UP) return false;
    if (bot.tick - this.at > STEP_SECONDS * 60 && s.plan[this.i]?.do !== "strike") this.again(s, t, `step ${this.i} (${s.plan[this.i]?.do}) took too long`);
    const before = bot.tick;
    if (this.fend(s)) {
      this.at += bot.tick - before;
      t.seconds += (bot.tick - before) / 60;
      return this.remember(), true;
    }
    const own = PLAYERS.get(s.power);
    if (own && !this.off && !s.duel) {
      if (!own(bot, s) && bot.tick > before) this.again(s, t, "its own player gave up");
    } else this.act(s, t);
    if (bot.tick === before) this.send(NO_INPUT);
    t.seconds += (bot.tick - before) / 60;
    this.remember();
    return true;
  }

  private behind(s: Site): boolean {
    const p = this.bot.me();
    return Math.hypot(p.x - s.goal.x, p.y - s.goal.y) < Math.hypot(p.x - s.entry!.x, p.y - s.entry!.y);
  }

  settle(): void {
    for (const [k, t] of this.tries) if (!t.passed && this.power?.passed?.includes(k)) {
      t.passed = true;
      this.bot.headway();
      this.bot.say(`site ${t.id} (${t.kind}) passed after ${t.tries} tries`);
    }
  }

  private onward(): boolean {
    const next = this.bot.area.sites?.some((s) => s.role === "finale") ? this.bot.area.sites.find((s) => !this.power.passed?.includes(this.key(s))) : undefined;
    if (!next || !this.power) return false;
    const before = this.bot.tick;
    this.walk(next.entry!.x, next.entry!.y, 0.3);
    if (this.bot.tick === before) this.send(NO_INPUT);
    return true;
  }

  private atRest(): boolean {
    const v = this.power;
    return v.power === "recall" || v.power === "pour" || v.use === "land" || v.use === "beat" || v.state === this.rest;
  }

  private fend(s: Site): boolean {
    const bot = this.bot;
    if (s.duel || !this.atRest() || (bot.side && !(bot.me().flags & Flag.Grounded))) return false;
    const me = bot.me();
    const near = bot.state.entities.some((e) => (e.kind === "enemy" || (e.kind === "projectile" && e.variant !== "site_shot")) && (e.flags & Flag.Hostile) !== 0 && e.hp >= 0 && !(e.flags & Flag.Hidden) && Math.abs(e.x - me.x) < 6 && Math.abs(e.y - me.y) < 4);
    if (!near) return false;
    const f = bot.combat.update(null, { engageR: 6 });
    if (!f.engaged && !f.dodging) return false;
    bot.stepFight(f, (dx, dy) => this.firm(s, me.x + Math.sign(dx) * 1.1, me.y + (bot.side ? 0.2 : Math.sign(dy) * 1.1)));
    return true;
  }

  private firm(s: Site, x: number, y: number): boolean {
    const { area, sim, side } = this.bot;
    const i = Math.floor(y) * area.w + Math.floor(x);
    const raw = s.cells?.filter((c) => c[0] === i) ?? [];
    if (raw.some((c) => c[1] === Tile.Hazard || c[1] === Tile.Pit || (side && c[1] === Tile.Empty))) return false;
    return side ? sim.solidAt(x, y) : !sim.solidAt(x, y);
  }

  private remember(): void {
    const p = this.bot.me();
    this.stillT = Math.hypot(p.x - this.last.x, p.y - this.last.y) < 0.02 ? this.stillT + 1 : 0;
    this.last = { x: p.x, y: p.y, t: this.bot.tick };
  }

  private jumped(): boolean {
    const p = this.bot.me();
    return Math.hypot(p.x - this.last.x, p.y - this.last.y) > 1.2 + (this.bot.tick - this.last.t) * 0.6;
  }

  private slip(s: Site, why: string): void {
    if (++this.slips > SLIPS) return this.again(s, this.tries.get(this.key(s))!, why);
    this.bot.say(`site ${s.id}: ${why}`);
    this.relocate(s);
  }

  private again(s: Site, t: SiteTry, why: string): void {
    t.tries++;
    this.slips = 0;
    t.note = why;
    this.bot.say(`site ${s.id}: ${why}`);
    this.relocate(s);
  }

  private relocate(s: Site): void {
    const p = this.bot.me();
    if (s.duel) {
      this.last = { x: p.x, y: p.y, t: this.bot.tick };
      return this.go(Math.max(0, s.plan.findIndex((q) => q.do === "strike")));
    }
    const lever = s.plan.findIndex((q) => q.do === "act" || q.do === "use");
    const pulled = lever >= 0 && s.plan[lever]!.do === "act" && this.thing(s.plan[lever]!.x, s.plan[lever]!.y, "switch")?.anim === "on";
    let best = -1;
    let bd = 1.7;
    const skip = (q: SiteStep, i: number) => q.do === "use" || q.do === "wait" || (lever >= 0 && !pulled && i > lever) || (pulled && i < lever);
    s.plan.forEach((q, i) => {
      if (skip(q, i)) return;
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d <= bd) (best = i), (bd = Math.max(0.6, d));
    });
    if (best < 0 && !this.bot.side) s.plan.forEach((q, i) => {
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (q.do === "go" && !skip(q, i) && (best < 0 || d < bd) && clearLine(p, q, (x, y) => this.firm(s, x, y))) (best = i), (bd = d);
    });
    best = Math.max(0, best);
    while (best > 0 && s.plan[best]!.do !== "go" && s.plan[best]!.do !== "jump_to") best--;
    this.go(best);
    this.last = { x: p.x, y: p.y, t: this.bot.tick };
  }

  private go(i: number): void {
    this.i = i;
    this.at = this.bot.tick;
    this.seenAway = false;
    this.pressT = -99;
    this.stillT = 0;
    const p = this.bot.me();
    this.from = { x: p.x, y: p.y };
  }

  private next(): void {
    this.go(this.i + 1);
    this.bot.headway();
  }

  private extra(): number {
    return this.hold && !this.off ? Button.Power : 0;
  }

  private send(f: InputFrame): void {
    this.bot.step({ ...f, buttons: f.buttons | this.extra() });
  }

  private wantedAt(s: Site, i: number): SiteStep | undefined {
    for (let k = i; k >= 0; k--) if (s.plan[k]!.do === "want") return s.plan[k];
    return undefined;
  }

  private act(s: Site, t: SiteTry): void {
    const bot = this.bot;
    if (bot.tick < this.pauseUntil) return this.send(NO_INPUT);
    const q = s.plan[this.i];
    if (!q) return this.walk(s.goal.x, s.goal.y, 0.1);
    if (this.off && (q.do === "want" || q.do === "use")) return this.next();
    if (this.slipped(s, q)) return;
    switch (q.do) {
      case "go":
        if (this.walkTo(q)) this.next();
        return;
      case "drop": {
        const p = bot.me();
        if (Math.abs(p.y - q.y) < 0.3 && p.flags & Flag.Grounded) return this.next();
        return this.send({ ...NO_INPUT, moveX: Math.abs(q.x - p.x) < 0.25 ? 0 : Math.max(-1, Math.min(1, (q.x - p.x - p.vx * 0.12) / 0.8)) });
      }
      case "jump_to":
        return this.hop(s, this.stone(q));
      case "want":
        if (!this.missed(s)) return this.want(q);
        this.go(this.i - 1);
        this.pressT = bot.tick;
        return;
      case "use":
        if (this.power.power === "recall" && Math.hypot(bot.me().x - this.from.x, bot.me().y - this.from.y) > 1) return this.next();
        if (this.power.ready && bot.tick - this.pressT > 12) return this.press();
        return this.send(NO_INPUT);
      case "act": {
        const e = this.thing(q.x, q.y, "switch");
        if (e?.anim === "on") return this.next();
        if (e && e.flags & Flag.Interactable && bot.tick - this.pressT > 20) {
          this.pressT = bot.tick;
          return this.send({ ...NO_INPUT, buttons: Button.Interact });
        }
        if (Math.abs(q.x - bot.me().x) > 0.5) return this.walk(q.x, q.y, 0.5);
        return this.send(NO_INPUT);
      }
      case "wait": {
        const e = this.thing(q.x, q.y, "span") ?? this.thing(q.x, q.y, "door") ?? this.shotAt(q);
        const up = !!e && (e.anim === "on" || e.anim === "tell" || e.anim === "closed" || e.kind === "projectile");
        const fresh = e?.variant === "door" || this.seenAway;
        if (up !== (q.state === 1)) this.seenAway = true;
        else if (fresh) {
          const seen = e?.variant === "span" ? SITE_TUNING.warn : 0;
          this.pauseUntil = bot.tick + Math.round((bot.human ? Math.max(0.1, bot.human.reactionFor(0.6) * 0.7 - seen) : 0.08) * 60);
          return this.next();
        }
        return this.send(NO_INPUT);
      }
      case "strike":
        return this.send(duelInput(bot, this.power, (b) => this.toggle(b)));
      default:
        return this.next();
    }
  }

  private shotAt(q: SiteStep, reach = 0.4): EntityView | undefined {
    return this.bot.state.entities.find((e) => e.kind === "projectile" && e.variant === "site_shot" && Math.abs(e.x - q.x) < reach && Math.abs(e.y - q.y) < 1);
  }

  private stone(q: SiteStep): { x: number; y: number } {
    const e = this.shotAt(q, 1.9);
    return e && e.flags & Flag.Stopped ? { x: e.x, y: e.y - e.h } : q;
  }

  private hop(s: Site, q: { x: number; y: number }): void {
    const bot = this.bot;
    const p = bot.me();
    if (Math.abs(p.y - q.y) < 0.15 && Math.abs(p.x - q.x) < 0.9) return this.next();
    if (!(p.flags & Flag.Grounded)) return this.send(NO_INPUT);
    const l = findLeap(bot, q.x, q.y, this.extra());
    if (!l) {
      if (bot.tick - this.at > 90) return this.slip(s, `no leap to ${q.x.toFixed(1)},${q.y.toFixed(1)}`);
      return this.walk(q.x, p.y, 1);
    }
    if (leap(bot, l, q.x, q.y, this.extra())) return this.next();
    if (bot.me().y > q.y + 0.5) this.slip(s, "missed a leap");
  }

  private thing(x: number, y: number, variant: string): EntityView | undefined {
    let best: EntityView | undefined;
    let bd = 1.5;
    for (const e of this.bot.state.entities) {
      if (e.kind !== "object" || e.variant !== variant) continue;
      const d = Math.max(0, Math.abs(e.x - x) - e.w / 2) + Math.max(0, Math.abs((this.bot.side ? e.y - e.h / 2 : e.y) - y) - e.h / 2);
      if (d < bd) (best = e), (bd = d);
    }
    return best;
  }

  private press(): void {
    this.pressT = this.bot.tick;
    this.send({ ...NO_INPUT, buttons: Button.Power });
  }

  private toggle(input: InputFrame): InputFrame {
    if (this.off) return input;
    const v = this.power;
    if (v.use === "tap" && v.ready && this.bot.tick - this.pressT > 14) {
      this.pressT = this.bot.tick;
      return { ...input, buttons: input.buttons | Button.Power };
    }
    if (v.use === "hold" && this.bot.tick - this.pressT > 14) {
      this.pressT = this.bot.tick;
      this.hold = !this.hold;
    }
    if (v.use === "land") return { ...input, buttons: input.buttons | (this.bot.tick % 30 < 8 ? Button.Jump : 0) };
    return input;
  }

  private get rest(): number {
    return this.power.twist === "reversed" ? 2 : 1;
  }

  private landed(): boolean {
    return !this.bot.side || (this.bot.me().flags & Flag.Grounded) !== 0;
  }

  private missed(s: Site): boolean {
    const w = s.plan[this.i - 1];
    if (w?.do !== "wait" || this.power.power !== "time_stop") return false;
    const e = this.thing(w.x, w.y, "span") ?? this.thing(w.x, w.y, "door");
    if (!e || e.anim === "on" || e.anim === "tell" || e.anim === "closed") return false;
    if (this.power.state === this.rest) return this.bot.tick >= this.pressT + PRESS_LAG;
    this.press();
    return true;
  }

  private want(q: SiteStep): void {
    const v = this.power;
    const lasts = v.use !== "beat" || (v.beatIn ?? 0) >= Math.min((q.seconds ?? 0.6) + (this.bot.human ? 0.25 : 0), (v.beatEvery ?? 9) - 0.15);
    if (v.state === q.state && lasts && this.landed()) return this.next();
    if (v.state === q.state && v.use !== "beat") return this.send(NO_INPUT);
    if (this.overran(q)) return this.walk(q.x, q.y, 0.2);
    this.turnTo(q.state!);
  }

  private overran(q: SiteStep): boolean {
    const p = this.bot.me();
    return !!this.bot.human && !this.bot.side && Math.hypot(q.x - p.x, q.y - p.y) > OVERRUN;
  }

  private turnTo(state: number): void {
    const v = this.power;
    switch (v.use) {
      case "tap":
        if ((v.ready || state === this.rest) && this.bot.tick - this.pressT > (this.bot.human ? PRESS_LAG : 14)) return this.press();
        break;
      case "hold":
        this.hold = state !== this.rest;
        break;
      case "land":
        if (this.landed() && this.bot.tick - this.pressT > 40) this.pressT = this.bot.tick;
        if (this.bot.tick - this.pressT < 5) return this.send({ ...NO_INPUT, buttons: Button.Jump });
        break;
      default:
        break;
    }
    this.send(NO_INPUT);
  }

  private slipped(s: Site, q: SiteStep): boolean {
    const v = this.power;
    if (this.off || v.power === "recall" || (v.use !== "tap" && v.use !== "hold") || q.do === "want" || q.do === "use" || !this.landed()) return false;
    const due = this.wantedAt(s, this.i)?.state ?? this.rest;
    if (v.state === due || (due !== this.rest && !v.ready)) return false;
    this.turnTo(due);
    return true;
  }

  private walkTo(q: SiteStep): boolean {
    const p = this.bot.me();
    const near = this.bot.side ? Math.abs(q.x - p.x) < 0.35 : Math.hypot(q.x - p.x, q.y - p.y) < 0.35;
    if (near && (!this.bot.side || p.flags & Flag.Grounded)) return true;
    const by = this.bot.side || !this.site ? q : around(this.bot, q, (x, y) => this.firm(this.site!, x, y));
    this.walk(by.x, by.y, by === q ? 0.35 : 0.1);
    return false;
  }

  private walk(x: number, y: number, r: number): void {
    const bot = this.bot;
    const p = bot.me();
    const dx = x - p.x;
    if (!bot.side) {
      const dy = y - p.y;
      const d = Math.hypot(dx, dy);
      const k = d < r ? 0 : Math.min(1, d / 0.5);
      return this.send({ ...NO_INPUT, moveX: (dx / (d || 1)) * k, moveY: (dy / (d || 1)) * k });
    }
    const moveX = Math.abs(dx) < r * 0.7 ? 0 : Math.sign(dx) * Math.min(1, Math.max(0.35, Math.abs(dx) / 0.9));
    const stuck = this.stillT > (bot.human ? HUMAN_STILL : 3) && moveX !== 0;
    const rising = !(p.flags & Flag.Grounded) && (bot.held & Button.Jump) !== 0;
    this.send({ ...NO_INPUT, moveX, buttons: stuck || rising ? Button.Jump : 0 });
  }

  wanted(): number {
    return (this.site && this.wantedAt(this.site, this.i)?.state) || 0;
  }
}
