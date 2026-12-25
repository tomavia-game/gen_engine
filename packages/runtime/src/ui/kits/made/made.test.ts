import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HUD_FACES, HUD_GAUGES, HUD_MOTIF_IDS, HUD_PLACES, type GameSpec, type HudDesign, type HudMotif } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { contrastOf } from "@gen/design";
import { MADE_CSS } from "../css/made";
import { kitRuntime } from "../runtime";
import { ELEMENTS, REGIONS, regionOf, type ElementId, type Layout } from "../types";
import { MadeBoss } from "./MadeBoss";
import { MadeEnd } from "./MadeEnd";
import { MadeObjective } from "./MadeObjective";
import { MadeTitle } from "./MadeTitle";
import { DEFAULT_DESIGN, PLACE_LAYOUTS, designOf, designStyle, madeDef } from "./design";

const pairs = <T,>(all: readonly T[]): [T, T][] => all.flatMap((a, i) => all.slice(i + 1).map((b): [T, T] => [a, b]));
const classes = (html: string): Set<string> => new Set([...html.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1]!.split(/\s+/)).filter((c) => /^(mo|mt|mb|me|md)-/.test(c)));
const skeleton = (html: string): string => html.replace(/>[^<]*</g, "><");

const objective = { kind: "main", title: "", step: "", line: "Get to the bridge.", next: "", why: "", dist: "30 m", timer: "", timerLow: false, count: { n: 2, of: 5, text: "2/5" }, fails: [], sides: [{ key: "s", line: "Find the ring", count: "1/2" }], more: null };
const title = { name: "The Ninth Floor", tag: "One night.", goal: "Take the deeds.", notes: [], prompt: createElement("b", null, "Start"), art: null, place: "Loading Dock" };
const boss = { entity: 1, name: "The Warden", title: "Keeper", hp: 40, maxHp: 100, phase: 0, phases: 3 } as never;
const end = { won: true, game: "The Ninth Floor", title: "Out", text: "You walked out.", tone: "mixed" as const, why: ["You chose the shaft."], others: "", stats: [["Time", "1:00"]] as const, again: null };

const draw = (motif: HudMotif): Record<string, string> => ({
  objective: renderToStaticMarkup(createElement(MadeObjective, { motif, parts: objective as never })),
  title: renderToStaticMarkup(createElement(MadeTitle, { motif, parts: title })),
  boss: renderToStaticMarkup(createElement(MadeBoss, { motif, boss })),
  end: renderToStaticMarkup(createElement(MadeEnd, { motif, parts: end })),
});

function rulesOf(motif: HudMotif): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of MADE_CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)) if (m[1]!.includes(`[data-motif="${motif}"]`)) out.set(m[1]!.replace(/\[data-motif="\w+"\]/g, "").trim(), m[2]!.trim());
  return out;
}

describe("a motif is a design, not a colour", () => {
  const drawn = new Map(HUD_MOTIF_IDS.map((m) => [m, draw(m)]));

  it("no two build the objective, the title, the boss bar or the last screen the same way", () => {
    for (const [a, b] of pairs(HUD_MOTIF_IDS)) for (const part of ["objective", "title", "boss", "end"]) {
      expect(skeleton(drawn.get(a)![part]!), `${a} and ${b}, ${part}`).not.toBe(skeleton(drawn.get(b)![part]!));
    }
  });

  it("two of them share little markup", () => {
    for (const [a, b] of pairs(HUD_MOTIF_IDS)) {
      const x = classes(Object.values(drawn.get(a)!).join("")), y = classes(Object.values(drawn.get(b)!).join(""));
      const shared = [...x].filter((c) => y.has(c)).length;
      expect(shared / Math.min(x.size, y.size), `${a} and ${b}`).toBeLessThan(0.34);
    }
  });

  it("each has its own surface for panels, buttons and slots", () => {
    for (const [a, b] of pairs(HUD_MOTIF_IDS)) {
      const x = rulesOf(a), y = rulesOf(b);
      expect(x.size, a).toBeGreaterThan(20);
      const both = [...x.keys()].filter((k) => y.has(k));
      const same = both.filter((k) => x.get(k) === y.get(k));
      expect(same.length / Math.min(x.size, y.size), `${a} and ${b}`).toBeLessThan(0.2);
    }
  });

  it("every screen keeps its words whatever the motif", () => {
    for (const m of HUD_MOTIF_IDS) {
      expect(drawn.get(m)!.objective, m).toContain("Get to the bridge.");
      expect(drawn.get(m)!.title, m).toContain("Take the deeds.");
      expect(drawn.get(m)!.boss, m).toContain("The Warden");
      expect(drawn.get(m)!.end, m).toContain("You chose the shaft.");
    }
  });
});

describe("a place is a layout", () => {
  const BAND: readonly (keyof Layout)[] = ["top", "tl", "tc", "tr"];
  const FLOOR = { open: 4, flat: 3, openTouch: 2, flatTouch: 1 } as const;
  const names = Object.keys(FLOOR) as (keyof typeof FLOOR)[];

  it("any two put several elements in different places", () => {
    for (const [a, b] of pairs(HUD_PLACES)) for (const l of names) {
      const moved = ELEMENTS.filter((e) => regionOf(PLACE_LAYOUTS[a][l], e) !== regionOf(PLACE_LAYOUTS[b][l], e));
      expect(moved.length, `${a} and ${b}, ${l}`).toBeGreaterThanOrEqual(FLOOR[l]);
    }
  });

  it("each places what a game needs, once, and keeps a touch screen's lower half clear", () => {
    const need: readonly ElementId[] = ["health", "power", "objective", "shape", "boss", "wave", "banner", "toasts", "bark", "hint"];
    for (const p of HUD_PLACES) for (const l of names) {
      const layout = PLACE_LAYOUTS[p][l];
      const all = REGIONS.flatMap((r) => layout[r] ?? []);
      expect(new Set(all).size, `${p}, ${l}`).toBe(all.length);
      for (const e of need) expect(regionOf(layout, e), `${p}, ${l}: ${e}`).not.toBeNull();
      for (const e of ["boss", "wave"] as const) expect(BAND, `${p}, ${l}: ${e}`).toContain(regionOf(layout, e));
      if (l.endsWith("Touch")) for (const r of ["ml", "mr", "bl", "br", "bottom"] as const) expect(layout[r] ?? [], `${p}, ${l}, ${r}`).toEqual([]);
    }
  });
});

describe("the design a game gets", () => {
  const game = FIXTURES.side_emberwake as GameSpec;
  const wear = (design?: HudDesign): GameSpec => ({ ...game, meta: { ...game.meta, hud: { ...game.meta.hud, kit: "made", ...(design ? { design } : {}) } as GameSpec["meta"]["hud"] } });

  it("is the one it stores, or one read from the game", () => {
    const stored: HudDesign = { ...DEFAULT_DESIGN, motif: "ledger", place: "top" };
    expect(kitRuntime(wear(stored), { touch: false }).design).toEqual(stored);
    expect(kitRuntime(wear(), { touch: false }).design).toEqual(designOf(wear()));
    for (const f of [...Object.values(FIXTURES), ...Object.values(OPEN_FIXTURES)]) expect(HUD_MOTIF_IDS).toContain(designOf(f as GameSpec).motif);
  });

  it("another kit has none", () => {
    expect(kitRuntime(game, { touch: false, force: "tactical" }).design ?? null).toBeNull();
  });

  it("can be read whatever colours were written", () => {
    const colours = ["#000000", "#ffffff", "#7f7f7f", "#ffee00", "#0000ff", "#d94a2b", "#e8dfcc"];
    for (const ink of colours) for (const paper of colours) for (const accent of colours) {
      const v = designStyle({ ...DEFAULT_DESIGN, ink, paper, accent });
      for (const t of ["--m-ink", "--m-dim", "--m-acc", "--m-good", "--m-warn", "--m-bad"]) expect(contrastOf(v[t]!, v["--m-paper"]!), `${ink} on ${paper} with ${accent}: ${t}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("has a face and a gauge for every name", () => {
    for (const face of HUD_FACES) expect(madeDef({ ...DEFAULT_DESIGN, face }).type.display.length, face).toBeGreaterThan(5);
    for (const gauge of HUD_GAUGES) expect(madeDef({ ...DEFAULT_DESIGN, gauge }).forms.power, gauge).toBe(gauge);
  });
});

describe("the made style sheet", () => {
  it("never splits one selector in two inside its brackets", () => {
    const split = [...MADE_CSS.matchAll(/([^{}]+)\{/g)].map((m) => m[1]!.trim()).filter((sel) => /:has\([^()]*&/.test(sel));
    expect(split).toEqual([]);
  });
});
