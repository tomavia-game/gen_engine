export type Goal =
  | { kind: "go"; area: string; x: number; y: number; r: number; why: string; exit?: boolean; feet?: boolean; drive?: boolean; brake?: boolean }
  | { kind: "talk"; area: string; npc: string; x: number; y: number; why: string }
  | { kind: "use"; area: string; ref: string; entity?: number; x: number; y: number; why: string }
  | { kind: "smash"; area: string; entity: number; x: number; y: number; why: string }
  | { kind: "hunt"; area: string; refs: string[]; x: number; y: number; why: string }
  | { kind: "boss"; area: string; ref: string; x: number; y: number; why: string }
  | { kind: "board"; area: string; entity: number; x: number; y: number; why: string }
  | { kind: "hold"; area: string; x: number; y: number; why: string }
  | { kind: "chase"; area: string; entity: number; x: number; y: number; why: string }
  | { kind: "escape"; why: string; outrun?: boolean }
  | { kind: "push"; area: string; plate: { x: number; y: number }; block: { x: number; y: number }; why: string }
  | { kind: "mine"; area: string; x: number; y: number; why: string }
  | { kind: "craft"; recipe: string; n: number; why: string; station?: { x: number; y: number } }
  | { kind: "place"; area: string; item: string; x: number; y: number; why: string }
  | { kind: "feed"; area: string; entity: number; x: number; y: number; why: string }
  | { kind: "fish"; area: string; x: number; y: number; wx: number; wy: number; why: string }
  | { kind: "sleep"; area: string; x: number; y: number; why: string }
  | { kind: "skill"; name: string; why: string }
  | { kind: "stuck"; why: string; note: string };

export const goalKey = (g: Goal): string => {
  switch (g.kind) {
    case "talk": return `talk:${g.area}:${g.npc}`;
    case "use": return `use:${g.area}:${g.ref}`;
    case "smash": case "board": case "chase": case "feed": return `${g.kind}:${g.entity}`;
    case "hunt": return `hunt:${g.area}:${g.refs.join(",")}`;
    case "boss": return `boss:${g.ref}`;
    case "escape": return "escape";
    case "skill": return `skill:${g.name}:${g.why}`;
    case "craft": return `craft:${g.recipe}`;
    case "place": return `place:${g.item}:${Math.floor(g.x)},${Math.floor(g.y)}`;
    case "push":
      return `push:${g.area}:${Math.floor(g.plate.x)},${Math.floor(g.plate.y)}`;
    case "mine": return `mine:${Math.floor(g.x)},${Math.floor(g.y)}`;
    case "stuck": return `stuck:${g.why}`;
    default: return `${g.kind}:${g.area}:${Math.round(g.x)},${Math.round(g.y)}`;
  }
};

export interface OpenStuck {
  area: string;
  x: number;
  y: number;
  district: string;
  objective: string;
  note: string;
}

export interface OpenRunResult {
  outcome: "done" | "won" | "timeout" | "softlock" | "lost" | "error" | "failed";
  seconds: number;
  cpuMs: number;
  deaths: number;
  retries: number;
  drills?: number;
  drove: number;
  unplayed?: number[];
  guideFaults?: import("./guidewatch").GuideFault[];
  shortRaces?: number[];
  stuck?: OpenStuck;
  error?: string;
  log: string[];
}
