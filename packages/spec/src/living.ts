import { z } from "zod";
import type { VocabEntry } from "./vocab";
import type { Decor, Spawn } from "./world";

const table = <T extends Record<string, VocabEntry>>(t: T): { readonly [K in keyof T]: VocabEntry } => t;
const ids = <T extends Record<string, unknown>>(t: T) => Object.keys(t) as [keyof T & string, ...(keyof T & string)[]];
const Id = z.string().regex(/^[a-z][a-z0-9_]{0,47}$/, "lower_snake_case id");

export const SCAR_KINDS = table({
  burned: { desc: "Burned down: plants and wood are black, some walls are gone, smoke hangs in the air." },
  flooded: { desc: "Under water: low ground is a pool, some ways are shut and others open." },
  collapsed: { desc: "Fallen in: rubble closes a way and opens another." },
  frozen: { desc: "Frozen over: water can be walked on and everything is white." },
  overgrown: { desc: "Taken by plants: vines climb the walls and cover the ground." },
  emptied: { desc: "Left behind: the people are gone, doors stand open and lights are out." },
  rebuilt: { desc: "Put right: new walls, lamps lit, people back." },
  occupied: { desc: "Taken over: enemies stand where people stood." },
});
export type ScarKind = keyof typeof SCAR_KINDS;

export const Scar = z.object({
  id: Id,
  region: z.string(),
  kind: z.enum(ids(SCAR_KINDS)),
  text: z.string().max(100).default(""),
});
export type Scar = z.infer<typeof Scar>;

export const REGARDS = ["hates", "cold", "even", "warm", "loyal"] as const;
export type Regard = (typeof REGARDS)[number];

export const NpcMemory = z.object({
  minds: z.array(z.enum(["harm", "theft", "help", "broken_word", "waste", "kindness", "killing"])).max(4).default([]),
  tells: z.array(z.string()).max(4).default([]),
  leaves: z.boolean().default(false),
  gift: z.string().default(""),
  lines: z.array(z.object({ regard: z.enum(REGARDS), text: z.string().max(160) })).max(5).default([]),
});
export type NpcMemory = z.infer<typeof NpcMemory>;

export type Deed = NpcMemory["minds"][number];
export const DEEDS: readonly Deed[] = ["harm", "theft", "help", "broken_word", "waste", "kindness", "killing"];
const MOST_MIND: readonly Deed[] = ["harm", "theft", "help", "broken_word"];
export const mindsOf = (memory: Pick<NpcMemory, "minds"> | undefined): readonly Deed[] => (!memory ? [] : memory.minds.length ? memory.minds : MOST_MIND);

export const REGARD_MAX = 3;
export const regardOf = (n: number): Regard => (n <= -2 ? "hates" : n < 0 ? "cold" : n === 0 ? "even" : n < 2 ? "warm" : "loyal");

export interface RegardView {
  npc: string;
  n: number;
  regard: Regard;
  because: string;
  gone: boolean;
}

export interface ScarView {
  id: string;
  region: string;
  kind: ScarKind;
}

export interface ScarChange {
  kind: ScarKind;
  tiles: [index: number, tile: number][];
  hide: string[];
  mat: [index: number, material: number][];
  floor?: [index: number, material: number][];
  spawns: Spawn[];
  decor?: Decor[];
  hideDecor?: number[];
  lighting?: string;
  weather?: string;
  opens: ScarWay[];
  closes: ScarWay[];
  open?: DistrictChange;
}

export interface DistrictChange {
  district: string;
  peds: number;
  traffic: number;
  razed: number[];
  shut: number[];
  cleared: number[];
}

export interface ScarWay {
  what: "way" | "shortcut" | "secret" | "door";
  x: number;
  y: number;
}

export const GUIDANCE = ["route", "goal"] as const;
export type Guidance = (typeof GUIDANCE)[number];

export const SCAR_STATES: { readonly [K in ScarKind]: string } = {
  burned: "Burned",
  flooded: "Flooded",
  collapsed: "Fallen in",
  frozen: "Frozen",
  overgrown: "Overgrown",
  emptied: "Abandoned",
  rebuilt: "Rebuilt",
  occupied: "Occupied",
};
