/**
 * The bot's exploration skill (X1, docs/FLESHOUT.md): `discover` stages, and any step
 * the guide routes over roofs. It reads only what a player sees: the guide line and
 * target, the exploration prompt (`state.open.explore`), the player's level, and the
 * buildings drawn on the map.
 *
 * - In the street it walks to the guide's target the usual way ("go"), closer than the
 *   default stop so the prompt appears, then presses the button the prompt names: jump
 *   at a ladder foot, interact at a stash or note; it walks onto collectibles.
 * - On a roof the street walker cannot help (roof tiles are solid on the street grid),
 *   so the skill steers straight at the target, which the guide keeps on this roof, and
 *   at it presses jump: at an edge facing out (a jump across or a drop), at a ladder top
 *   or a zip line's start.
 * - Mid-move (climbing, jumping, riding) it waits.
 */
import { Button, Flag, NO_INPUT, type InputFrame, type Objective } from "@gen/spec";
import type { OpenBot } from "./bot";
import type { Goal } from "./types";

const ARRIVE = 0.3;

/** A goal for a discover stage, or for any stage while the bot is up on a roof; null to let the guide lead. */
export function exploreGoal(bot: OpenBot, o: Objective | null): Goal | null {
  const st = bot.state;
  const ex = st.open?.explore;
  if (!ex) return null;
  const me = bot.me();
  const raised = (me.flags & Flag.Raised) !== 0;
  const g = st.guide;
  const t = g?.target ?? null;
  const ins = g?.instruction ?? "";
  // Mid-move with no prompt and no level change yet: let it finish.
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
  // On the way through a door (the find is inside a building): the guide's own walk onto the exit.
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
  // Slow down for the last bit so it does not overshoot onto the parapet.
  const s = n < 0.6 ? Math.max(0.35, n / 0.6) : 1;
  return n < 1e-6 ? NO_INPUT : { ...NO_INPUT, moveX: (dx / n) * s, moveY: (dy / n) * s };
}

/** Unit step from the roof under (x, y) to its nearest edge. */
function outward(bot: OpenBot, x: number, y: number): [number, number] {
  const b = bot.area().open?.buildings.find((v) => v.walkRoof && x >= v.rect.x && x < v.rect.x + v.rect.w && y >= v.rect.y && y < v.rect.y + v.rect.h);
  if (!b) return [0, 0];
  const r = b.rect;
  const opts: [number, number, number][] = [[x - r.x, -1, 0], [r.x + r.w - x, 1, 0], [y - r.y, 0, -1], [r.y + r.h - y, 0, 1]];
  opts.sort((a, z) => a[0] - z[0]);
  return [opts[0]![1], opts[0]![2]];
}
