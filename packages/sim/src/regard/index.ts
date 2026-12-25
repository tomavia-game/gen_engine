import { REGARD, REGARD_MAX, regardOf, type Regard, type RegardView } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { ACTION_IMPLS, COND_IMPLS, TRIGGER_IMPLS } from "../logic";
import { registerMechanic, type Greeting } from "../mechanics/systems";
import { blows, deliveries, hear, killed, mess, questDone, theft, wordBroken } from "./deeds";
import { GIFT_LINES, giftDue, giveGift, partingGift, standBy } from "./gifts";
import { data, inPlot, isBound, isGone, move, npcOf, person, regardOfNpc, refuses, regardOn, regardWord, REGARD_ID } from "./state";

const marks = new WeakMap<Game, number>();

function leave(g: Game): void {
  const people = data(g).people;
  for (const n of g.spec.npcs) {
    const p = people[n.id];
    if (!p) continue;
    if (!p.gone && n.memory?.leaves && p.n <= -REGARD_MAX && !isBound(g, n.id)) {
      p.gone = true;
      p.because = `${n.name} has left for good.`;
      g.emit({ t: "remember", npc: n.id, name: n.name, n: p.n, because: p.because });
    }
  }
}

function clearGone(g: Game, all: boolean): void {
  for (const e of g.d.state.entities as Entity[]) {
    if (e.kind !== "npc" || e.gone || !isGone(g, e.ref)) continue;
    if (all || Math.hypot(e.x - g.player.x, e.y - g.player.y) > REGARD.leaveFrom) g.remove(e);
  }
}

const REFUSES = "I have nothing to say to you.";

function greet(g: Game, id: string): Greeting | undefined {
  const npc = npcOf(g, id);
  if (!npc) return undefined;
  const p = person(g, id);
  const now = regardOf(p.n);
  const line = npc.memory?.lines.find((l) => l.regard === now)?.text ?? "";
  if (refuses(g, id)) return { text: line || REFUSES, refuses: true };
  const gift = giftDue(g, id);
  const changed = p.greeted !== now;
  p.greeted = now;
  p.met = g.d.playTime;
  if (gift) {
    giveGift(g, id);
    return { text: line ? `${line} ${GIFT_LINES[gift]}` : GIFT_LINES[gift], refuses: false };
  }
  const mute = !npc.dialogue && !npc.shop.length;
  return line && (changed || mute) ? { text: line, refuses: false } : undefined;
}

function price(g: Game, id: string, _item: string, listed: number): number {
  const npc = npcOf(g, id);
  if (!npc?.memory || listed <= 0) return listed;
  const asked = Math.max(1, Math.round(listed * REGARD.priceTimes[regardWord(g, id)]));
  return inPlot(g, id) ? Math.min(listed, asked) : asked;
}

function views(g: Game): RegardView[] {
  const people = data(g).people;
  return g.spec.npcs.filter((n) => people[n.id] || (n.memory && g.d.talked.includes(n.id))).map((n) => {
    const p = people[n.id];
    return { npc: n.id, n: p?.n ?? 0, regard: regardOf(p?.n ?? 0), because: p?.because ?? "", gone: p?.gone ?? false };
  });
}

registerMechanic({
  id: REGARD_ID,
  order: 40,
  on: regardOn,
  load: (g) => clearGone(g, true),
  prePlayer: (g) => void marks.set(g, g.events.length),
  world(g) {
    blows(g);
    mess(g, marks.get(g) ?? 0);
    theft(g);
    deliveries(g);
    hear(g);
    partingGift(g);
    leave(g);
    clearGone(g, false);
    standBy(g);
  },
  signal(g, type, ref) {
    if (type === "enter_region") hear(g, ref);
    else if (type === "enemy_defeated") killed(g, ref);
    else if (type === "quest_done") questDone(g, ref);
    else if (type === "mission_failed" || type === "mission_abandoned") wordBroken(g, ref, type === "mission_abandoned");
  },
  greet,
  price,
  sync(g) {
    g.d.state.regard = views(g);
  },
});

ACTION_IMPLS.regard = (g, a) => {
  const who = npcOf(g, a.ref)?.name ?? a.ref;
  move(g, a.ref, Math.max(-REGARD_MAX * 2, Math.min(REGARD_MAX * 2, a.n)), a.text || (a.n > 0 ? `${who} thinks better of you.` : `${who} thinks less of you.`));
};

const HOLDS: Record<string, (a: number, n: number) => boolean> = {
  ne: (a, n) => a !== n, not: (a, n) => a !== n, lt: (a, n) => a < n, le: (a, n) => a <= n, gt: (a, n) => a > n, ge: (a, n) => a >= n,
};
export const regardHolds = (have: number, op: string, n: number): boolean => (HOLDS[op] ?? ((a: number, b: number) => a === b))(have, n);

COND_IMPLS.regard = (g, c) => regardHolds(regardOfNpc(g, c.ref), c.op, c.n);
TRIGGER_IMPLS.regard_reached = { match: (r, ref, n) => (!r.ref || r.ref === ref) && r.n === n };

export function forgetAll(g: Game): void {
  if (regardOn(g.spec)) Object.assign(data(g), { people: {}, words: [], taken: [], helped: [] });
}

export type { Regard };
export { did as regardDeed } from "./deeds";
export { isGone as npcGone, refuses as npcRefuses, regardOfNpc, regardOn } from "./state";
