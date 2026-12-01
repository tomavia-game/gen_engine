/**
 * Objectives where the guide has no single place to point, or where following it is
 * not enough to finish: the bot's own skills take over. Everything else follows the
 * guide (director.ts).
 *
 * - escape: lose the wanted level (drive.ts).
 * - chase: drive after the target, ram it and shoot it (chase.ts).
 * - gather: mine the nearest block that drops the item (a better tool first if needed).
 * - craft: plan the recipe tree and craft the remaining count.
 * - build: get the block items, then place them on the sparse grid around home (or the
 *   stage's `to` landmark).
 * - collect of something mined or crafted: make it.
 */
import type { Objective } from "@gen/spec";
import type { OpenBot } from "./bot";
import type { Goal } from "./types";

export function skillGoal(bot: OpenBot, quest: string, o: Objective): Goal | null {
  const st = bot.state;
  const qv = st.quests.find((q) => q.id === quest);
  const left = qv ? Math.max(1, qv.goal - qv.progress) : Math.max(1, o.n);
  const s = bot.survival;
  // Blocks, stations and building exist only in the open world: from inside a building or a special region
  // (the stage began there), go back outside first.
  if (s && (o.type === "gather" || o.type === "craft" || o.type === "build" || (o.type === "collect" && s.have(o.ref) < Math.max(1, o.n)))) {
    const out = bot.wayOut();
    if (out) return { kind: "go", area: st.areaId, x: out.x, y: out.y, r: 0, why: `back outside to ${o.type} ${o.ref}`, exit: true };
  }
  switch (o.type) {
    case "escape":
      if ((st.open?.wanted?.level ?? 0) > 0) return { kind: "escape", why: "lose the wanted level" };
      return null;
    case "chase": {
      // The target the quest marks (its live entity), else the nearest one of that kind in sight.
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
    case "gather": {
      if (!s) return null;
      return s.mineFor(o.ref, `gather ${o.ref} (${left} more)`, 0, new Set()) ?? null;
    }
    case "craft": {
      if (!s) return null;
      const r = s.recipeFor(o.ref);
      if (!r) return { kind: "stuck", why: `craft ${o.ref}`, note: `no known recipe makes ${o.ref}` };
      return s.make(r, Math.ceil(left / Math.max(1, r.n ?? 1)), `craft ${left} ${o.ref}`);
    }
    case "build": {
      if (!s) return null;
      const b = s.blocks.get(o.ref);
      if (!b?.item) return { kind: "stuck", why: `build ${o.ref}`, note: `block ${o.ref} has no item to place` };
      if (s.have(b.item) < 1) return s.need(b.item, left, `build ${left} ${o.ref}`);
      const to = o.to ? bot.body.know.anchor(o.to)[0] : undefined;
      return s.placeGoal(b.item, `place ${o.ref} (${left} more)`, to && to.area === st.areaId ? to : undefined);
    }
    case "collect": {
      if (!s || s.have(o.ref) >= Math.max(1, o.n)) return null;
      const made = s.recipeFor(o.ref) || [...s.blocks.values()].some((b) => b.drops?.some((d) => d.item === o.ref));
      return made ? s.need(o.ref, Math.max(1, o.n), `have ${o.n} ${o.ref}`) : null;
    }
    default:
      return null;
  }
}
