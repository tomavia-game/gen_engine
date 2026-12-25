import { REGARD, regardOf } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { giveItem } from "../logic/items";
import { ACTION_IMPLS } from "../logic";
import { spawnNpc } from "../spawn";
import { data, isGone, npcOf, person } from "./state";

type GiftKind = "item" | "way" | "stand" | "";

export function giftKind(g: Game, npc: string): GiftKind {
  const ref = npcOf(g, npc)?.memory?.gift;
  if (!ref) return "";
  if (g.spec.items.some((i) => i.id === ref)) return "item";
  if (g.spec.objects.some((o) => o.id === ref)) return "way";
  return g.spec.bosses.some((b) => b.id === ref) || g.spec.regions.some((r) => r.id === ref) ? "stand" : "";
}

export const GIFT_LINES: Record<Exclude<GiftKind, "">, string> = {
  item: "I kept this for you. Take it.",
  way: "I opened the way for you.",
  stand: "When you fight, I will be there.",
};

export function giftDue(g: Game, npc: string): GiftKind {
  const p = person(g, npc);
  return !p.gift && regardOf(p.n) === "loyal" ? giftKind(g, npc) : "";
}

export function giveGift(g: Game, npc: string): void {
  const kind = giftDue(g, npc);
  if (!kind) return;
  const ref = npcOf(g, npc)!.memory!.gift;
  person(g, npc).gift = kind === "stand" ? "stands" : "given";
  if (kind === "item") giveItem(g, ref, 1);
  else if (kind === "way") ACTION_IMPLS.open!(g, { do: "open", ref, n: 0, at: "", text: "" });
}

export function partingGift(g: Game): void {
  if (g.d.state.mode !== "playing") return;
  const people = data(g).people;
  for (const id in people) {
    const met = people[id]!.met;
    if (met === undefined || g.d.playTime - met > REGARD.partingSeconds) continue;
    const kind = giftDue(g, id);
    if (!kind) continue;
    giveGift(g, id);
    g.emit({ t: "toast", text: `${npcOf(g, id)!.name}: ${GIFT_LINES[kind]}` });
  }
}

const STANDS = "stands:";

function placeBeside(g: Game): { x: number; y: number } {
  const p = g.player;
  for (const dx of [-REGARD.standBehind, REGARD.standBehind, -1, 1]) {
    const x = p.x + dx;
    const feet = Math.floor(g.side ? p.y - 0.01 : p.y);
    if (!g.grid.blocked(Math.floor(x), feet, 0) && (!g.side || g.grid.blocked(Math.floor(x), feet + 1, 0))) return { x, y: p.y };
  }
  return { x: p.x, y: p.y };
}

export function standBy(g: Game): void {
  const boss = g.d.state.boss;
  if (!boss) return;
  const people = data(g).people;
  for (const id in people) {
    const p = people[id]!;
    if (p.gift !== "stands" || isGone(g, id)) continue;
    const ref = npcOf(g, id)?.memory?.gift;
    if (ref !== boss.ref && ref !== g.area.regionId) continue;
    const list = g.d.state.entities as Entity[];
    if (!list.some((e) => e.kind === "npc" && e.ref === id && !e.gone)) {
      const at = placeBeside(g);
      const e = spawnNpc(g, id, at.x, at.y);
      if (e) e.uid = `${STANDS}${id}`;
      g.emit({ t: "toast", text: `${npcOf(g, id)!.name} came to help you.` });
    }
    const me = g.player;
    if (!me.alive || me.hp >= (me.maxHp * REGARD.standBelowPct) / 100) continue;
    p.gift = "stood";
    ACTION_IMPLS.heal!(g, { do: "heal", ref: "", n: REGARD.standHealPct, at: "", text: "" });
    g.emit({ t: "toast", text: `${npcOf(g, id)!.name} patched you up.` });
  }
}
