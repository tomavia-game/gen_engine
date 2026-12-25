import type { Action, DialogueNode, Objective } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { conditionsHold, runActions } from "./index";
import { openShop } from "./shop";
import { completeStage, tryDeliver, updateQuests } from "./quests";
import { releaseEnd } from "../modes";
import { mechGreet, type Greeting } from "../mechanics/systems";

export function interactNpc(g: Game, npc: Entity): void {
  const def = g.spec.npcs.find((n) => n.id === npc.ref);
  if (!def) return;
  npc.facing = g.player.x >= npc.x ? 1 : -1;
  const at = questStages(g);
  if (!g.d.talked.includes(npc.ref)) g.d.talked.push(npc.ref);
  tryDeliver(g, npc.ref);
  g.signal("interact", npc.ref, 0);
  if (g.d.state.mode !== "playing") return;
  const said = mechGreet(g, npc.ref);
  if (said && (said.refuses || !g.spec.dialogues.some((d) => d.id === def.dialogue))) greet(g, npc.ref, said, "");
  else if (def.dialogue && g.spec.dialogues.some((d) => d.id === def.dialogue)) startDialogue(g, def.dialogue, npc.ref, at, said);
  else if (def.shop.length) openShop(g, npc.ref);
  else g.emit({ t: "toast", text: `${def.name} has nothing to say.` });
  updateQuests(g);
}

function questStages(g: Game): Record<string, number> {
  const at: Record<string, number> = {};
  for (const q of g.d.quests) if (q.state === "active") at[q.id] = q.stage;
  return at;
}

const GREETING = "greeting";

function greet(g: Game, npc: string, said: Greeting, then: string): void {
  const s = g.d.state;
  s.mode = "dialogue";
  g.d.dialogue = { ...(then ? g.d.dialogue! : { id: GREETING, node: "", npc }), then, refused: said.refuses };
  s.dialogue = { id: g.d.dialogue.id, who: npc, name: speakerName(g, npc), text: said.text, emote: said.refuses ? "angry" : "neutral", choices: [] };
  g.emit({ t: "dialogue", state: then ? "node" : "open", id: g.d.dialogue.id });
}

export function startDialogue(g: Game, id: string, npc: string, at?: Record<string, number>, said?: Greeting): void {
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
  const snap = (wasOpen ? g.d.dialogue?.at : undefined) ?? at ?? questStages(g);
  g.d.dialogue = { id, node: "", npc: npc || g.d.dialogue?.npc || "", at: snap };
  if (!wasOpen) g.emit({ t: "dialogue", state: "open", id });
  if (said) greet(g, npc, said, start.node);
  else goTo(g, start.node);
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
  if (cur.id === "sign" || cur.id === GREETING) return endDialogue(g);
  if (cur.then) {
    const then = cur.then;
    delete cur.then;
    return goTo(g, then);
  }
  const node = nodeOf(g, cur.id, cur.node);
  if (!node) return g.d.state.dialogue?.choices.length ? undefined : endDialogue(g);
  if (node.choices.length) return;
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

const PLAYED: ReadonlySet<Objective["type"]> = new Set(["defeat", "survive", "defend", "clear"]);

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

export function endDialogue(g: Game): void {
  const cur = g.d.dialogue;
  const s = g.d.state;
  g.d.dialogue = null;
  s.dialogue = null;
  if (s.mode === "dialogue") s.mode = "playing";
  if (!cur) return;
  g.emit({ t: "dialogue", state: "close", id: cur.id });
  if (cur.id !== "sign" && cur.id !== GREETING) g.signal("dialogue_ended", cur.id, 0);
  releaseEnd(g);
  const npc = cur.npc && !cur.refused ? g.spec.npcs.find((n) => n.id === cur.npc) : undefined;
  if (npc?.shop.length && s.mode === "playing") openShop(g, npc.id);
}
