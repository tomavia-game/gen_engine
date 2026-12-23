import type { GameSummary, GameTraces, SessionTrace, TelemetryEvent } from "@gen/spec";
import type { BriefCatalog } from "./catalog";

type Ev<K extends TelemetryEvent["e"]> = Extract<TelemetryEvent, { e: K }>;

export const Q = { q: "letters", i: 1, k: "talk" } as const;

export const stage = (t: number, over: Partial<Ev<"stage">> = {}): TelemetryEvent => ({ e: "stage", t, ...Q, n: 1, main: true, ...over });
export const done = (t: number, dt: number, over: Partial<Ev<"stage_done">> = {}): TelemetryEvent => ({ e: "stage_done", t, ...Q, dt, falls: 0, n: 1, ...over });
export const stuck = (t: number, dt: number, over: Partial<Ev<"stuck">> = {}): TelemetryEvent =>
  ({ e: "stuck", t, a: "fen", x: 40, y: 12, gx: 42, gy: 12, how: "pushing", dt, mv: 80, p: ["interact"], ...Q, ...over });
export const fall = (t: number, by: string, over: Partial<Ev<"fall">> = {}): TelemetryEvent => ({ e: "fall", t, a: "fen", x: 50, y: 9, by, ...Q, ...over });
export const help = (t: number): TelemetryEvent => ({ e: "help", t, a: "fen", ...Q });
export const map = (t: number): TelemetryEvent => ({ e: "ui", t, w: "map", dt: 3, ...Q });
export const fault = (t: number, why: Ev<"fault">["why"] = "script_error"): TelemetryEvent => ({ e: "fault", t, why, a: "fen", ...Q });
export const boss = (t: number, n: number, r: Ev<"boss">["r"] = "lost", over: Partial<Ev<"boss">> = {}): TelemetryEvent => ({ e: "boss", t, ref: "warden", n, r, dt: 30, hp: 60, phase: 2, ...over });
export const quit = (t: number, over: Partial<Ev<"quit">> = {}): TelemetryEvent => ({ e: "quit", t, a: "fen", played: t, x: 41, y: 12, how: "closed", ...Q, ...over });
export const mission = (t: number, s: Ev<"mission">["s"], over: Partial<Ev<"mission">> = {}): TelemetryEvent => ({ e: "mission", t, q: "letters", i: 1, s, ...over });

let serial = 0;
export function trace(ev: TelemetryEvent[], over: Partial<SessionTrace> = {}): SessionTrace {
  serial++;
  const last = ev.reduce((t, e) => Math.max(t, e.t), 0);
  return {
    id: serial.toString(16).padStart(12, "0"), day: "2026-12-20", gv: 1, dev: "desktop", inp: ["keyboard"], r: ["2d"], scr: "l", load: "fast", fps: [0, 0, 0, 0, 100],
    played: last, wall: last, hidden: 0, idle: 0, menu: 0, seqs: "0-3", missing: 0, lost: 0, began: true, end: "quit",
    acts: { attack: 4, interact: 6 }, rebound: [], b: [{ q: 0, ev: [{ e: "begin", t: 0 }, ...ev] }], path: [], cut: 0, ...over,
  };
}

export function traces(sessions: SessionTrace[], over: Partial<GameTraces> = {}): GameTraces {
  return { v: 1, game: "gameabcd0001", generatedAt: "2026-12-21", epoch: 1, version: 1, kind: "top", difficulty: "standard", sessions, rotated: 0, notes: [], ...over };
}

export const stalled = (over: Partial<Ev<"stuck">> = {}) => trace([stage(10), stuck(60, 45, over), stuck(150, 90, over), quit(170)]);
export const winner = () => trace([stage(10), done(30, 20), { e: "end", t: 400, r: "won", played: 400, falls: 0 }], { end: "won" });

export function catalog(over: Partial<BriefCatalog> = {}): BriefCatalog {
  const talk = { objective: "talk", ref: "hermit", to: "", target: "hermit", targetName: "Hermit Sedge", targetPath: "npcs[2]", region: "fen", text: "Talk to Hermit Sedge", path: "quests[3].stages[1]" };
  const reach = { ...talk, objective: "reach", ref: "fen", target: "fen", targetName: "Sedge Fen", targetPath: "regions[2]", text: "Reach the fen", path: "quests[3].stages[0]" };
  const fight = { ...talk, objective: "defeat", ref: "warden", target: "warden", targetName: "The Warden", targetPath: "bosses[0]", text: "Defeat the Warden", path: "quests[3].stages[2]" };
  return {
    game: "gameabcd0001", version: 1, title: "The Fen Letters", view: "top", render: "2d", kind: "top", open: false, camera: "", difficulty: "standard", density: "full", gen: 1, sim: 1,
    quests: { letters: { title: "Carry the letters", main: true, mission: "", path: "quests[3]", stages: [reach, talk, fight] } },
    regions: { fen: { name: "Sedge Fen", path: "regions[2]", difficulty: 2, layout: "top_overworld" }, keep: { name: "The Keep", path: "regions[4]", difficulty: 6, layout: "top_dungeon" } },
    areas: { fen: { region: "fen", w: 120, h: 80 }, keep: { region: "keep", w: 60, h: 60 } },
    sources: {
      warden: { id: "warden", kind: "boss", name: "The Warden", path: "bosses[0]", tiers: { toughness: 3, power: 3, speed: 2 }, tier: 3, regions: ["keep"] },
      ogre: { id: "ogre", kind: "enemy", name: "Bog Ogre", path: "enemies[4]", tiers: { toughness: 5, speed: 2, power: 5 }, tier: 5, regions: ["fen"] },
      gnat: { id: "gnat", kind: "enemy", name: "Gnat", path: "enemies[1]", tiers: { toughness: 1, speed: 2, power: 1 }, tier: 2, regions: ["fen"] },
    },
    weapons: { sword: { name: "Sword", path: "weapons[0]" }, bow: { name: "Bow", path: "weapons[1]" } }, vehicles: {}, actions: ["attack", "dash", "interact"],
    bot: { stages: { "letters:1": 12 }, bosses: { warden: { attempts: 1, seconds: 40 } } }, ...over,
  };
}

export const summary = (people: number): GameSummary => ({ fared: { people } }) as unknown as GameSummary;
