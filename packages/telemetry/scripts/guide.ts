import type { GameSpec, GuideView, Sim, SimState } from "@gen/spec";
import { Bot } from "@gen/verify/dynamic/bot";
import type { Task } from "@gen/verify/dynamic/types";

export interface GuidePoint {
  t: number;
  instruction: string;
  area: string;
  x: number;
  y: number;
}

export const guideKey = (g: GuideView | null): string => (g ? `${g.instruction}|${g.target?.label ?? ""}|${g.target?.entity ?? ""}` : "none");

function guidedTask(spec: GameSpec, st: SimState): Task | null {
  const g = st.guide;
  const me = st.entities.find((e) => e.id === st.player.entity);
  if (!g || !me) return null;
  const why = `guide: ${g.instruction}`;
  const t = g.target;
  const area = st.areaId;
  if (!t) return { kind: "hold", area, x: me.x, y: me.y, why };
  const e = t.entity !== undefined ? st.entities.find((x) => x.id === t.entity) : undefined;
  const at = e ? { area, x: e.x, y: e.y, why } : { area, x: t.x, y: t.y, why };
  switch (e?.kind) {
    case "npc": {
      const wanted = /^Buy (?:the |a |an )?(.+?) from /.exec(g.instruction)?.[1];
      const item = wanted ? spec.items.find((i) => i.name === wanted)?.id : undefined;
      return item ? { kind: "buy", npc: e.ref, item, ...at } : { kind: "talk", npc: e.ref, ...at };
    }
    case "boss": return { kind: "boss", ref: e.ref, ...at };
    case "enemy": return { kind: "hunt", refs: [e.ref], ...at };
    case "pickup": return { kind: "go", r: 0.4, ...at };
    case "object": {
      if (e.variant !== "pressure_plate") return { kind: "use", ref: e.ref, ...at };
      const blocks = st.entities.filter((b) => b.variant === "push_block").sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y));
      return blocks[0] && /^Push the block/.test(g.instruction)
        ? { kind: "push", area, plate: { x: e.x, y: e.y }, block: { x: blocks[0].x, y: blocks[0].y }, why }
        : { kind: "hold", ...at };
    }
    default: break;
  }
  if (t.label.startsWith("the way to ")) return { kind: "go", r: 0, exit: true, ...at };
  return { kind: "go", r: 1.5, ...at, y: spec.meta.view === "side" ? t.y + 0.5 : t.y };
}

export function followGuide(sim: Sim, spec: GameSpec, bot: Bot, done: () => boolean, seconds: number): { ok: boolean; reason: string } {
  bot.brain.choose = (_id, choices) => {
    const quoted = /choose "([^"]+)"/.exec(sim.state.guide?.instruction ?? "")?.[1];
    const named = quoted ? choices.findIndex((c) => c.enabled && c.text === quoted) : -1;
    return named >= 0 ? named : Math.max(0, choices.findIndex((c) => c.enabled));
  };
  const end = sim.state.tick + seconds * 60;
  while (sim.state.tick < end) {
    if (done()) return { ok: true, reason: "" };
    if (sim.state.mode === "won" || sim.state.mode === "lost") return { ok: done(), reason: `the game was ${sim.state.mode}` };
    const from = sim.state.tick;
    const task = sim.state.mode === "playing" ? guidedTask(spec, sim.state) : null;
    const key = guideKey(sim.state.guide);
    if (!task) bot.runUntil(() => done() || (sim.state.mode === "playing" && !!sim.state.guide), 3);
    else {
      if (task.kind === "buy") bot.brain.wantBuy = task.item;
      bot.runUntil(() => done() || guideKey(sim.state.guide) !== key, 3, task);
    }
    if (sim.state.tick === from) bot.runUntil(() => sim.state.tick > from, 1, { kind: "hold", area: sim.state.areaId, x: bot.me().x, y: bot.me().y, why: "wait" });
    if (sim.state.tick === from) return { ok: done(), reason: "the bot could not act" };
  }
  return { ok: done(), reason: "time ran out" };
}
