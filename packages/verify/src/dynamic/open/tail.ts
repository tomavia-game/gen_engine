/**
 * Tailing (the `tail` objective, M1): keep the target in the band the HUD shows
 * (state.open.stealth: near, far and the target entity), as a person reading the tail
 * gauge would.
 *
 * - Too close (inside near plus a margin): stand still and let the target walk on.
 * - Otherwise: go toward where the target is, stopping at the middle of the band; on
 *   foot when the target walks, at the wheel when it drives (the body gets into a
 *   vehicle first).
 * - Before the target shows (another area, the stage's begin waiting), the guide leads
 *   to where it stands.
 *
 * Reads only what a player sees: the stealth view and the target entity's position.
 * The target moving on counts as progress for the softlock watch.
 */
import type { Objective } from "@gen/spec";
import type { OpenBot } from "./bot";
import type { Goal } from "./types";

/** Where the target was when the bot last marked progress, per bot. */
const marks = new WeakMap<OpenBot, { x: number; y: number }>();

export function tailGoal(bot: OpenBot, o: Objective): Goal | null {
  const st = bot.state;
  const sv = st.open?.stealth;
  const id = sv?.target;
  const e = id !== undefined ? st.entities.find((x) => x.id === id) : undefined;
  if (!sv || !e) return null;
  const me = bot.me();
  const near = sv.near ?? 5;
  const far = sv.far ?? 18;
  const drive = e.kind === "vehicle";
  const d = Math.hypot(e.x - me.x, e.y - me.y);
  const m = marks.get(bot);
  if (!m || Math.hypot(m.x - e.x, m.y - e.y) > 3) {
    marks.set(bot, { x: e.x, y: e.y });
    bot.progress();
  }
  const why = `tail ${o.ref} (${d.toFixed(1)} tiles, keep ${near.toFixed(0)} to ${far.toFixed(0)})`;
  if (d < near + (drive ? 3 : 1.5)) return { kind: "hold", area: st.areaId, x: me.x, y: me.y, why: `${why}: drop back` };
  const r = drive ? (near + far) / 2 : near + (far - near) * 0.35;
  return { kind: "go", area: st.areaId, x: e.x, y: e.y, r, why, feet: !drive, drive: drive || undefined };
}
