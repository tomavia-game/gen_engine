import type { ReadyVocab } from "@gen/verify";
import type { GameSpec } from "@gen/spec";
import type { Concept } from "../idea/concept";
import type { IdeaParts } from "../idea/parts";
import { fakeConcept } from "./fakeIdea";

export const ALL_READY: ReadyVocab = {
  powers: ["gravity_flip", "time_stop", "recall", "world_swap", "size_shift", "pour"], substances: ["fire", "water", "cold", "charge", "smoke", "oil"],
  shapes: ["journey", "heist", "clock", "case", "hold"], endings: true, scars: true, memory: true,
};

export function boldConcept(spec: GameSpec, over: Partial<Concept> = {}): Concept {
  return fakeConcept(spec, {
    name: "The Night the Bridge Stood Still", surprise: "Everything stops except you, and what you were standing on stays where it was.", onlyHere: "The bridge falls while you cross it, one second at a time.",
    minute: "Stop a falling thing, stand on it, let go.",
    power: { id: "time_stop", substance: "none", use: "tap", limit: "meter", price: "noise", strength: 3, name: "Standstill", rule: "Everything stops except you.", lesson: "A shot that hangs in the air can be stood on.", finale: "escape" },
    boss: "", steps: ["reach", "activate", "collect", "escape"],
    endings: [
      { title: "Nobody Fell", tone: "bright", when: "deaths", side: "few", what: "Everyone on the bridge got off it." },
      { title: "The Bridge Is Down", tone: "dark", when: "otherwise", side: "few", what: "The bridge is in the river, and so are two carts." },
    ],
    look: { family: "ink", ground: "#22262b", dark: "#0d0f12", light: "#e8e2d4", accent: "#d8402c", second: "#5b7a86", grain: 2, line: 3 },
    screen: { motif: "instrument", gauge: "dial", face: "mono", place: "corners", motion: "ease", ink: "#e8e2d4", paper: "#0d0f12", accent: "#d8402c", health: "Nerve", power: "Standstill", goal: "Next" },
    ...over,
  });
}

export function boldParts(spec: GameSpec, over: Partial<IdeaParts> = {}): IdeaParts {
  const far = spec.regions.filter((r) => r.id !== spec.start).map((r) => r.id);
  return {
    twists: [{ region: spec.start, twist: "faster" }, { region: far[0]!, twist: "faster" }], second: { power: "none", substance: "none", region: "" },
    endings: [
      { title: "Nobody Fell", tone: "bright", text: "Everyone on the bridge got off it.", when: "deaths", side: "few", ref: "" },
      { title: "The Bridge Is Down", tone: "dark", text: "The bridge is in the river.", when: "otherwise", side: "few", ref: "" },
    ],
    scars: [{ id: "bridge_down", region: far[0]!, kind: "collapsed", text: "The bridge is in the river." }],
    people: spec.npcs.slice(0, 1).map((n) => ({ npc: n.id, minds: ["harm" as const], tells: [], leaves: false, gift: "", warm: "You came back for them.", cold: "You left them there.", hates: "" })),
    ...over,
  };
}
