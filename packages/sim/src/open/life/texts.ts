import { districtAt } from "@gen/spec";
import type { Game } from "../../game";
import { compass, definite, indefinite, inPlace, plural, sentence } from "../../guide/words";
import { lawFaction } from "../crime/factions";

export function pedName(g: Game, ref: string): { name: string; proper: boolean } {
  const def = g.spec.peds?.find((p) => p.id === ref);
  if (def?.name) return { name: def.name, proper: true };
  return { name: ref.replace(/[_-]+/g, " ").trim().toLowerCase() || "passer-by", proper: false };
}

export function pedCalled(g: Game, ref: string): string {
  const n = pedName(g, ref);
  return n.proper ? n.name : `the ${n.name}`;
}

export const npcName = (g: Game, id: string): string => g.spec.npcs.find((n) => n.id === id)?.name ?? id;

export const SMALL_TALK = ["Nice day for it.", "Can't stop, I'm late.", "Hm? Oh. Hello.", "Busy, sorry.", "Mind how you go."];
export const NIGHT_TALK = ["Late to be out.", "Quiet night. Too quiet.", "Can't stop, I'm late."];

export const lawName = (g: Game): string => lawFaction(g)?.name ?? "";

export const SAY = {
  cower: "Please, don't hurt me!",
  handOver: "Take it. Just take it.",
  fight: "Big mistake.",
  run: "Not today!",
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
  join: "Right behind you.",
  wait: "I'll wait here.",
  follow: "Lead the way.",
  dismiss: "I'll be around.",
  down: "I'm hit! I'm down!",
  up: "I'm back up.",
};

const inPlaceShort = (place: string) => inPlace(place).replace(/^(in|on|at) /, "to ");

export function districtName(g: Game, x: number, y: number): string {
  const a = g.area;
  if (!a.open) return "";
  const id = districtAt(a, x, y);
  return g.spec.regions.find((r) => r.id === id)?.name ?? "";
}

export function whereFrom(g: Game, x: number, y: number): string {
  const p = g.player;
  const dir = compass(x - p.x, y - p.y);
  const d = districtName(g, x, y);
  return d ? `to the ${dir}, ${inPlace(d)}` : `to the ${dir}`;
}

export function enemyPlural(g: Game, ref: string): string {
  return plural(g.spec.enemies.find((e) => e.id === ref)?.name ?? "raiders");
}

export const itemName = (g: Game, id: string): string => g.spec.items.find((i) => i.id === id)?.name ?? id;

export function buyLabel(g: Game, item: string, price: number, currency: string): string {
  return `Buy ${indefinite(itemName(g, item))} (${price} ${price === 1 ? itemName(g, currency) : plural(itemName(g, currency))})`;
}

export { sentence };
