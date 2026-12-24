import { Button, NO_INPUT, RANGED_RANGE, t5, type EntityView, type InputFrame } from "@gen/spec";
import type { OpenBot } from "./bot";

const RAM = 22;
const ON_FOOT = 9;
const FAR_RIDE = 60;

export class Chaser {
  private lastId = -1;
  private lastHp = Infinity;

  constructor(readonly bot: OpenBot) {}

  private gunRange(): number {
    const bot = this.bot;
    const id = bot.state.player.weapons.primary;
    const w = bot.spec.weapons.find((x) => x.id === id);
    if (!w || !w.kind.startsWith("ranged")) return 0;
    return t5(RANGED_RANGE, w.range) * 0.9;
  }

  step(id: number, why: string): string | null {
    const bot = this.bot;
    const e = bot.state.entities.find((x) => x.id === id);
    if (!e) {
      bot.idle();
      return null;
    }
    const p = bot.me();
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    const lead = Math.min(1.5, d / 20);
    const tx = e.x + e.vx * lead;
    const ty = e.y + e.vy * lead;
    bot.trackDistance(d);
    if (e.id === this.lastId && e.hp < this.lastHp) bot.progress();
    this.lastId = e.id;
    this.lastHp = e.hp;
    if (bot.opts.debug && bot.tick % 120 === 0) {
      const v = bot.state.open?.vehicle ? bot.state.entities.find((x) => x.id === bot.state.open!.vehicle!.entity) : undefined;
      bot.say(`chase: ${d.toFixed(1)} tiles, target ${Math.hypot(e.vx, e.vy).toFixed(1)} t/s hp ${e.hp}, me ${v ? Math.hypot(v.vx, v.vy).toFixed(1) : "on foot"} t/s at ${v?.x.toFixed(1)},${v?.y.toFixed(1)} dir ${v?.dir.toFixed(2)} target at ${e.x.toFixed(1)},${e.y.toFixed(1)}, gun ${this.gunRange().toFixed(1)} route ${JSON.stringify(bot.driver.route?.points.slice(0, 4).map((q) => [Math.round(q.x), Math.round(q.y)]))}`);
    }
    if (!bot.driving()) {
      const waiting = e.hp >= e.maxHp && Math.hypot(e.vx, e.vy) < 0.5;
      const fetch = waiting ? FAR_RIDE : undefined;
      const ride = this.rideClearOfDoors(e.id, fetch);
      if (d < ON_FOOT && !(waiting && ride)) return this.onFoot(e, d);
      if (ride || (!waiting && bot.driver.candidate({ fast: true, not: e.id }))) {
        bot.driver.driveTo(tx, ty, 0, { stay: d < 40, full: true, noBike: true, fast: true, not: e.id, clear: true, ...(fetch ? { fetch } : {}) });
        return null;
      }
      return bot.travel(tx, ty, ON_FOOT * 0.6, why, false);
    }
    const range = this.gunRange();
    const bike = this.onBike() && range > 0;
    let input: InputFrame;
    if (d >= RAM) {
      const f = bot.driver.followInput(tx, ty, { stay: d < 40, full: true });
      if (!f) return null;
      input = f;
    }
    else if (bike) {
      const gap = range > 0 ? range * 0.6 : 5;
      input = bot.driver.ramInput(tx, ty, d < gap ? 0.55 : 1);
    } else input = bot.driver.ramInput(tx, ty);
    if (range > 0 && d < range) {
      input.aimX = e.x - p.x;
      input.aimY = e.y - p.y;
      if (bot.tick % 6 === 0) input.buttons |= Button.Attack;
    }
    bot.step(input);
    return null;
  }

  private rideClearOfDoors(not: number, fetch?: number): boolean {
    return !!this.bot.driver.candidate({ fast: true, not, clear: true, ...(fetch ? { fetch } : {}) });
  }

  private onBike(): boolean {
    const ref = this.bot.state.open?.vehicle?.ref;
    return this.bot.spec.vehicles?.find((v) => v.id === ref)?.kind === "bike";
  }

  private onFoot(e: EntityView, d: number): string | null {
    const bot = this.bot;
    const p = bot.me();
    const range = this.gunRange();
    const reach = Math.max(1, bot.body.meleeReach() * 0.85) + Math.max(e.w, e.h) / 2;
    const input: InputFrame = { ...NO_INPUT, aimX: e.x - p.x, aimY: e.y - p.y };
    if (range > 0 ? d < range : d < reach) {
      if (bot.tick % 8 === 0) input.buttons = Button.Attack;
      bot.step(input);
      return null;
    }
    return bot.travel(e.x, e.y, Math.max(0.8, (range || reach) * 0.7), "close in on the target", true);
  }
}
