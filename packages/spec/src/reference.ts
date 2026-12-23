import type { Asset } from "./assets";

export const REFERENCE_CARD_VERSION = 1;

export type ReferenceRole = "player" | "enemy" | "boss" | "npc" | "item" | "weapon" | "object" | "vehicle" | "creature" | "ped";

export interface ReferenceArt {
  role: ReferenceRole;
  vocab?: string;
  look: string;
  asset: string;
  hue?: number;
}

export interface ReferenceSprite {
  role: ReferenceRole;
  vocab?: string;
  look: string;
  url: string;
  asset: Asset;
}

export interface ReferenceWorldArt {
  slot: string;
  asset: string;
}

export interface ReferenceEnemy {
  archetype: string;
  toughness: number;
  speed: number;
  power: number;
  aggression: number;
  element: string;
  flying: boolean;
  element_id?: string;
}

export interface ReferenceBoss {
  movement: string;
  toughness: number;
  flying: boolean;
  phases: { untilHpPct: number; attacks: { pattern: string; power: number; speed: number; element: string }[] }[];
  balance?: Record<string, number>;
  fight?: { seconds: number; hpLostPct: number; attempts: number };
}

export interface ReferenceRegion {
  layout: string;
  biome: string;
  size: string;
  difficulty: number;
  lighting: string;
  weather: string;
  beats: string[];
  mix: { enemy: number; weight: number }[];
  boss: number;
  waves?: { count: number; seconds: number };
  district?: { style: string; density: number; traffic: number; peds: number; water: string; safe: boolean };
}

export interface ReferenceOpen {
  family: string;
  camera?: string;
  systems: string[];
  vehicles: { kind: string; speed: number; handling: number; toughness: number }[];
  recipes: { tier: number; inputs: number; station: string }[];
  missions: { story: boolean; objectives: string[]; fails: string[]; outcome: "proven" | "simplified" | "cut" }[];
}

export interface ReferenceCard {
  v: typeof REFERENCE_CARD_VERSION;
  gameId: string;
  version: number;
  at: number;
  mature: boolean;

  taken?: ReferenceTaken;

  what: {
    kind: "regional" | "open";
    view: "side" | "top";
    render: "2d" | "3d";
    family: string;
    axes: Record<string, string>;
    keywords: string[];
    subject?: "request" | "text" | "look";
    concept: string;
    embedding?: { model: string; vector: number[] };
  };

  used: {
    art: ReferenceArt[];
    world: ReferenceWorldArt[];
    sprites: ReferenceSprite[];
    look: Record<string, string>;
    palettes: string[];
  };

  made: {
    abilities: string[];
    weapons: { kind: string; element: string; power: number; speed: number }[];
    enemies: ReferenceEnemy[];
    bosses: ReferenceBoss[];
    regions: ReferenceRegion[];
    objectives: string[];
    systems: string[];
    win: string;
    balance: Record<string, number>;
    open?: ReferenceOpen;
  };

  outcome: {
    verified: boolean;
    repairRounds: number;
    ladder?: { path: string; cut: number; simplified: number };
    openCodes: string[];
    playtest?: { seconds: number; deaths: number; skill: string };
    human?: { verdict: string; difficulty: string; minutes?: number };
    people?: { plays: number; finishedPct: number; medianMinutes: number };
  };
}

export interface ReferenceTaken {
  hero: string;
  places: string[];
  cast: string[];
  quests: string[];
  title: string;
}

export const REFERENCE_SETUPS_VERDICT = "ok";

export interface PackArt extends ReferenceArt {
  from: string;
  score: number;
}

export interface PackSprite extends ReferenceSprite {
  from: string;
  score: number;
}

export interface ReferencePack {
  sources: { gameId: string; score: number; kind: "regional" | "open"; genre: string }[];
  art: PackArt[];
  world: (ReferenceWorldArt & { from: string })[];
  sprites: PackSprite[];
  enemies: (ReferenceEnemy & { from: string })[];
  bosses: (ReferenceBoss & { from: string })[];
  regions: (ReferenceRegion & { from: string })[];
  open?: ReferenceOpen & { from: string };
}

export interface ReuseNote {
  lines: string[];
  games: number;
  art: number;
  sprites: number;
  combinations: number;
  library?: "unreadable";
}

export interface ReferenceCheckSummary {
  mode: "off" | "art" | "all";
  state: "off" | "unread" | "late" | "empty" | "none_close" | "used";
  why?: string;
  cards: number;
  compared: number;
  closest?: { gameId: string; score: number };
  bar: number;
  embedded?: boolean;
  sources?: { gameId: string; score: number }[];
  took?: { art: number; world: number; sprites: number; setups: number };
}

export function referenceCheckNote(s: ReferenceCheckSummary): string {
  if (s.state === "unread") return libraryUnreadNote(s.why ?? "error");
  if (s.state === "late") return `references: mode ${s.mode}; the library did not answer in time; the game was made without references`;
  const head = `references: mode ${s.mode}`;
  if (s.state === "off") return `${head}; the library was not read`;
  const two = (n: number) => n.toFixed(2);
  const read = `${head}; ${s.cards} ${s.cards === 1 ? "card" : "cards"} read, ${s.compared} compared`;
  if (s.state === "empty") return `${read}; the library is empty`;
  const near = s.closest ? `; closest ${s.closest.gameId} ${two(s.closest.score)} (bar ${two(s.bar)}${s.embedded === false ? ", no embedding" : ""})` : "";
  if (s.state === "none_close") return `${read}${near}; nothing was close enough`;
  const from = (s.sources ?? []).map((x) => `${x.gameId} ${two(x.score)}`).join(", ");
  const took = s.took ? `; took art ${s.took.art}, world ${s.took.world}, sprites ${s.took.sprites}, set-ups ${s.took.setups}` : "";
  return `${read}${near}; close enough: ${from}${took}`;
}

export const LIBRARY_UNREAD_LINE = "The library of published games could not be read, so nothing from earlier games was used.";

export function libraryUnreadReuse(): ReuseNote {
  return { lines: [LIBRARY_UNREAD_LINE], games: 0, art: 0, sprites: 0, combinations: 0, library: "unreadable" };
}

export function libraryUnreadNote(why: string): string {
  return `references: the library of published games could not be read (${why}); the game was made without references`;
}

export const REFERENCE_TEXT_FIELDS = ["look", "concept", "url", "file"] as const;
