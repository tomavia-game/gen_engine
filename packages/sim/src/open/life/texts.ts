import { districtAt, placeInSentence } from "@gen/spec";
import type { Game } from "../../game";
import { capitalize, compass, definite, indefinite, inPlace, plural, sentence } from "../../guide/words";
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

const NO_TIME = "Sorry, I don't have time to talk.";
const SERVICES = new Set(["shop", "armory", "garage", "clinic", "workshop", "hangout", "station"]);
const SIGHTS = new Set(["landmark", "dock", "tower", "fishing"]);
const FAR_ENOUGH = 12;

function placeLine(g: Game, kinds: ReadonlySet<string>): string {
  const p = g.player;
  const near = (g.area.open?.pois ?? [])
    .filter((x) => kinds.has(x.kind))
    .map((x) => ({ x, d: Math.hypot(x.x - p.x, x.y - p.y) }))
    .filter((r) => r.d >= FAR_ENOUGH)
    .sort((a, b) => a.d - b.d)[0]?.x;
  return near ? sentence(`${capitalize(placeInSentence(near.name))} is ${compass(near.x - p.x, near.y - p.y)} of here`) : "";
}

function sellerLine(g: Game): string {
  const here = g.area.open ? districtAt(g.area, g.player.x, g.player.y) : "";
  const seller = g.spec.npcs.find((n) => n.shop.length > 0 && n.region === here) ?? g.spec.npcs.find((n) => n.shop.length > 0);
  const item = seller && g.spec.items.find((i) => i.id === seller.shop[0]!.item);
  return seller && item ? `You can buy ${plural(item.name)} from ${seller.name}.` : "";
}

type Talk = (g: Game) => string;

export const SMALL_TALK: readonly Talk[] = [
  (g) => placeLine(g, SERVICES) || NO_TIME,
  () => NO_TIME,
  (g) => placeLine(g, SIGHTS) || "I'm on my way to work.",
  (g) => sellerLine(g) || "I'm waiting for someone.",
  () => "Hello. I can't help you, I'm afraid.",
];
export const NIGHT_TALK: readonly Talk[] = [
  () => "I'm on my way home.",
  (g) => placeLine(g, SERVICES) || NO_TIME,
  () => NO_TIME,
];

export const lawName = (g: Game): string => lawFaction(g)?.name ?? "";

export const SAY = {
  cower: "Please don't hurt me!",
  handOver: "Here, take my money.",
  fight: "Leave me alone!",
  run: "No! Get away from me!",
  call: (g: Game) => (lawName(g) ? `Help! Someone call ${definite(lawName(g))}!` : "Help! Somebody help me!"),
  recognise: (g: Game) => (lawName(g) ? `You're the one ${definite(lawName(g))} are after!` : "Stay away from me!"),
  hostileTurf: (faction: string) => `I can't talk to you here. ${capitalize(definite(faction))} wouldn't like it.`,
  friendlyTurf: (faction: string) => `I know you. You have helped ${definite(faction)}.`,
  plea: "Help! I'm being robbed!",
  thanks: "Thank you! Here is some money.",
  traderHello: "I sell something the shops here don't have.",
  traderThanks: "Thanks for buying.",
  stranded: (place: string) => `Could you take me ${inPlaceShort(place)}? I'll pay you.`,
  arrived: "This is the place. Thank you, here is your money.",
  join: "All right, I'll come with you.",
  wait: "I'll wait here.",
  follow: "All right, I'll follow you.",
  dismiss: "All right. I'll go back.",
  down: "I'm hurt. I can't get up!",
  up: "I'm all right again.",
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
