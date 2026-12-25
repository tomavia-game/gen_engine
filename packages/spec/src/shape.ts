import { z } from "zod";
import type { VocabEntry } from "./vocab";

const table = <T extends Record<string, VocabEntry>>(t: T): { readonly [K in keyof T]: VocabEntry } => t;
const ids = <T extends Record<string, unknown>>(t: T) => Object.keys(t) as [keyof T & string, ...(keyof T & string)[]];
const Id = z.string().regex(/^[a-z][a-z0-9_]{0,47}$/, "lower_snake_case id");
const Tier = z.number().int().min(1).max(5);
const Text = (max: number) => z.string().max(max);

export const SHAPES = table({
  journey: { desc: "Go from place to place toward a goal. The plainest shape: choose it only when the idea is about travelling." },
  heist: { desc: "Look a place over, choose a way in, do the job, and get out when it goes wrong. What the player learned and chose changes the job." },
  clock: { desc: "Things happen at set times whether the player is there or not. There is not time for everything, so the player chooses what to save." },
  case: { desc: "Something happened and nobody admits it. The player gathers what people say and what things show, then names somebody, and may be wrong." },
  hold: { desc: "Build up a place between attacks, then keep it standing as they get worse. What was built, and where, decides it." },
});
export type ShapeId = keyof typeof SHAPES;

export const BUILD_KINDS = table({
  wall: { desc: "Blocks a path until it is beaten down." },
  turret: { desc: "Shoots the nearest enemy in range." },
  trap: { desc: "Hurts and slows whoever steps on it." },
  lamp: { desc: "Lights the ground around it and slows what hates light." },
  mender: { desc: "Repairs what stands near it." },
  lure: { desc: "Draws enemies to itself and away from the heart." },
  source: { desc: "Gives a little of the building material every round." },
});
export type BuildKind = keyof typeof BUILD_KINDS;

const Do = z.object({
  do: z.string(),
  ref: z.string().default(""),
  n: z.number().default(0),
  at: z.string().default(""),
  text: Text(240).default(""),
});

export const HeistShape = z.object({
  kind: z.literal("heist"),
  target: z.string(),
  place: z.string(),
  out: z.string(),
  approaches: z.array(z.object({
    id: Id, name: Text(40), desc: Text(140), item: z.string().default(""), via: z.string().default(""), do: z.array(Do).max(4).default([]),
  })).min(2).max(4),
  intel: z.array(z.object({
    id: Id, name: Text(40), desc: Text(140), region: z.string(), at: z.string().default(""), from: z.string().default(""), do: z.array(Do).max(3).default([]),
  })).max(5).default([]),
  trouble: z.object({ text: Text(140), do: z.array(Do).max(5).default([]) }),
});

export const ClockShape = z.object({
  kind: z.literal("clock"),
  mode: z.enum(["once", "loop"]).default("once"),
  span: Tier.default(3),
  what: Text(60),
  moments: z.array(z.object({
    id: Id, at: z.number().int().min(1).max(10), name: Text(50), text: Text(140), saved: z.string().default(""), do: z.array(Do).max(4).default([]),
  })).min(2).max(8),
  keep: z.array(z.string()).max(8).default([]),
});

export const CaseShape = z.object({
  kind: z.literal("case"),
  question: Text(120),
  suspects: z.array(z.string()).min(3).max(6),
  culprit: z.string(),
  hearer: z.string(),
  need: z.number().int().min(1).max(6).default(3),
  clues: z.array(z.object({
    id: Id, name: Text(40), text: Text(160), points: z.string().default(""), clears: z.array(z.string()).max(3).default([]),
    from: z.enum(["person", "thing", "place"]), ref: z.string(), region: z.string(), after: z.string().default(""),
  })).min(3).max(10),
});

export const HoldShape = z.object({
  kind: z.literal("hold"),
  heart: z.string(),
  region: z.string(),
  rounds: z.number().int().min(3).max(12),
  calm: Tier.default(3),
  material: z.string(),
  builds: z.array(z.object({
    id: Id, name: Text(40), desc: Text(120), kind: z.enum(ids(BUILD_KINDS)), cost: Tier, look: Text(140).default(""),
  })).min(2).max(6),
});

export const JourneyShape = z.object({ kind: z.literal("journey") });

export const Shape = z.discriminatedUnion("kind", [JourneyShape, HeistShape, ClockShape, CaseShape, HoldShape]);
export type Shape = z.infer<typeof Shape>;
export type HeistShape = z.infer<typeof HeistShape>;
export type ClockShape = z.infer<typeof ClockShape>;
export type CaseShape = z.infer<typeof CaseShape>;
export type HoldShape = z.infer<typeof HoldShape>;

export const TALLIES = table({
  deaths: { desc: "Times the player fell." },
  kills: { desc: "Enemies the player defeated." },
  helped: { desc: "People the player did something for." },
  harmed: { desc: "People the player hurt, robbed or let down." },
  saved: { desc: "People and places the player kept safe in time." },
  lost: { desc: "People and places that were lost for good." },
  seconds: { desc: "Seconds of play so far." },
  powers: { desc: "Times the player used the signature power." },
  secrets: { desc: "Secrets found." },
  clues: { desc: "Clues found in a case." },
  alarms: { desc: "Times the player was noticed or raised the alarm." },
  built: { desc: "Things standing that the player built." },
  right: { desc: "1 when the player named the right person in a case, else 0." },
});
export type TallyId = keyof typeof TALLIES;

export const ENDING_TONES = ["bright", "mixed", "dark"] as const;
export type EndingTone = (typeof ENDING_TONES)[number];

export const CLOCK_SPAN_SECONDS: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 180, 2: 270, 3: 360, 4: 480, 5: 600 };
export const HOLD_CALM_SECONDS: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 10, 2: 15, 3: 20, 4: 28, 5: 36 };

export interface ClueView {
  id: string;
  name: string;
  text: string;
  points: string;
  clears: string[];
}

export type ShapeView =
  | { kind: "heist"; step: "scout" | "choose" | "job" | "out"; intel: { id: string; name: string; desc: string; found: boolean }[]; approaches: { id: string; name: string; desc: string; chosen: boolean; open: boolean; can: boolean; needs: string }[]; trouble: boolean }
  | { kind: "clock"; what: string; t: number; of: number; round: number; mode: "once" | "loop"; next: { id: string; name: string; in: number } | null; moments: { id: string; name: string; at: number; state: "ahead" | "saved" | "happened" }[] }
  | { kind: "case"; question: string; suspects: { npc: string; name: string; points: number; cleared: boolean }[]; clues: ClueView[]; need: number; ready: boolean; named: string; here: boolean }
  | { kind: "hold"; round: number; of: number; state: "build" | "attack" | "done"; left: number; heart: { hp: number; maxHp: number; entity: number }; material: number; pads: { id: string; x: number; y: number; built: string; hp: number }[]; at: string; coming: { ref: string; n: number }[]; from: { x: number; y: number }[]; menu: { build: string; name: string; desc: string; cost: number; can: boolean }[] };

export interface EndingView {
  id: string;
  title: string;
  text: string;
  tone: EndingTone;
  why: string[];
}
