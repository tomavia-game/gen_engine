import type { Objective } from "@gen/spec";
import type { OpenBot } from "./bot";
import type { Goal } from "./types";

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
  if (drive) {
    const mine = st.open?.vehicle ? st.entities.find((x) => x.id === st.open!.vehicle!.entity) : undefined;
    const closing = mine ? Math.max(0, Math.hypot(mine.vx, mine.vy) - Math.hypot(e.vx ?? 0, e.vy ?? 0)) : 0;
    const tsp = Math.hypot(e.vx ?? 0, e.vy ?? 0);
    const reversing = Math.cos(e.dir) * (e.vx ?? 0) + Math.sin(e.dir) * (e.vy ?? 0) < 0;
    if (d < near + 2 && (tsp < 1.5 || coming)) {
      const k = Math.max(0.001, d);
      const front = Math.cos(e.dir) * (me.x - e.x) + Math.sin(e.dir) * (me.y - e.y) > 0;
      if (front && !reversing) return { kind: "go", area: st.areaId, x: me.x, y: me.y, r: 3, why: `${why}: let it by`, drive: true, brake: true };
      return { kind: "go", area: st.areaId, x: me.x + ((me.x - e.x) / k) * 12, y: me.y + ((me.y - e.y) / k) * 12, r: 2, why: `${why}: back off`, drive: true };
    }
    if (bot.handled && mine && coming && tsp >= 1.5 && d < far) {
      const facing = Math.cos(mine.dir) * (e.x - me.x) + Math.sin(mine.dir) * (e.y - me.y) > 0;
      const long = bot.spec.vehicles?.find((v) => v.id === mine.ref)?.kind === "heavy";
      if (!facing || long) return { kind: "go", area: st.areaId, x: me.x, y: me.y, r: 3, why: `${why}: let it by`, drive: true, brake: true };
      const k = Math.max(0.001, d);
      return { kind: "go", area: st.areaId, x: me.x + ((me.x - e.x) / k) * 12, y: me.y + ((me.y - e.y) / k) * 12, r: 2, why: `${why}: turn round`, drive: true };
    }
    return { kind: "go", area: st.areaId, x: e.x, y: e.y, r: Math.min(far - 4, near + 5 + closing * 0.8), why, drive: true, brake: true };
  }
  if (d < near + 1.5) {
    if (!coming && d >= near) return { kind: "hold", area: st.areaId, x: me.x, y: me.y, why: `${why}: drop back` };
    const k = Math.max(0.001, d);
    return { kind: "go", area: st.areaId, x: me.x + ((me.x - e.x) / k) * 6, y: me.y + ((me.y - e.y) / k) * 6, r: 1, why: `${why}: back away`, feet: true };
  }
  return { kind: "go", area: st.areaId, x: e.x, y: e.y, r: near + (far - near) * 0.35, why, feet: true };
}
