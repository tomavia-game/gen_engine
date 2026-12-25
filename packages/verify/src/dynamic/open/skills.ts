import { Flag, NO_INPUT, type Objective } from "@gen/spec";
import type { OpenBot } from "./bot";
import type { Goal } from "./types";
import { fishable, tameGoal } from "./wild";
import { exploreGoal } from "./explore";
import { tailGoal } from "./tail";
import { defendGoal, shapeGoal } from "./shapes";

export function skillGoal(bot: OpenBot, quest: string, o: Objective): Goal | null {
  const st = bot.state;
  const qv = st.quests.find((q) => q.id === quest);
  const left = qv ? Math.max(1, qv.goal - qv.progress) : Math.max(1, o.n);
  const s = bot.survival;
  const ex = exploreGoal(bot, o);
  if (ex) return ex;
  const shaped = shapeGoal(bot, o) ?? defendGoal(bot, o);
  if (shaped) return shaped;
  const buying = bot.shopping.some((p) => st.areaId.startsWith("int_") && bot.body.know.placements(p.npc, "npc").some((pl) => pl.area === st.areaId));
  if (s && !buying && (o.type === "gather" || o.type === "craft" || o.type === "build" || (o.type === "collect" && s.have(o.ref) < Math.max(1, o.n)))) {
    const out = bot.wayOut();
    if (out) return { kind: "go", area: st.areaId, x: out.x, y: out.y, r: 0, why: `back outside to ${o.type} ${o.ref}`, exit: true };
  }
  switch (o.type) {
    case "escape": {
      if ((st.open?.wanted?.level ?? 0) > 0) return { kind: "escape", why: "lose the wanted level" };
      if (!o.ref || !bot.area().open) return null;
      const me = bot.me();
      const foes = st.entities.filter((e) => e.kind === "enemy" && e.hp > 0 && (e.flags & Flag.Hostile) !== 0 && Math.hypot(e.x - me.x, e.y - me.y) < 60);
      if (!foes.length) return null;
      let best: { x: number; y: number } | null = null;
      let bs = -Infinity;
      for (const poi of bot.area().open?.pois ?? []) {
        const d = poi.door ?? poi;
        const mine = Math.hypot(d.x - me.x, d.y - me.y);
        if (mine < 30 || mine > 140) continue;
        const theirs = Math.min(...foes.map((e) => Math.hypot(d.x - e.x, d.y - e.y)));
        const score = theirs - mine * 0.5 - (theirs < mine ? 100 : 0);
        if (score > bs) (bs = score), (best = { x: d.x, y: d.y });
      }
      if (!best) return null;
      return { kind: "go", area: st.areaId, x: best.x, y: best.y, r: 2, why: `get out of sight of ${o.ref}` };
    }
    case "chase": {
      const t = qv?.target?.entity;
      const me = bot.me();
      let e = t !== undefined ? st.entities.find((x) => x.id === t) : undefined;
      if (!e) {
        let bd = Infinity;
        for (const x of st.entities) {
          if (x.ref !== o.ref || x.hp <= 0) continue;
          const d = Math.hypot(x.x - me.x, x.y - me.y);
          if (d < bd) (bd = d), (e = x);
        }
      }
      return e ? { kind: "chase", area: st.areaId, entity: e.id, x: e.x, y: e.y, why: `chase ${o.ref}` } : null;
    }
    case "tail":
      return tailGoal(bot, o);
    case "gather": {
      if (!s) return null;
      return s.mineFor(o.ref, `gather ${o.ref} (${left} more)`, 0, new Set()) ?? null;
    }
    case "craft": {
      if (!s) return null;
      const rs = s.recipesFor(o.ref);
      if (!rs.length) return { kind: "stuck", why: `craft ${o.ref}`, note: `no known recipe makes ${o.ref}` };
      let first: Goal | null = null;
      for (const r of rs) {
        const g = s.make(r, Math.ceil(left / Math.max(1, r.n ?? 1)), `craft ${left} ${o.ref}`);
        if (!g || g.kind !== "stuck") return g;
        first ??= g;
      }
      return first;
    }
    case "build": {
      if (!s) return null;
      const ref = o.ref || anyBuildBlock(s);
      const b = s.blocks.get(ref);
      if (!b?.item) return { kind: "stuck", why: `build ${ref || "a block"}`, note: ref ? `block ${ref} has no item to place` : "no block can be placed" };
      if (s.have(b.item) < 1) return s.need(b.item, left, `build ${left} ${ref}`);
      const to = o.to ? bot.body.know.anchor(o.to)[0] : undefined;
      return s.placeGoal(b.item, `place ${ref} (${left} more)`, to && to.area === st.areaId ? to : undefined);
    }
    case "tame":
      return tameGoal(bot, o);
    case "collect": {
      if (!s || s.have(o.ref) >= Math.max(1, o.n)) return null;
      const made = s.recipeFor(o.ref) || [...s.blocks.values()].some((b) => b.drops?.some((d) => d.item === o.ref)) || (bot.spec.creatures ?? []).some((c) => c.kind !== "fish" && c.drops.some((d) => d.item === o.ref)) || fishable(bot, o.ref);
      return made ? s.need(o.ref, Math.max(1, o.n), `have ${o.n} ${o.ref}`) : null;
    }
    case "job": {
      const jv = st.open?.job;
      if (jv?.state === "offer" && (!o.ref || jv.job === o.ref)) {
        bot.step({ ...NO_INPUT, ui: { type: "job", job: jv.job } });
        return { kind: "skill", name: "job", why: `start ${jv.name}` };
      }
      return null;
    }
    case "buy": {
      const pv = st.open?.properties?.find((p) => p.id === o.ref);
      const money = st.open?.money ?? 0;
      if (pv && !pv.owned && pv.here && money >= pv.price) {
        bot.step({ ...NO_INPUT, ui: { type: "buy_property", property: pv.id } });
        return { kind: "skill", name: "buy", why: `buy ${pv.name}` };
      }
      const jv = st.open?.job;
      if (pv && !pv.owned && money < pv.price && jv?.state === "offer") {
        bot.step({ ...NO_INPUT, ui: { type: "job", job: jv.job } });
        return { kind: "skill", name: "job", why: `start ${jv.name} to earn for ${pv.name}` };
      }
      return null;
    }
    default:
      return null;
  }
}

function anyBuildBlock(s: NonNullable<OpenBot["survival"]>): string {
  const cands = [...s.blocks.values()].filter((b) => (b.kind === "built" || b.kind === "light" || b.kind === "station") && b.item);
  const held = cands.filter((b) => s.have(b.item) > 0).sort((a, z) => s.have(z.item) - s.have(a.item) || a.id.localeCompare(z.id));
  if (held[0]) return held[0].id;
  const cost = (b: (typeof cands)[number]) => {
    const r = s.recipeFor(b.item);
    if (!r) return Infinity;
    return r.inputs.reduce((n, i) => n + i.n, 0) / Math.max(1, r.n ?? 1) + (r.station ? 3 : 0) + (b.kind === "station" ? 10 : 0) + (b.object ? 5 : 0);
  };
  return cands.sort((a, z) => cost(a) - cost(z) || a.id.localeCompare(z.id))[0]?.id ?? "";
}
