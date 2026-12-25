import type { GameSpec } from "@gen/spec";
import { artFamilyOf, shapeQuests, type Cond } from "@gen/spec";
import type { Concept, ConceptsOut } from "../idea/concept";
import type { IdeaParts } from "../idea/parts";
import type { DrawingsOut } from "../drawings/schema";
import type { JsonRequest } from "../providers/types";

export function fakeConcept(spec: GameSpec, over: Partial<Concept> = {}): Concept {
  const s = spec.signature;
  const main = spec.quests.find((q) => q.main);
  return {
    name: spec.meta.title, familiar: spec.meta.tagline, surprise: s?.rule ?? spec.brief.twist, minute: spec.brief.loop, onlyHere: spec.brief.fantasy,
    power: {
      id: s?.power ?? "none", substance: s?.substance ?? "none", use: s?.use ?? "tap", limit: s?.limit ?? "free", price: s?.price ?? "none", strength: s?.strength ?? 3,
      name: s?.name ?? "", rule: s?.rule ?? "", lesson: s?.lesson ?? "", finale: s?.finale ?? "mastery",
    },
    shape: spec.shape?.kind ?? "journey", shapeHow: "", steps: (main?.stages ?? []).map((x) => x.objective.type) as Concept["steps"], opening: "Already on the way.", finale: "Everything at once.",
    boss: spec.bosses[0]?.name ?? "",
    endings: (spec.endings ?? []).map((e) => ({ title: e.title, tone: e.tone ?? "mixed", when: e.if.length ? "deaths" as const : "otherwise" as const, side: "few" as const, what: e.text })),
    changes: (spec.scars ?? []).map((x) => ({ where: x.region, kind: x.kind, why: x.text })),
    people: "",
    look: { family: artFamilyOf(spec), ground: "", dark: "", light: "", accent: "", second: "", grain: 0, line: 0 },
    screen: { motif: "stencil", gauge: "cells", face: "condensed", place: "corners", motion: "ease", ink: "#f2efe8", paper: "#14161a", accent: "#e0a030", health: "", power: "", goal: "" },
    ...over,
  };
}

export const fakeConcepts = (spec: GameSpec): ConceptsOut => ({ concepts: [fakeConcept(spec)] });

type Asked = Pick<NonNullable<IdeaParts["endings"]>[number], "when" | "side" | "ref">;

function asked(c: Cond | undefined): Asked {
  if (!c) return { when: "otherwise", side: "few", ref: "" };
  if (c.test === "flag") return { when: "flag", side: "many", ref: c.ref };
  if (c.test === "tally") return { when: c.ref as Asked["when"], side: c.op === "le" ? "few" : "many", ref: "" };
  return { when: "deaths", side: "few", ref: "" };
}

const STEP_KEYS = { heist: ["choose", "take", "leave"], clock: ["task"], case: ["find", "tell"], hold: ["stand"], journey: [] } as const;

function fakeSteps(spec: GameSpec): Record<string, string> {
  const texts = shapeQuests(spec).find((q) => q.main)?.stages.map((s) => s.text) ?? [];
  return Object.fromEntries(STEP_KEYS[spec.shape!.kind].map((k, i) => [k, texts[i] ?? ""]));
}

export function fakeParts(spec: GameSpec): IdeaParts {
  const { kind: _kind, ...shape } = spec.shape ?? { kind: "journey" as const };
  return {
    twists: spec.signature?.twists ?? [], second: { power: "none", substance: "none", region: "" },
    endings: (spec.endings ?? []).map((e) => ({ title: e.title, tone: e.tone ?? "mixed", text: e.text, ...asked(e.if[0]) })),
    finales: [],
    scars: (spec.scars ?? []).map((s) => ({ ...s })),
    people: [],
    ...(spec.shape && spec.shape.kind !== "journey" ? { [spec.shape.kind]: { ...shape, ...fakeSteps(spec) } } : {}),
  } as IdeaParts;
}

export const FAKE_FIGURE: Omit<DrawingsOut["drawings"][number], "ref"> = {
  kind: "figure", w: 100, h: 120, tiles: 2.1,
  colors: [{ token: "cloth", hex: "#3a4048" }, { token: "skin", hex: "#c08a63" }, { token: "dark", hex: "#1c1b1a" }],
  parts: ([
    ["leg_back", 51, 68, -3, "M46 64 L56 64 L54 118 L48 118 Z", "dark", "M47 110 L54 110 L58 118 L47 118 Z", "cloth"],
    ["arm_back", 53, 40, -5, "M50 38 L57 38 L56 74 L51 74 Z", "cloth", "M51 73 L56 73 L56 80 L51 80 Z", "skin"],
    ["leg_front", 44, 68, 1, "M39 64 L49 64 L47 118 L41 118 Z", "dark", "M40 110 L47 110 L52 118 L40 118 Z", "cloth"],
    ["body", 47, 69, 0, "M37 36 L58 36 L60 70 L36 70 Z", "cloth", "M36 62 L60 62 L60 66 L36 66 Z", "dark"],
    ["head", 48, 32, 2, "M42 14 L56 14 L56 32 L42 32 Z", "skin", "M41 12 L56 12 L56 18 L41 18 Z", "dark"],
    ["arm_front", 41, 40, 6, "M38 38 L45 38 L44 74 L39 74 Z", "cloth", "M39 73 L44 73 L44 80 L39 80 Z", "skin"],
  ] as const).map(([id, px, py, z, d, fill, d2, fill2]) => ({ id, px, py, z, shapes: [{ d, fill, shade: 0 }, { d: d2, fill: fill2, shade: 0.1 }] })),
};

export function fakeDrawings(req: JsonRequest): DrawingsOut {
  const refs = [...req.user.split("Somebody else")[0]!.matchAll(/^- ((?:player|boss|enemy|npc|item)[^ ]*): /gm)].map((m) => m[1]!);
  return { drawings: refs.map((ref) => ({ ref, ...FAKE_FIGURE })) };
}

