import { Button, Flag, LIFE, type NearbyView } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { interactNpc } from "../../logic/dialogue";
import { vdata } from "../vehicles/data";
import { isDriving } from "../vehicles/player";
import { canRob, pedState, rob, talkTo } from "./bystanders";
import { companionDef, dismiss, isCompanion, order, recruit, revive } from "./companions";
import { hasLife, life } from "./data";
import { EVENTS } from "./events";
import { npcName, pedCalled } from "./texts";

import { around } from "./scan";
export interface Act {
  id: string;
  label: string;
}

function recruitable(g: Game, npc: string): boolean {
  const c = companionDef(g, npc);
  if (!c || !c.after || isCompanion(g, npc) || life(g).comps.length >= 4) return false;
  return g.d.quests.find((q) => q.id === c.after)?.state === "done";
}

const hasTalk = (g: Game, npc: string): boolean => {
  const def = g.spec.npcs.find((n) => n.id === npc);
  return !!def && (!!def.dialogue || def.shop.length > 0);
};

export function actsFor(g: Game, e: Entity): Act[] {
  const out: Act[] = [];
  if (e.kind === "ped") {
    const ev = life(g).evt;
    const impl = ev ? EVENTS[ev.kind] : undefined;
    if (ev && impl?.acts && e.ai.lfEvt === ev.kind) out.push(...impl.acts(g, ev, e));
    const st = pedState(e);
    if (st === "fight" || st === "cower" || st === "call" || st === "rob") return out;
    if (g.spec.open?.life?.talk !== false) out.push({ id: "talk", label: `Talk to ${pedCalled(g, e.ref)}` });
    if (canRob(g, e) && !e.ai.lfEvt) out.push({ id: "rob", label: `Rob ${pedCalled(g, e.ref)}` });
    return out;
  }
  if (e.kind !== "npc") return out;
  const name = npcName(g, e.ref);
  const rec = life(g).comps.find((c) => c.npc === e.ref);
  if (rec) {
    if (rec.state === "down") return [{ id: "revive", label: `Help ${name} up` }];
    if (hasTalk(g, e.ref)) out.push({ id: "talk", label: `Talk to ${name}` });
    out.push(rec.state === "wait" ? { id: "follow", label: `Tell ${name} to follow you` } : { id: "wait", label: `Tell ${name} to wait here` });
    out.push({ id: "dismiss", label: `Part ways with ${name}` });
    return out;
  }
  if (recruitable(g, e.ref)) {
    if (hasTalk(g, e.ref)) out.push({ id: "talk", label: `Talk to ${name}` });
    out.push({ id: "recruit", label: `Ask ${name} to come along` });
  }
  return out;
}

export function findNearby(g: Game): Entity | null {
  if (!hasLife(g) || g.d.state.mode !== "playing" || !g.area.open) return null;
  const p = g.player;
  if (!p.alive || isDriving(g) || vdata(g).lock > 0) return null;
  const R = LIFE.talkReach;
  const fx = Math.cos(p.dir);
  const fy = Math.sin(p.dir);
  let best: Entity | null = null;
  let bd = Infinity;
  let blocker = Infinity;
  let npcTalk = false;
  for (const e of around(g, p.x, p.y, R + 2, [], true)) {
    if (e.gone || e === p) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (e.flags & Flag.Interactable) {
      if (e.kind === "npc") npcTalk = true;
      else blocker = Math.min(blocker, e.kind === "vehicle" ? d - Math.max(e.w, e.h) / 2 : 0);
    }
    if (d > R) continue;
    if (e.kind === "ped") {
      if (!e.alive) continue;
      if (d > 1 && ((e.x - p.x) * fx + (e.y - p.y) * fy) / d < 0.2) continue;
    } else if (e.kind === "npc") {
      if (!e.ai.lfComp && !recruitable(g, e.ref)) continue;
    } else continue;
    if (d < bd && actsFor(g, e).length) {
      bd = d;
      best = e;
    }
  }
  if (!best || blocker <= bd) return null;
  if (best.kind === "ped" && npcTalk) return null;
  return best;
}

export function nearbyView(g: Game): NearbyView | null {
  const e = findNearby(g);
  if (!e) return null;
  const acts = actsFor(g, e);
  if (!acts.length) return null;
  const name = e.kind === "npc" ? npcName(g, e.ref) : pedCalled(g, e.ref).replace(/^the /, "");
  return { entity: e.id, name: name.charAt(0).toUpperCase() + name.slice(1), acts };
}

export function doAct(g: Game, id: string): boolean {
  const e = findNearby(g);
  if (!e || !actsFor(g, e).some((a) => a.id === id)) return orderAll(g, id);
  if (e.kind === "ped") {
    const ev = life(g).evt;
    const impl = ev ? EVENTS[ev.kind] : undefined;
    if (id === "talk") talkTo(g, e);
    else if (id === "rob") rob(g, e);
    else if (ev && impl?.act) impl.act(g, ev, e, id);
    return true;
  }
  switch (id) {
    case "talk":
      interactNpc(g, e);
      break;
    case "recruit":
      recruit(g, e.ref);
      break;
    case "wait":
    case "follow":
      order(g, e.ref, id);
      break;
    case "dismiss":
      dismiss(g, e.ref);
      break;
    case "revive":
      revive(g, e.ref);
      break;
  }
  return true;
}

function orderAll(g: Game, id: string): boolean {
  if (id !== "follow" && id !== "wait" && id !== "dismiss") return false;
  if (!g.d.ow?.life) return false;
  const comps = life(g).comps.map((c) => c.npc);
  if (!comps.length) return false;
  if (id === "dismiss") dismiss(g, "");
  else for (const npc of comps) order(g, npc, id);
  return true;
}

export function interactPress(g: Game): void {
  const P = g.d.pl;
  if (!g.pressed(Button.Interact) || P.interactBuf <= 0) return;
  const e = findNearby(g);
  if (!e || (e.kind === "npc" && e.alive)) return;
  const acts = actsFor(g, e);
  if (!acts.length) return;
  P.interactBuf = 0;
  doAct(g, acts[0]!.id);
}
