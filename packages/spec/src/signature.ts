import { z } from "zod";
import type { VocabEntry, View } from "./vocab";
import type { Spawn } from "./world";
import { limitsFor, usesFor } from "./signatureTuning";

const table = <T extends Record<string, VocabEntry>>(t: T): { readonly [K in keyof T]: VocabEntry } => t;
const ids = <T extends Record<string, unknown>>(t: T) => Object.keys(t) as [keyof T & string, ...(keyof T & string)[]];
const Tier = z.number().int().min(1).max(5);

export const POWERS = table({
  gravity_flip: { desc: "Up and down change places: the player, loose things and walking enemies fall to the ceiling and walk there until it turns back.", views: ["side"] },
  time_stop: { desc: "Everything but the player stands still: enemies, shots, moving platforms, saws and fire. Stopped shots and platforms can be stood on or walked round." },
  recall: { desc: "The player snaps back to where they stood a few seconds ago. What they pressed, lit, pushed or picked up stays done." },
  world_swap: { desc: "The place has two versions. Walls, floors, dangers and people of one version are gone in the other, and the player steps between them." },
  size_shift: { desc: "The player shrinks and grows. Small fits through low gaps and is hard to see; full size holds plates down, breaks weak walls and hits harder." },
  pour: { desc: "The player throws the signature's substance where they aim. It acts on every material it touches, by the engine's rules for substances." },
});
export type PowerId = keyof typeof POWERS;

export const SUBSTANCES = table({
  fire: { desc: "Burns brush, timber and oil, spreads along them, melts ice, boils water into smoke and hurts whoever stands in it." },
  water: { desc: "Puts fire out, leaves a pool that carries a charge and turns to ice in the cold." },
  cold: { desc: "Freezes water into ice that can be walked on, slows whoever it touches and makes hot metal brittle." },
  charge: { desc: "Runs along metal and water, opens sockets it reaches and stuns whoever stands in it." },
  smoke: { desc: "Hides whoever is inside it from enemies, drifts and thins out." },
  oil: { desc: "Slippery, floats on water, and burns fast once fire reaches it." },
});
export type SubstanceId = keyof typeof SUBSTANCES;

export const Stuff = {
  None: 0,
  Brush: 1,
  Timber: 2,
  Oil: 3,
  Water: 4,
  Ice: 5,
  Metal: 6,
  Ash: 7,
  Socket: 8,
  Prop: 9,
} as const;
export type StuffKind = (typeof Stuff)[keyof typeof Stuff];

export const Phase = { Both: 0, First: 1, Second: 2 } as const;
export type PhaseKind = (typeof Phase)[keyof typeof Phase];

export const POWER_USES = table({
  tap: { desc: "It happens when the player presses the power button, and pressing again undoes it where it can be undone." },
  hold: { desc: "It lasts for as long as the power button is held." },
  land: { desc: "It happens by itself every time the player lands from a jump.", views: ["side"] },
  strike: { desc: "It happens by itself every time the player hits something.", enabled: false },
  beat: { desc: "It happens by itself on a steady beat that is shown and heard, so the player moves in time with it." },
});
export type PowerUse = keyof typeof POWER_USES;

export const POWER_LIMITS = table({
  free: { desc: "No limit." },
  cooldown: { desc: "A short wait between uses." },
  meter: { desc: "A meter drains while it is on and fills again while it is off." },
  charges: { desc: "A few uses, filled up again at checkpoints and by pickups." },
});
export type PowerLimit = keyof typeof POWER_LIMITS;

export const POWER_PRICES = table({
  none: { desc: "Using it costs nothing more." },
  health: { desc: "Each use takes a little health, never the last of it." },
  noise: { desc: "Each use is heard: enemies nearby come to look." },
  dark: { desc: "The light around the player shrinks with each use and comes back at checkpoints." },
  wear: { desc: "The place wears out: ground the player used it on cracks and falls later. Never the only way on.", enabled: false },
});
export type PowerPrice = keyof typeof POWER_PRICES;

export const SIGNATURE_TWISTS = table({
  foes_have_it: { desc: "From here on some enemies use the same power against the player." },
  reversed: { desc: "In this place the power starts switched on, and using it switches it off." },
  borrowed: { desc: "In this place the power works only near certain objects." },
  shared: { desc: "In this place the power also acts on a person or a thing the player has to bring through.", enabled: false },
  faster: { desc: "In this place the limit is tighter or the beat is quicker." },
});
export type SignatureTwist = keyof typeof SIGNATURE_TWISTS;

export const FINALES = table({
  escape: { desc: "The place comes apart behind the player, who must use the power at every step to get out." },
  mastery: { desc: "A last stretch that asks for everything the power can do, one after another, with no rest between." },
  duel: { desc: "An opponent who can only be hurt by using the power." },
  siege: { desc: "Hold a place while the power is the only thing that keeps the enemies off." },
  verdict: { desc: "A last decision between two people or two harms, reached by a stretch that needs the power." },
});
export type FinaleKind = keyof typeof FINALES;

export const Signature = z.object({
  name: z.string().max(30),
  rule: z.string().max(140),
  lesson: z.string().max(120).default(""),
  power: z.enum(ids(POWERS)),
  substance: z.enum(ids(SUBSTANCES)).optional(),
  use: z.enum(ids(POWER_USES)).default("tap"),
  limit: z.enum(ids(POWER_LIMITS)).default("free"),
  strength: Tier.default(3),
  price: z.enum(ids(POWER_PRICES)).default("none"),
  second: z.object({
    power: z.enum(ids(POWERS)),
    substance: z.enum(ids(SUBSTANCES)).optional(),
    region: z.string(),
  }).optional(),
  twists: z.array(z.object({ region: z.string(), twist: z.enum(ids(SIGNATURE_TWISTS)) })).max(3).default([]),
  finale: z.enum(ids(FINALES)).default("mastery"),
});
export type Signature = z.infer<typeof Signature>;

export const SITE_ROLES = ["teach", "test", "twist", "finale", "bonus"] as const;
export type SiteRole = (typeof SITE_ROLES)[number];

export type SiteCell = [index: number, tile: number, phase: number];

export interface SiteClock {
  every: number;
  on: number;
  at: number;
}

export interface SiteTrap {
  x: number;
  y: number;
  w: number;
  h: number;
  soft: boolean;
}

export interface SiteLauncher {
  x: number;
  y: number;
  dirX: number;
  dirY: number;
  every: number;
  at: number;
  speed: number;
  range: number;
  w: number;
  h: number;
}

export interface SiteChase {
  axis: "x" | "y";
  from: number;
  to: number;
  speed: number;
  gap?: number;
}

export interface SiteDuel {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
}

export interface SiteStep {
  do: "go" | "drop" | "jump_to" | "use" | "aim_use" | "want" | "wait" | "act" | "strike";
  x: number;
  y: number;
  state?: number;
  seconds?: number;
}

export interface Site {
  id: string;
  kind: string;
  power: PowerId;
  substance?: SubstanceId;
  second?: SubstanceId;
  role: SiteRole;
  required: boolean;
  rect: { x: number; y: number; w: number; h: number };
  goal: { x: number; y: number };
  plan: SiteStep[];
  room?: string;
  entry?: { x: number; y: number };
  cells?: SiteCell[];
  spawns?: Spawn[];
  traps?: SiteTrap[];
  shots?: SiteLauncher[];
  chase?: SiteChase;
  duel?: SiteDuel;
}

export interface PowerView {
  name: string;
  power: PowerId;
  substance?: SubstanceId;
  use: PowerUse;
  limit: PowerLimit;
  on: boolean;
  state: number;
  ready: boolean;
  fill: number;
  charges?: { n: number; of: number };
  beatIn?: number;
  beatEvery?: number;
  second?: { power: PowerId; substance?: SubstanceId };
  site?: string;
  mark?: { x: number; y: number };
  dark?: number;
  twist?: SignatureTwist;
  sources?: { x: number; y: number }[];
  passed?: string[];
  front?: { axis: "x" | "y"; at: number; toward: 1 | -1 };
  duel?: { hp: number; maxHp: number; open: boolean; x: number; y: number };
}

export interface StuffView {
  rev: number;
  w: number;
  h: number;
  kind: ArrayLike<number>;
  fire: ArrayLike<number>;
  charge: ArrayLike<number>;
  smoke: ArrayLike<number>;
  level: ArrayLike<number>;
  amount: ArrayLike<number>;
  under: ArrayLike<number>;
  tiles: ArrayLike<number>;
  shape: number;
  links: readonly StuffLink[];
  wires: ArrayLike<number>;
  hung: ArrayLike<number>;
}

export const STUFF_LIVE = 64;

export type StuffLink =
  | { kind: "wire"; from: number[]; cells: number[] }
  | { kind: "hang"; from: number[]; cells: number[] }
  | { kind: "latch"; from: number[]; cells: number[] }
  | { kind: "brittle"; cells: number[] }
  | { kind: "channel"; cells: number[] }
  | { kind: "over"; cells: number[]; tile: number }
  | { kind: "flame"; cells: number[] }
  | { kind: "watch"; from: number[]; cells: number[] }
  | { kind: "spark"; cells: number[]; every: number }
  | { kind: "spring"; cells: number[]; every: number };

export interface SignatureProof {
  uses: number;
  sites: number;
  passed: number;
  regions: number;
  finale: boolean;
  without: "blocked" | "passable" | "unrun";
}

export const POWER_SOURCE_REACH = 5;

export const SIGNATURE_FLOOR = { sites: 3, regions: 2 } as const;

export const signatureFits = (s: Pick<Signature, "power" | "use" | "substance"> & Partial<Pick<Signature, "limit">>, view: View): boolean => {
  const p = POWERS[s.power];
  const u = POWER_USES[s.use];
  if (p.enabled === false || u.enabled === false) return false;
  if (p.views && !p.views.includes(view)) return false;
  if (u.views && !u.views.includes(view)) return false;
  if (!usesFor(s.power).includes(s.use)) return false;
  if (s.limit && !limitsFor(s.power, s.use).includes(s.limit)) return false;
  return s.power !== "pour" || !!s.substance;
};
