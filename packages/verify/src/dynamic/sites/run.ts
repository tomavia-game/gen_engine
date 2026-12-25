import { Button, Flag, NO_INPUT, type EntityView, type InputFrame, type PowerView, type Site, type SiteStep } from "@gen/spec";
import type { Bot } from "../bot";
import { duelInput } from "./duel";
import { findLeap, leap } from "./jump";

export interface SiteTry {
  id: string;
  kind: string;
  role: string;
  region: string;
  passed: boolean;
  tries: number;
  seconds: number;
  note: string;
}

const STEP_SECONDS = 14;
const GIVE_UP = 14;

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
  private pauseUntil = -1;
  off = false;

  constructor(private readonly bot: Bot) {}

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
    const bot = this.bot;
    const s = this.power ? this.current() : undefined;
    for (const [k, t] of this.tries) if (!t.passed && this.power?.passed?.includes(k)) {
      t.passed = true;
      bot.headway();
      bot.say(`site ${t.id} (${t.kind}) passed after ${t.tries} tries`);
    }
    if (!s) {
      this.site = undefined;
      this.hold = false;
      return false;
    }
    const key = this.key(s);
    const t = this.tries.get(key) ?? { id: s.id, kind: s.kind, role: s.role, region: bot.know.regionOf(bot.state.areaId), passed: false, tries: 1, seconds: 0, note: "" };
    this.tries.set(key, t);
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
    this.act(s, t);
    if (bot.tick === before) this.send(NO_INPUT);
    t.seconds += (bot.tick - before) / 60;
    this.remember();
    return true;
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

  private again(s: Site, t: SiteTry, why: string): void {
    t.tries++;
    t.note = why;
    this.bot.say(`site ${s.id}: ${why}`);
    this.relocate(s);
  }

  private relocate(s: Site): void {
    const p = this.bot.me();
    let best = 0;
    let bd = 1.7;
    s.plan.forEach((q, i) => {
      if (q.do === "use" || q.do === "wait") return;
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d <= bd) (best = i), (bd = Math.max(0.6, d));
    });
    const lever = s.plan.findIndex((q) => q.do === "act" || q.do === "use");
    if (lever >= 0) best = Math.min(best, lever);
    while (best > 0 && s.plan[best]!.do !== "go" && s.plan[best]!.do !== "jump_to") best--;
    this.go(best);
    this.last = { x: p.x, y: p.y, t: this.bot.tick };
  }

  private go(i: number): void {
    this.i = i;
    this.at = this.bot.tick;
    this.seenAway = false;
    this.pressT = -99;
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
    switch (q.do) {
      case "go":
        if (this.walkTo(q)) this.next();
        return;
      case "jump_to": {
        const p = bot.me();
        if (Math.abs(p.y - q.y) < 0.15 && Math.abs(p.x - q.x) < 1.2) return this.next();
        if (!(p.flags & Flag.Grounded)) return this.send(NO_INPUT);
        const l = findLeap(bot, q.x, q.y, this.extra());
        if (!l) {
          if (bot.tick - this.at > 90) return this.again(s, t, `no leap to ${q.x.toFixed(1)},${q.y.toFixed(1)}`);
          return this.walk(q.x, p.y, 1);
        }
        if (leap(bot, l, q.x, q.y, this.extra())) return this.next();
        if (bot.me().y > q.y + 0.5) this.again(s, t, "missed a leap");
        return;
      }
      case "want":
        return this.want(q);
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
        const e = this.thing(q.x, q.y, "span") ?? this.thing(q.x, q.y, "door");
        const up = !!e && (e.anim === "on" || e.anim === "tell" || e.anim === "closed");
        const fresh = e?.variant === "door" || this.seenAway;
        if (up !== (q.state === 1)) this.seenAway = true;
        else if (fresh) {
          this.pauseUntil = bot.tick + Math.round((bot.human ? bot.human.reactionFor(0.6) * 0.7 : 0.08) * 60);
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

  private want(q: SiteStep): void {
    const v = this.power;
    const me = this.bot.me();
    const landed = !this.bot.side || (me.flags & Flag.Grounded) !== 0;
    const lasts = v.use !== "beat" || (v.beatIn ?? 0) >= Math.min((q.seconds ?? 0.6) + (this.bot.human ? 0.25 : 0), (v.beatEvery ?? 9) - 0.15);
    if (v.state === q.state && lasts && landed) return this.next();
    if (v.state === q.state && v.use !== "beat") return this.send(NO_INPUT);
    const rest = v.twist === "reversed" ? 2 : 1;
    switch (v.use) {
      case "tap":
        if ((v.ready || q.state === rest) && this.bot.tick - this.pressT > 14) return this.press();
        break;
      case "hold":
        this.hold = q.state !== rest;
        break;
      case "land":
        if (landed && this.bot.tick - this.pressT > 40) this.pressT = this.bot.tick;
        if (this.bot.tick - this.pressT < 5) return this.send({ ...NO_INPUT, buttons: Button.Jump });
        break;
      default:
        break;
    }
    this.send(NO_INPUT);
  }

  private walkTo(q: SiteStep): boolean {
    const p = this.bot.me();
    const near = this.bot.side ? Math.abs(q.x - p.x) < 0.35 : Math.hypot(q.x - p.x, q.y - p.y) < 0.35;
    if (near && (!this.bot.side || p.flags & Flag.Grounded)) return true;
    this.walk(q.x, q.y, 0.35);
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
    const stuck = this.stillT > 3 && moveX !== 0;
    const rising = !(p.flags & Flag.Grounded) && (bot.held & Button.Jump) !== 0;
    this.send({ ...NO_INPUT, moveX, buttons: stuck || rising ? Button.Jump : 0 });
  }

  wanted(): number {
    return (this.site && this.wantedAt(this.site, this.i)?.state) || 0;
  }
}
