import { REGARD, Tile, questGiver, type Deed } from "@gen/spec";
import { memory } from "../area";
import { overlap } from "../combat/damage";
import { inShape } from "../combat/weapons";
import { Team, type Entity } from "../entity";
import type { Game } from "../game";
import { data, isGone, minds, move, npcOf, person, REGARD_TOLD } from "./state";

const name = (g: Game, id: string): string => npcOf(g, id)?.name ?? id;

function why(g: Game, npc: string, deed: Deed, other: string): string {
  const who = name(g, npc);
  switch (deed) {
    case "harm": return `You hit ${who}.`;
    case "theft": return `You took something that belongs to ${who}.`;
    case "help": return `You helped ${who}.`;
    case "broken_word": return `You let ${who} down.`;
    case "waste": return `${who} saw you break things.`;
    case "kindness": return `${who} saw you help ${name(g, other)}.`;
    case "killing": return `You killed someone ${who} knew.`;
  }
}

export function did(g: Game, npc: string, deed: Deed, other = "", because = ""): void {
  if (isGone(g, npc) || !npcOf(g, npc)?.memory) return;
  if (minds(g, npc, deed)) {
    const p = person(g, npc);
    const last = p.last[deed];
    if (last !== undefined && g.d.playTime - last < REGARD.every[deed]) return;
    p.last[deed] = g.d.playTime;
    move(g, npc, REGARD.deeds[deed], because || why(g, npc, deed, other));
  }
  tell(g, npc, deed);
}

const SPREADS: ReadonlySet<Deed> = new Set(["harm", "theft", "broken_word", "help"]);

function listeners(g: Game, from: string, deed: Deed): string[] {
  const me = npcOf(g, from)!;
  const told = me.memory!.tells;
  if (!g.spec.open || !me.faction || !SPREADS.has(deed)) return told;
  return [...new Set([...told, ...g.spec.npcs.filter((n) => n.memory && n.id !== from && n.faction === me.faction).map((n) => n.id)])];
}

function takes(g: Game, from: string, to: string): number {
  if (!g.spec.open) return REGARD.tellSeconds;
  const at = (id: string) => g.world.areas.open?.open?.districts.find((d) => d.regionId === npcOf(g, id)?.region)?.center;
  const a = at(from), b = at(to);
  return a && b ? REGARD.tellSeconds + Math.hypot(a.x - b.x, a.y - b.y) / REGARD.open.wordSpeed : REGARD.tellSeconds;
}

function tell(g: Game, from: string, deed: Deed): void {
  const words = data(g).words;
  for (const to of listeners(g, from, deed)) {
    if (to === from || !minds(g, to, deed) || words.some((w) => w.to === to && w.from === from && w.deed === deed)) continue;
    words.push({ to, from, deed, good: REGARD.deeds[deed] > 0, at: g.d.playTime + takes(g, from, to) });
  }
}

export function hear(g: Game, region = ""): void {
  const d = data(g);
  if (!d.words.length) return;
  const due = d.words.filter((w) => g.d.playTime >= w.at || (region && npcOf(g, w.to)?.region === region));
  if (!due.length) return;
  d.words = d.words.filter((w) => !due.includes(w));
  for (const w of due) {
    const text = w.good ? `${name(g, w.to)} heard that you were good to ${name(g, w.from)}.` : `${name(g, w.to)} heard what you did to ${name(g, w.from)}.`;
    move(g, w.to, REGARD.deeds[w.deed] * REGARD_TOLD, text);
  }
}

export function helped(g: Game, npc: string): void {
  did(g, npc, "help");
  const region = npcOf(g, npc)?.region;
  for (const n of g.spec.npcs) if (n.id !== npc && n.region === region && minds(g, n.id, "kindness")) did(g, n.id, "kindness", npc);
}

const near = (a: Entity, b: Entity, r: number): boolean => Math.hypot(a.x - b.x, a.y - b.y) <= r;

const people = (g: Game): Entity[] => (g.d.state.entities as Entity[]).filter((e) => e.kind === "npc" && !e.gone);

const inFight = (g: Game, e: Entity): boolean =>
  (g.d.state.entities as Entity[]).some((x) => x.alive && !x.gone && x.team === Team.Hostile && (x.kind === "enemy" || x.kind === "boss") && near(x, e, REGARD.hostileNear));

function breakableNear(g: Game, r: number): boolean {
  const p = g.player;
  for (let y = Math.floor(p.y - r); y <= p.y + r; y++) for (let x = Math.floor(p.x - r); x <= p.x + r; x++) if (g.grid.at(x, y) === Tile.Breakable) return true;
  return false;
}

export function blows(g: Game): void {
  const sw = g.d.pl.swing;
  const shots = (g.d.state.entities as Entity[]).filter((e) => e.kind === "projectile" && e.proj?.team === Team.Player && !e.gone);
  if (!sw && !shots.length) return;
  for (const e of people(g)) {
    if (!npcOf(g, e.ref)?.memory) continue;
    const struck = sw && !sw.hits.length && sw.dmg > 0 && inShape(sw, e.x - g.player.x, g.cy(e) - g.cy(g.player), Math.max(e.w, e.h) * 0.5) && !breakableNear(g, sw.reach);
    const shot = shots.find((s) => overlap(g, s, e, 0));
    if ((!struck && !shot) || inFight(g, e)) continue;
    if (struck) sw.hits.push(e.id);
    e.hurtT = 0;
    did(g, e.ref, "harm");
  }
}

export function mess(g: Game, from: number): void {
  for (let i = from; i < g.events.length; i++) {
    const ev = g.events[i]!;
    if (ev.t !== "object" || ev.state !== "break" || ev.type !== "breakable") continue;
    for (const e of people(g)) if (Math.hypot(e.x - ev.x, e.y - ev.y) <= REGARD.sight && minds(g, e.ref, "waste")) did(g, e.ref, "waste");
  }
}

export function theft(g: Game): void {
  if (!g.spec.objects.some((o) => o.owner)) return;
  const mem = memory(g, g.area.id);
  const d = data(g);
  for (const sp of g.area.spawns) {
    if (sp.kind !== "object" || d.taken.includes(sp.uid)) continue;
    const owner = g.spec.objects.find((o) => o.id === sp.ref)?.owner;
    if (!owner || !(mem.gone.includes(sp.uid) || mem.objs[sp.uid]?.opened)) continue;
    d.taken.push(sp.uid);
    did(g, owner, "theft");
  }
}

export function killed(g: Game, enemy: string): void {
  const faction = g.spec.enemies.find((e) => e.id === enemy)?.faction;
  if (!faction) return;
  for (const n of g.spec.npcs) if (n.faction === faction && minds(g, n.id, "killing")) did(g, n.id, "killing");
}

export function questDone(g: Game, quest: string): void {
  const who = questGiver(g.spec, quest);
  if (!who) return;
  const brought = g.spec.quests.find((q) => q.id === quest)!.stages.some((s) => s.objective.type === "deliver" && s.objective.to === who);
  if (!brought) helped(g, who);
}

export function wordBroken(g: Game, quest: string, walkedOut: boolean): void {
  const who = questGiver(g.spec, quest);
  if (!who) return;
  if (!g.spec.open) return did(g, who, "broken_word");
  const d = data(g);
  const once = `${quest}:${walkedOut ? "left" : "failed"}`;
  if ((d.let ??= []).includes(once)) return;
  d.let.push(once);
  const title = g.spec.quests.find((q) => q.id === quest)!.title;
  if (!npcOf(g, who)?.memory || !minds(g, who, "broken_word")) return;
  move(g, who, walkedOut ? REGARD.open.walkedOut : REGARD.open.failed, walkedOut ? `You gave up on ${title}.` : `You failed at ${title}.`);
  if (walkedOut) tell(g, who, "broken_word");
}

export function deliveries(g: Game): void {
  const d = data(g);
  for (const key in g.d.delivered) {
    if (d.helped.includes(key)) continue;
    d.helped.push(key);
    const to = key.split(">")[1] ?? "";
    if (npcOf(g, to)) helped(g, to);
  }
}
