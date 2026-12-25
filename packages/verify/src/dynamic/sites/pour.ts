import { Button, Flag, NO_INPUT, type InputFrame, type Site, type SiteStep } from "@gen/spec";
import type { Bot } from "../bot";
import { fleeStuff } from "../stuff";
import type { Task } from "../types";
import type { SiteTry } from "./run";

const STEP_SECONDS = 14;
const LAST_SECONDS = 16;
const REGROW = 9;
const STREAM = 40;
const GIVE_UP = 8;
const LOOKS = 36;

export class PourRunner {
  task: Task | null = null;
  private site: Site | undefined;
  private i = 0;
  private at = 0;
  private back = 0;
  private rested = 0;
  private sent: { uses: number; swap: boolean } | null = null;
  private last = { x: 0, y: 0, t: 0 };

  constructor(private readonly bot: Bot, private readonly off: () => boolean) {}

  leave(): void {
    if (!this.site) return;
    this.site = undefined;
    this.task = null;
    this.bot.headway();
  }

  play(s: Site, t: SiteTry): boolean {
    const { bot } = this;
    const key = bot.tick;
    if (this.site !== s) {
      this.site = s;
      this.back = 0;
      this.go(0);
      bot.say(`site ${s.id} (${s.kind}) begins`);
    } else {
      t.seconds += (key - this.last.t) / 60;
      if (this.jumped()) this.again(s, t, "put back", 1);
    }
    this.mark();
    if (t.tries > GIVE_UP) return (this.task = null), false;
    if (this.back) return this.goBack(s);
    const step = s.plan[this.i];
    if (!step) return this.walk(s, s.goal.x, s.goal.y, 0.6);
    const last = this.i === s.plan.length - 1;
    if (step.do === "go" && bot.tick - this.at > (last ? LAST_SECONDS : STEP_SECONDS) * 60) {
      this.again(s, t, `step ${this.i} could not reach ${step.x.toFixed(1)},${step.y.toFixed(1)}: ${bot.navNote}`, REGROW);
      return this.goBack(s);
    }
    return this.act(s, step, last);
  }

  private act(s: Site, step: SiteStep, last: boolean): boolean {
    const { bot } = this;
    if (step.do === "go") {
      if (!last && this.settled(step.x, step.y, 0.35)) return this.next();
      return this.walk(s, step.x, step.y, last ? 0.6 : 0.25);
    }
    this.task = null;
    if (this.off()) return this.next();
    if (step.do === "wait") {
      if (bot.tick - this.at >= (step.seconds ?? 1) * 60) return this.next();
      return this.idle();
    }
    if (step.do !== "aim_use") return this.next();
    const v = bot.state.power!;
    if (this.sent) {
      const { uses, swap } = this.sent;
      if (bot.sites!.uses > uses) {
        this.sent = null;
        this.at = bot.tick;
        return swap || this.next();
      }
      if (bot.tick - this.at < LOOKS) return this.idle(this.aimAt(swap ? this.away(step) : step));
      this.sent = null;
    }
    if (!v.ready || bot.tick - this.at < 12) return this.idle();
    const swap = !!step.state && v.second?.power === "pour" && v.state !== step.state;
    this.press(swap ? this.away(step) : step, swap);
    return true;
  }

  private away(step: SiteStep): { x: number; y: number } {
    return { x: this.bot.me().x * 2 - step.x, y: step.y - 1 };
  }

  private idle(aim: Partial<InputFrame> = {}): boolean {
    this.bot.step(fleeStuff(this.bot) ?? { ...NO_INPUT, ...aim });
    return true;
  }

  private aimAt(to: { x: number; y: number }): Partial<InputFrame> {
    const me = this.bot.me();
    return { aimX: to.x - me.x, aimY: to.y - (this.bot.side ? me.y - me.h * 0.6 : me.y) };
  }

  private press(to: { x: number; y: number }, swap: boolean): void {
    const { bot } = this;
    this.sent = { uses: bot.sites!.uses, swap };
    const aim = this.aimAt(to);
    const ticks = bot.state.power!.use === "hold" ? STREAM : 1;
    for (let k = 0; k < ticks; k++) bot.step({ ...NO_INPUT, ...aim, buttons: Button.Power });
    bot.step({ ...NO_INPUT, ...aim });
    this.at = bot.tick;
  }

  private walk(s: Site, x: number, y: number, r: number): boolean {
    const was = this.task;
    if (!was || was.kind !== "go" || was.x !== x || was.y !== y) {
      this.task = { kind: "go", area: this.bot.state.areaId, x, y, r, why: `site ${s.id}` };
      this.bot.headway();
    }
    return false;
  }

  private goBack(s: Site): boolean {
    const { bot } = this;
    const from = s.entry ?? s.goal;
    if (!this.rested && !this.settled(from.x, from.y, 0.6) && bot.tick - this.at < STEP_SECONDS * 60) return this.walk(s, from.x, from.y, 0.4);
    this.task = null;
    this.rested ||= bot.tick;
    if (bot.tick - this.rested < this.back * 60) return this.idle();
    this.back = 0;
    this.go(0);
    return true;
  }

  private again(s: Site, t: SiteTry, why: string, rest: number): void {
    t.tries++;
    t.note = why;
    this.bot.say(`site ${s.id}: ${why}`);
    this.back = rest;
    this.rested = 0;
    this.at = this.bot.tick;
  }

  private go(i: number): void {
    this.sent = null;
    this.i = i;
    this.at = this.bot.tick;
    this.rested = 0;
  }

  private next(): boolean {
    this.go(this.i + 1);
    this.task = null;
    this.bot.headway();
    return true;
  }

  private settled(x: number, y: number, r: number): boolean {
    const me = this.bot.me();
    return Math.abs(me.x - x) < r && Math.abs(me.y - y) < (this.bot.side ? 0.6 : r) && (!this.bot.side || (me.flags & Flag.Grounded) !== 0);
  }

  private mark(): void {
    const me = this.bot.me();
    this.last = { x: me.x, y: me.y, t: this.bot.tick };
  }

  private jumped(): boolean {
    const me = this.bot.me();
    return Math.hypot(me.x - this.last.x, me.y - this.last.y) > 1.2 + (this.bot.tick - this.last.t) * 0.6;
  }
}
