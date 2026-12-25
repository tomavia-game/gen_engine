import { Button, NO_INPUT, type BuiltWorld, type InputFrame, type Sim, type Site } from "@gen/spec";

export class SitePlay {
  private site: Site;
  private i = 0;
  private at = 0;
  private aim: Partial<InputFrame> = {};

  constructor(private sim: Sim, world: BuiltWorld, where: string) {
    const [area, id] = where.split("/") as [string, string], a = world.areas[area]!;
    this.site = a.sites!.find((s) => s.id === id)!;
    sim.inject({ area, pos: this.site.entry ?? this.site.goal } as Parameters<Sim["inject"]>[0]);
  }

  input(tick: number): InputFrame {
    const step = this.site.plan[this.i], { state } = this.sim, me = state.entities.find((e) => e.id === state.player.entity)!, side = state.camera && this.site.goal.y === (this.site.entry?.y ?? -1);
    if (state.mode === "title") return { ...NO_INPUT, ui: { type: "start" } };
    if (state.dialogue) return { ...NO_INPUT, ui: { type: "dialogue_advance" } };
    if (!step) return NO_INPUT;
    const next = () => ((this.i++), (this.at = tick), NO_INPUT);
    if (step.do === "go") {
      const dx = step.x - me.x, dy = step.y - me.y, d = side ? Math.abs(dx) : Math.hypot(dx, dy);
      if (d < 0.35 || tick - this.at > 400) return next();
      return { ...NO_INPUT, moveX: side ? Math.sign(dx) : dx / d, moveY: side ? 0 : dy / d };
    }
    if (step.do === "wait") return tick - this.at >= (step.seconds ?? 1) * 60 ? next() : { ...NO_INPUT, ...this.aim };
    if (step.do !== "aim_use" || !state.power) return next();
    if (!state.power.ready || tick - this.at < 14) return { ...NO_INPUT, ...this.aim };
    const swap = !!step.state && !!state.power.second && state.power.state !== step.state, x = swap ? me.x * 2 - step.x : step.x, y = swap ? step.y - 1 : step.y;
    this.aim = { aimX: x - me.x, aimY: y - (side ? me.y - me.h * 0.6 : me.y) };
    this.at = tick;
    if (!swap) this.i++;
    return { ...NO_INPUT, ...this.aim, buttons: Button.Power };
  }
}
