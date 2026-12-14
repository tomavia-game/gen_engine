/**
 * Dialogue graphs: ordered conditional entry points, nodes with actions,
 * choices with conditions and actions. Runs in the "dialogue" mode; the UI
 * sends dialogue_advance / dialogue_choice (Jump, Attack or Interact also
 * advance a node without choices).
 */
import type { Action, DialogueNode, Objective } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { conditionsHold, runActions } from "./index";
import { openShop } from "./shop";
import { completeStage, tryDeliver, updateQuests } from "./quests";
import { releaseEnd } from "../modes";

export function interactNpc(g: Game, npc: Entity): void {
  const def = g.spec.npcs.find((n) => n.id === npc.ref);
  if (!def) return;
  npc.facing = g.player.x >= npc.x ? 1 : -1;
  // Taken before talking to them or handing anything over can pass a stage.
  const at = questStages(g);
  if (!g.d.talked.includes(npc.ref)) g.d.talked.push(npc.ref);
  tryDeliver(g, npc.ref);
  g.signal("interact", npc.ref, 0);
  if (g.d.state.mode !== "playing") return;
  if (def.dialogue && g.spec.dialogues.some((d) => d.id === def.dialogue)) startDialogue(g, def.dialogue, npc.ref, at);
  else if (def.shop.length) openShop(g, npc.ref);
  else g.emit({ t: "toast", text: `${def.name} nods.` });
  updateQuests(g);
}

/** Stage index of every active quest (the snapshot a conversation keeps). */
function questStages(g: Game): Record<string, number> {
  const at: Record<string, number> = {};
  for (const q of g.d.quests) if (q.state === "active") at[q.id] = q.stage;
  return at;
}

export function startDialogue(g: Game, id: string, npc: string, at?: Record<string, number>): void {
  const dlg = g.spec.dialogues.find((d) => d.id === id);
  if (!dlg) {
    g.warnOnce(`dlg:${id}`, `unknown dialogue "${id}"`);
    return;
  }
  const s = g.d.state;
  if (s.mode !== "playing" && s.mode !== "dialogue") return;
  const start = dlg.starts.find((st) => conditionsHold(g, st.if)) ?? dlg.starts[dlg.starts.length - 1]!;
  const wasOpen = s.mode === "dialogue";
  s.mode = "dialogue";
  // A conversation that leads into another (start_dialogue) is still one conversation.
  const snap = (wasOpen ? g.d.dialogue?.at : undefined) ?? at ?? questStages(g);
  g.d.dialogue = { id, node: "", npc: npc || g.d.dialogue?.npc || "", at: snap };
  if (!wasOpen) g.emit({ t: "dialogue", state: "open", id });
  goTo(g, start.node);
}

function nodeOf(g: Game, id: string, node: string): DialogueNode | undefined {
  return g.spec.dialogues.find((d) => d.id === id)?.nodes.find((n) => n.id === node);
}

function speakerName(g: Game, who: string): string {
  if (who === "player") return g.spec.player.name;
  if (who === "narrator") return "";
  return g.spec.npcs.find((n) => n.id === who)?.name ?? who;
}

function goTo(g: Game, nodeId: string): void {
  const cur = g.d.dialogue;
  if (!cur) return;
  if (nodeId === "end" || !nodeId) return endDialogue(g);
  const node = nodeOf(g, cur.id, nodeId);
  if (!node) {
    g.warnOnce(`dlgnode:${cur.id}:${nodeId}`, `dialogue "${cur.id}" has no node "${nodeId}"; ending`);
    return endDialogue(g);
  }
  cur.node = nodeId;
  const s = g.d.state;
  s.dialogue = {
    id: cur.id, who: node.who, name: speakerName(g, node.who), text: node.text, emote: node.emote,
    choices: node.choices.map((c) => ({ text: c.text, enabled: conditionsHold(g, c.if) })),
  };
  g.emit({ t: "dialogue", state: "node", id: cur.id });
  runConversationActions(g, cur.at, node.do);
}

export function advanceDialogue(g: Game): void {
  const cur = g.d.dialogue;
  if (!cur) {
    endDialogue(g);
    return;
  }
  if (cur.id === "sign") return endDialogue(g);
  const node = nodeOf(g, cur.id, cur.node);
  if (!node) return endDialogue(g);
  if (node.choices.length) return; // a choice is required
  goTo(g, node.next);
}

export function chooseDialogue(g: Game, index: number): void {
  const cur = g.d.dialogue;
  if (!cur) return;
  const node = nodeOf(g, cur.id, cur.node);
  const c = node?.choices[index];
  if (!c || !conditionsHold(g, c.if)) return;
  runConversationActions(g, cur.at, c.do);
  if (g.d.dialogue === cur) goTo(g, c.next);
}

/** Stages a player must play; a conversation never completes one. */
const PLAYED: ReadonlySet<Objective["type"]> = new Set(["defeat", "survive", "defend", "clear"]);

/**
 * Run a node's or a choice's actions. An advance_quest here belongs to the stage that was
 * current when the conversation opened (`at`; a quest started during the conversation began
 * at stage 0): once that stage has passed, by its own objective (talking to the person a talk
 * stage names) or by an earlier action, the action is spent, so one conversation passes a stage
 * once. It never completes a stage that must be played. Actions fired by rules, stage `then`
 * lists and rewards go through runActions unchanged.
 */
function runConversationActions(g: Game, at: Record<string, number> | undefined, actions: readonly Action[]): void {
  for (const a of actions) {
    if (a.do !== "advance_quest") {
      runActions(g, [a]);
      continue;
    }
    const q = g.d.quests.find((x) => x.id === a.ref);
    if (!q || q.state !== "active") continue;
    if (at && q.stage !== (at[a.ref] ?? 0)) continue;
    const o = g.spec.quests.find((x) => x.id === a.ref)?.stages[q.stage]?.objective;
    if (o && PLAYED.has(o.type)) continue;
    completeStage(g, a.ref);
  }
}

function endDialogue(g: Game): void {
  const cur = g.d.dialogue;
  const s = g.d.state;
  g.d.dialogue = null;
  s.dialogue = null;
  if (s.mode === "dialogue") s.mode = "playing";
  if (!cur) return;
  g.emit({ t: "dialogue", state: "close", id: cur.id });
  if (cur.id !== "sign") g.signal("dialogue_ended", cur.id, 0);
  // An ending held while this conversation was open (#155) happens now, before any shop opens.
  releaseEnd(g);
  const npc = cur.npc ? g.spec.npcs.find((n) => n.id === cur.npc) : undefined;
  if (npc?.shop.length && s.mode === "playing") openShop(g, npc.id);
}
