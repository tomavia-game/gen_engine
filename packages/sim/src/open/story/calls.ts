/**
 * Calls (action `call`): a phone or radio call from an NPC shows their name and the
 * text as written, for STORY.callBase plus STORY.callPerChar per character, without
 * stopping play. Calls queue (STORY.callGap between two) and wait while a dialogue, a
 * menu, an offer card or any other screen has the player's attention: the queue only
 * moves in mode "playing". The `call_dismiss` command takes the card down early.
 *
 * A call from someone unknown or dead is dropped. A call in a stage's begin actions is
 * heard once per stage: a retry (or begin actions run again because the player came
 * back to their area) does not repeat it.
 */
import { STORY, type Action, type CallView } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { questDef } from "../missions/data";
import { story, type QueuedCall } from "./data";

/** Is this NPC dead: a live entity of theirs is down, one of their spawns was killed for good, or they are also a boss and down? */
export function npcDead(g: Game, ref: string): boolean {
  // A boss who is also an NPC (a pre-fight call from the boss) is dead once his fight is won (issue #73).
  if (g.d.bossesDown.includes(ref)) return true;
  for (const e of g.d.state.entities as Entity[]) if (e.kind === "npc" && e.ref === ref && !e.gone && !e.alive) return true;
  for (const aid in g.world.areas) {
    const gone = g.d.areas[aid]?.gone;
    if (!gone?.length) continue;
    for (const sp of g.world.areas[aid]!.spawns) if (sp.kind === "npc" && sp.ref === ref && gone.includes(sp.uid)) return true;
  }
  return false;
}

/** "quest:stage:index" when this action object is one of the begin actions of an active quest's current stage. */
function beginKey(g: Game, a: Action): string {
  for (const q of g.d.quests) {
    if (q.state !== "active") continue;
    const i = questDef(g, q.id)?.stages[q.stage]?.begin?.indexOf(a) ?? -1;
    if (i >= 0) return `${q.id}:${q.stage}:${i}`;
  }
  return "";
}

/** The `call` action. */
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

/**
 * A mission just ended (called by the missions system on `quest_done`). Begin calls of its stages queued in
 * this same tick belong to stages that passed the tick they began, the last of them ending the mission: they
 * are dropped rather than played after the end (issue #73: a finale's pre-fight call rang after the boss
 * died and the mission was won). With the mission still on, such a call still introduces what comes next.
 */
export function dropBeginCalls(g: Game, quest: string): void {
  const d = story(g);
  const now = g.d.state.tick;
  const stale = (c: QueuedCall) => c.tick === now && !!c.stage && c.stage.slice(0, c.stage.lastIndexOf(":")) === quest;
  if (d.queue.some(stale)) d.queue = d.queue.filter((c) => !stale(c));
}

/** Seconds a call stays on screen. */
export const callSeconds = (text: string): number => STORY.callBase + STORY.callPerChar * text.length;

/** Per playing tick: the call on screen counts down; the next one waits for the gap. */
export function tickCalls(g: Game): void {
  const d = story(g);
  // Begin calls are remembered for the stage they belong to only.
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
    // Someone who died while their call waited does not ring.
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
