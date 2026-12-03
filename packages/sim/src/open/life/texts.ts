/**
 * Engine-written words of the life system: prompt labels, the lines bystanders say when
 * the game wrote none or when they react, companion replies and the street event card.
 * Everything is built from spec names (people, factions, places, items), so it can only
 * say what the game says. Lines spoken out loud are flavour; what the player can do is
 * always in an act label or the event card, never only in a line.
 */
import { districtAt } from "@gen/spec";
import type { Game } from "../../game";
import { compass, definite, indefinite, inPlace, plural, sentence } from "../../guide/words";
import { lawFaction } from "../crime/factions";

/** A bystander's name for labels: their own name, else their look id in words ("office worker"). */
export function pedName(g: Game, ref: string): { name: string; proper: boolean } {
  const def = g.spec.peds?.find((p) => p.id === ref);
  if (def?.name) return { name: def.name, proper: true };
  return { name: ref.replace(/[_-]+/g, " ").trim().toLowerCase() || "passer-by", proper: false };
}

/** "the office worker" or "Maria". */
export function pedCalled(g: Game, ref: string): string {
  const n = pedName(g, ref);
  return n.proper ? n.name : `the ${n.name}`;
}

export const npcName = (g: Game, id: string): string => g.spec.npcs.find((n) => n.id === id)?.name ?? id;

/** Small talk for bystanders the game gave no lines. Never an instruction. */
export const SMALL_TALK = ["Nice day for it.", "Can't stop, I'm late.", "Hm? Oh. Hello.", "Busy, sorry.", "Mind how you go."];
export const NIGHT_TALK = ["Late to be out.", "Quiet night. Too quiet.", "Can't stop, I'm late."];

export const lawName = (g: Game): string => lawFaction(g)?.name ?? "";

export const SAY = {
  cower: "Please, don't hurt me!",
  handOver: "Take it. Just take it.",
  fight: "Big mistake.",
  run: "Not today!",
  /** A caller telling the law. */
  call: (g: Game) => (lawName(g) ? `Help! Someone call ${definite(lawName(g))}!` : "Help! Help!"),
  recognise: (g: Game) => (lawName(g) ? `You're the one ${definite(lawName(g))} are after!` : "Stay away from me!"),
  hostileTurf: (faction: string) => `I don't want trouble with ${definite(faction)}.`,
  friendlyTurf: (faction: string) => `Any friend of ${definite(faction)} is fine by me.`,
  plea: "Help! I'm being robbed!",
  thanks: "Thank you! Here, take this.",
  traderHello: "Got things you won't find in the shops.",
  traderThanks: "Pleasure doing business.",
  stranded: (place: string) => `Could you walk me ${inPlaceShort(place)}? I'll pay.`,
  arrived: "This is it. Thanks, here you go.",
  // Companions.
  join: "Right behind you.",
  wait: "I'll wait here.",
  follow: "Lead the way.",
  dismiss: "I'll be around.",
  down: "I'm hit! I'm down!",
  up: "I'm back up.",
};

const inPlaceShort = (place: string) => inPlace(place).replace(/^(in|on|at) /, "to ");

/** Name of the district at a point of the open area, "" outside one. */
export function districtName(g: Game, x: number, y: number): string {
  const a = g.area;
  if (!a.open) return "";
  const id = districtAt(a, x, y);
  return g.spec.regions.find((r) => r.id === id)?.name ?? "";
}

/** "to the northeast, in Harbor Row": where a point is from the player, in words. */
export function whereFrom(g: Game, x: number, y: number): string {
  const p = g.player;
  const dir = compass(x - p.x, y - p.y);
  const d = districtName(g, x, y);
  return d ? `to the ${dir}, ${inPlace(d)}` : `to the ${dir}`;
}

/** "Gull Deckhands" for an enemy id. */
export function enemyPlural(g: Game, ref: string): string {
  return plural(g.spec.enemies.find((e) => e.id === ref)?.name ?? "raiders");
}

export const itemName = (g: Game, id: string): string => g.spec.items.find((i) => i.id === id)?.name ?? id;

/** "Buy a Medkit (40 Chits)". */
export function buyLabel(g: Game, item: string, price: number, currency: string): string {
  return `Buy ${indefinite(itemName(g, item))} (${price} ${price === 1 ? itemName(g, currency) : plural(itemName(g, currency))})`;
}

export { sentence };
