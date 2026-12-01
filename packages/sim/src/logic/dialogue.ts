/**
 * Dialogue graphs: ordered conditional entry points, nodes with actions,
 * choices with conditions and actions. Runs in the "dialogue" mode; the UI
 * sends dialogue_advance / dialogue_choice (Jump, Attack or Interact also
 * advance a node without choices).
 */
import type { DialogueNode } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { conditionsHold, runActions } from "./index";
import { openShop } from "./shop";
import { tryDeliver, updateQuests } from "./quests";

export function interactNpc(g: Game, npc: Entity): void {
  const def = g.spec.npcs.find((n) => n.id === npc.ref);
  if (!def) return;
  npc.facing = g.player.x >= npc.x ? 1 : -1;
  if (!g.d.talked.includes(npc.ref)) g.d.talked.push(npc.ref);
  tryDeliver(g, npc.ref);
  g.signal("interact", npc.ref, 0);
  if (g.d.state.mode !== "playing") return;
  if (def.dialogue && g.spec.dialogues.some((d) => d.id === def.dialogue)) startDialogue(g, def.dialogue, npc.ref);
  else if (def.shop.length) openShop(g, npc.ref);
  else g.emit({ t: "toast", text: `${def.name} nods.` });
  updateQuests(g);
}

export function startDialogue(g: Game, id: string, npc: string): void {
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
  g.d.dialogue = { id, node: "", npc: npc || g.d.dialogue?.npc || "" };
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
  runActions(g, node.do);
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
  runActions(g, c.do);
  if (g.d.dialogue === cur) goTo(g, c.next);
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
  const npc = cur.npc ? g.spec.npcs.find((n) => n.id === cur.npc) : undefined;
  if (npc?.shop.length && s.mode === "playing") openShop(g, npc.id);
}
