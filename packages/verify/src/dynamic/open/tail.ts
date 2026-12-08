/**
 * Tailing (the `tail` objective, M1): keep the target in the band the HUD shows
 * (state.open.stealth: near, far and the target entity), as a person reading the tail
 * gauge would.
 *
 * - On foot, too close (inside near plus a margin): stand still and let the target walk
 *   on, or walk away when it comes this way. Otherwise walk toward it, stopping a third
 *   of the way into the band.
 * - At the wheel (the target drives; the body gets into a vehicle first): close in to a
 *   little over the near edge and coast there, so the car keeps pace rather than
 *   stopping and starting at the middle of the band; back away only when inside near.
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
  const coming = (e.vx ?? 0) * (me.x - e.x) + (e.vy ?? 0) * (me.y - e.y) > 0;
  // At the wheel: close in to a little over the near edge and brake inside that. A car coming this way (its
  // route leads back past the player) is let by: it only notices a car behind it, and backing a car away
  // takes longer than letting it pass.
  if (drive) {
    // Brake in time: the faster the bot closes in, the further out it starts holding back.
    const mine = st.open?.vehicle ? st.entities.find((x) => x.id === st.open!.vehicle!.entity) : undefined;
    const closing = mine ? Math.max(0, Math.hypot(mine.vx, mine.vy) - Math.hypot(e.vx ?? 0, e.vy ?? 0)) : 0;
    // The car close by and coming this way, stopped facing the bot, backing into it, or manoeuvring at a near
    // standstill (out of a dead end, turning at the place).
    const tsp = Math.hypot(e.vx ?? 0, e.vy ?? 0);
    const reversing = Math.cos(e.dir) * (e.vx ?? 0) + Math.sin(e.dir) * (e.vy ?? 0) < 0;
    if (d < near + 2 && (tsp < 1.5 || coming)) {
      const k = Math.max(0.001, d);
      // In front of its nose (it drives at the bot, or stopped there to give way): stop and let it by. The
      // car brakes for a car in its way and then pulls round it; one that moves keeps it braking, and backing
      // up the street ahead of it only leads it on. A car the bot waits beside does not take it for a tail.
      const front = Math.cos(e.dir) * (me.x - e.x) + Math.sin(e.dir) * (me.y - e.y) > 0;
      if (front && !reversing) return { kind: "go", area: st.areaId, x: me.x, y: me.y, r: 3, why: `${why}: let it by`, drive: true, brake: true };
      // Backing into the bot, or manoeuvring beside it: drive off a little way.
      return { kind: "go", area: st.areaId, x: me.x + ((me.x - e.x) / k) * 12, y: me.y + ((me.y - e.y) / k) * 12, r: 2, why: `${why}: back off`, drive: true };
    }
    return { kind: "go", area: st.areaId, x: e.x, y: e.y, r: Math.min(far - 4, near + 5 + closing * 0.8), why, drive: true, brake: true };
  }
  if (d < near + 1.5) {
    // Too close on foot. Walking away from the target opens the gap whether it walks off or comes this way
    // (its route can lead straight past the player); standing still only works when it walks away.
    if (!coming && d >= near) return { kind: "hold", area: st.areaId, x: me.x, y: me.y, why: `${why}: drop back` };
    const k = Math.max(0.001, d);
    return { kind: "go", area: st.areaId, x: me.x + ((me.x - e.x) / k) * 6, y: me.y + ((me.y - e.y) / k) * 6, r: 1, why: `${why}: back away`, feet: true };
  }
  return { kind: "go", area: st.areaId, x: e.x, y: e.y, r: near + (far - near) * 0.35, why, feet: true };
}
