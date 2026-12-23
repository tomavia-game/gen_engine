import { STORY, type Action, type CallView } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { questDef } from "../missions/data";
import { story, type QueuedCall } from "./data";

export function npcDead(g: Game, ref: string): boolean {
  if (g.d.bossesDown.includes(ref)) return true;
  for (const e of g.d.state.entities as Entity[]) if (e.kind === "npc" && e.ref === ref && !e.gone && !e.alive) return true;
  for (const aid in g.world.areas) {
    const gone = g.d.areas[aid]?.gone;
    if (!gone?.length) continue;
    for (const sp of g.world.areas[aid]!.spawns) if (sp.kind === "npc" && sp.ref === ref && gone.includes(sp.uid)) return true;
  }
  return false;
}

function beginKey(g: Game, a: Action): string {
  for (const q of g.d.quests) {
    if (q.state !== "active") continue;
    const i = questDef(g, q.id)?.stages[q.stage]?.begin?.indexOf(a) ?? -1;
    if (i >= 0) return `${q.id}:${q.stage}:${i}`;
  }
  return "";
}

export function callAction(g: Game, a: Action): void {
  if (!g.spec.open || !a.text) return;
  const npc = g.spec.npcs.find((n) => n.id === a.ref);
  if (!npc || npcDead(g, a.ref)) return;
  const d = story(g);
  const key = beginKey(g, a);
  if (key) {
    if (d.heard.includes(key)) return;
    d.heard.push(key);
  }
  d.queue.push({ from: npc.id, name: npc.name, text: a.text, ...(key ? { stage: key.slice(0, key.lastIndexOf(":")), tick: g.d.state.tick } : {}) });
  while (d.queue.length > STORY.callQueue) d.queue.shift();
}

export function dropBeginCalls(g: Game, quest: string): void {
  const d = story(g);
  const now = g.d.state.tick;
  const stale = (c: QueuedCall) => c.tick === now && !!c.stage && c.stage.slice(0, c.stage.lastIndexOf(":")) === quest;
  if (d.queue.some(stale)) d.queue = d.queue.filter((c) => !stale(c));
}

export const callSeconds = (text: string): number => STORY.callBase + STORY.callPerChar * text.length;

export function tickCalls(g: Game): void {
  const d = story(g);
  if (d.heard.length) {
    d.heard = d.heard.filter((k) => {
      const [quest, stage] = k.split(":");
      const q = g.d.quests.find((x) => x.id === quest);
      return q?.state === "active" && String(q.stage) === stage;
    });
  }
  if (d.call) {
    d.call.t -= g.dt;
    if (d.call.t <= 0) {
      d.call = null;
      d.gap = STORY.callGap;
    }
    return;
  }
  if (d.gap > 0) {
    d.gap -= g.dt;
    return;
  }
  while (d.queue.length) {
    const next = d.queue.shift()!;
    if (npcDead(g, next.from)) continue;
    d.call = { ...next, t: callSeconds(next.text) };
    g.emit({ t: "call", from: next.from, name: next.name, text: next.text });
    return;
  }
}

export function dismissCall(g: Game): void {
  const d = story(g);
  if (!d.call) return;
  d.call = null;
  d.gap = STORY.callGap;
}

export function callView(g: Game): CallView | null {
  const c = story(g).call;
  return c ? { from: c.from, name: c.name, text: c.text, t: Math.max(0, Math.round(c.t * 10) / 10) } : null;
}
