/**
 * Chasing (docs/OPENWORLD.md, "Playtest bots": chase and ram or shoot), as a person
 * would play a chase objective:
 *
 * - Get a vehicle before the target runs (chase targets wait until the player comes
 *   within MISSION.chaseStart, so the bot boards on the way there).
 * - Far from the target: follow the roads to where it will be (its position plus its
 *   velocity times a short lead).
 * - Close: steer straight at it and ram, firing as well with a gun in hand (a drive-by:
 *   while driving the primary button fires the current gun). On a bike, which throws its
 *   rider in a crash, keep a little inside the gun's range behind the target and fire.
 * - A car is preferred over a bike when fetching a ride, and a faster ride over a slower one a few
 *   steps nearer (a person takes the sports car parked across the street, not the van beside them).
 * - A target that has not started running waits for the player to come near in a vehicle (or to
 *   hurt it): the bot fetches a ride first instead of starting the chase on foot.
 * - On foot and close (the vehicle was lost): shoot it, or hit it with the melee weapon.
 *
 * Reads only what a player sees: the target entity's position and velocity, the
 * player's weapons and the built world's roads.
 */
import { Button, NO_INPUT, RANGED_RANGE, t5, type EntityView, type InputFrame } from "@gen/spec";
import type { OpenBot } from "./bot";

/** Inside this distance (tiles) the bot steers straight at the target instead of along the roads. */
const RAM = 22;
/** On foot, shoot or swing at the target inside this distance; farther, fetch a vehicle. */
const ON_FOOT = 9;
/** How far (tiles) the bot walks to a ride while the target still waits for the player to come in a vehicle. */
const FAR_RIDE = 60;

export class Chaser {
  private lastId = -1;
  private lastHp = Infinity;

  constructor(readonly bot: OpenBot) {}

  /** Range of the gun in hand (0 for melee or nothing). */
  private gunRange(): number {
    const bot = this.bot;
    const id = bot.state.player.weapons.primary;
    const w = bot.spec.weapons.find((x) => x.id === id);
    if (!w || !w.kind.startsWith("ranged")) return 0;
    return t5(RANGED_RANGE, w.range) * 0.9;
  }

  /** One tick of the chase of this entity. Returns a reason to give up, else null. */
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
    // Damage dealt is headway too: a chase at matched speeds never closes the gap by much.
    if (e.id === this.lastId && e.hp < this.lastHp) bot.progress();
    this.lastId = e.id;
    this.lastHp = e.hp;
    if (bot.opts.debug && bot.tick % 120 === 0) {
      const v = bot.state.open?.vehicle ? bot.state.entities.find((x) => x.id === bot.state.open!.vehicle!.entity) : undefined;
      bot.say(`chase: ${d.toFixed(1)} tiles, target ${Math.hypot(e.vx, e.vy).toFixed(1)} t/s hp ${e.hp}, me ${v ? Math.hypot(v.vx, v.vy).toFixed(1) : "on foot"} t/s at ${v?.x.toFixed(1)},${v?.y.toFixed(1)} dir ${v?.dir.toFixed(2)} target at ${e.x.toFixed(1)},${e.y.toFixed(1)}, gun ${this.gunRange().toFixed(1)} route ${JSON.stringify(bot.driver.route?.points.slice(0, 4).map((q) => [Math.round(q.x), Math.round(q.y)]))}`);
    }
    if (!bot.driving()) {
      // A target still waiting at full health runs once the player is near in a vehicle or hurts it
      // (sim missions/objectives.ts): fetch a ride first, as a person would, rather than start the chase on foot.
      // While it waits, a ride further off is worth the walk: on foot the chase cannot be won.
      const waiting = e.hp >= e.maxHp && Math.hypot(e.vx, e.vy) < 0.5;
      const fetch = waiting ? FAR_RIDE : undefined;
      const ride = this.rideClearOfDoors(e.id, fetch);
      if (d < ON_FOOT && !(waiting && ride)) return this.onFoot(e, d);
      if (ride || (!waiting && bot.driver.candidate({ fast: true, not: e.id }))) {
        bot.driver.driveTo(tx, ty, 0, { stay: d < 40, full: true, noBike: true, fast: true, not: e.id, clear: true, ...(fetch ? { fetch } : {}) });
        return null;
      }
      // No ride at hand: go after it (the body takes a vehicle on the way when one is worth fetching).
      return bot.travel(tx, ty, ON_FOOT * 0.6, why, false);
    }
    const range = this.gunRange();
    // A bike throws its rider in a hard crash: with a gun it keeps behind and fires; without one it rams like a
    // car (a ram counts in a chase whatever the speed, sim missions/ram.ts, and matched speeds never throw).
    const bike = this.onBike() && range > 0;
    let input: InputFrame;
    if (d >= RAM) {
      // Far off, a wedged vehicle is left for another (or feet); close in, the bot stays at the wheel.
      const f = bot.driver.followInput(tx, ty, { stay: d < 40, full: true });
      if (!f) return null;
      input = f;
    }
    else if (bike) {
      // A bike throws its rider in a crash: keep in range behind the target and shoot.
      const gap = range > 0 ? range * 0.6 : 5;
      input = bot.driver.ramInput(tx, ty, d < gap ? 0.55 : 1);
    } else input = bot.driver.ramInput(tx, ty); // A car rams, and fires as well when there is a gun in hand.
    if (range > 0 && d < range) {
      input.aimX = e.x - p.x;
      input.aimY = e.y - p.y;
      if (bot.tick % 6 === 0) input.buttons |= Button.Attack;
    }
    bot.step(input);
    return null;
  }

  /**
   * A ride to fetch before the chase starts, standing clear of the area's doorways: a vehicle left on a doorway
   * (a retry puts one back where the stage began) takes the player indoors when they walk up to it.
   */
  private rideClearOfDoors(not: number, fetch?: number): boolean {
    return !!this.bot.driver.candidate({ fast: true, not, clear: true, ...(fetch ? { fetch } : {}) });
  }

  /** Riding a bike (rams throw the rider off). */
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
