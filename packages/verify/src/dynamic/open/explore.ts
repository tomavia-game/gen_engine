import { Button, Flag, NO_INPUT, type InputFrame, type Objective } from "@gen/spec";
import type { OpenBot } from "./bot";
import type { Goal } from "./types";

const ARRIVE = 0.3;

export function exploreGoal(bot: OpenBot, o: Objective | null): Goal | null {
  const st = bot.state;
  const ex = st.open?.explore;
  if (!ex) return null;
  const me = bot.me();
  const raised = (me.flags & Flag.Raised) !== 0;
  const g = st.guide;
  const t = g?.target ?? null;
  const ins = g?.instruction ?? "";
  if (raised && ex.level === 0) return skill(bot, NO_INPUT, "wait for the move to finish");
  if (ex.prompt === "search" && o?.type === "discover" && o.ref === "secret") return skill(bot, { ...NO_INPUT, buttons: Button.Interact }, `search ${ex.what ?? ""}`);
  if (ex.level > 0) {
    if (!t || t.area !== st.areaId) return null;
    const d = Math.hypot(t.x - me.x, t.y - me.y);
    const collect = /^Pick up /.test(ins);
    if (d > (collect ? 0.1 : ARRIVE)) return skill(bot, toward(me.x, me.y, t.x, t.y), `on the roof: ${ins}`);
    if (/^(Jump across|Drop down)/.test(ins)) {
      const out = outward(bot, me.x, me.y);
      return skill(bot, { ...NO_INPUT, moveX: out[0], moveY: out[1], buttons: Button.Jump }, ins);
    }
    if (/^(Ride the zip line|Climb down)/.test(ins)) return skill(bot, { ...NO_INPUT, buttons: Button.Jump }, ins);
    if (/^(Search|Read) /.test(ins)) return skill(bot, { ...NO_INPUT, buttons: Button.Interact }, ins);
    return skill(bot, NO_INPUT, `on the roof: ${ins}`);
  }
  if (!t || t.area !== st.areaId) return null;
  const onExit = bot.area().exits.some((e) => t.x >= e.rect.x - 0.5 && t.x <= e.rect.x + e.rect.w + 0.5 && t.y >= e.rect.y - 0.5 && t.y <= e.rect.y + e.rect.h + 0.5);
  if (onExit || t.label.startsWith("the way to ")) return null;
  const d = Math.hypot(t.x - me.x, t.y - me.y);
  if (/^Climb .* up to the roof/.test(ins)) {
    if (d <= ARRIVE + 0.3 && ex.prompt === "climb") return skill(bot, { ...NO_INPUT, buttons: Button.Jump }, ins);
    if (d <= 1.2) return skill(bot, toward(me.x, me.y, t.x, t.y), ins);
    return { kind: "go", area: st.areaId, x: t.x, y: t.y, r: ARRIVE, why: `guide: ${ins}`, feet: true };
  }
  if (o?.type !== "discover") return null;
  if (/^Pick up /.test(ins)) {
    if (d <= 1.2) return skill(bot, toward(me.x, me.y, t.x, t.y), ins);
    return { kind: "go", area: st.areaId, x: t.x, y: t.y, r: 0.2, why: `guide: ${ins}`, feet: true };
  }
  if (/^(Search|Read) /.test(ins)) {
    if (d <= 1.4) return skill(bot, d <= ARRIVE ? NO_INPUT : toward(me.x, me.y, t.x, t.y), ins);
    return { kind: "go", area: st.areaId, x: t.x, y: t.y, r: 0.7, why: `guide: ${ins}`, feet: true };
  }
  return null;
}

function skill(bot: OpenBot, input: InputFrame, why: string): Goal {
  bot.step(input);
  return { kind: "skill", name: "explore", why };
}

function toward(x: number, y: number, tx: number, ty: number): InputFrame {
  const dx = tx - x, dy = ty - y;
  const n = Math.hypot(dx, dy);
  const s = n < 0.6 ? Math.max(0.35, n / 0.6) : 1;
  return n < 1e-6 ? NO_INPUT : { ...NO_INPUT, moveX: (dx / n) * s, moveY: (dy / n) * s };
}

function outward(bot: OpenBot, x: number, y: number): [number, number] {
  const b = bot.area().open?.buildings.find((v) => v.walkRoof && x >= v.rect.x && x < v.rect.x + v.rect.w && y >= v.rect.y && y < v.rect.y + v.rect.h);
  if (!b) return [0, 0];
  const r = b.rect;
  const opts: [number, number, number][] = [[x - r.x, -1, 0], [r.x + r.w - x, 1, 0], [y - r.y, 0, -1], [r.y + r.h - y, 0, 1]];
  opts.sort((a, z) => a[0] - z[0]);
  return [opts[0]![1], opts[0]![2]];
}
