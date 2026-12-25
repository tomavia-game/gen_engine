import { describe, expect, it } from "vitest";
import { HUD_AUTO_KITS, HUD_KIT_IDS, type GameSpec, type HudKitId } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { KITS } from "./defs";
import { kitRuntime, navLayout } from "./runtime";
import { KIT_CSS } from "./styles";
import { ELEMENTS, REGIONS, regionOf, type ElementId, type KitDef, type Layout } from "./types";

const AUTO = HUD_AUTO_KITS as readonly HudKitId[];
const PAIRS = AUTO.flatMap((a, i) => AUTO.slice(i + 1).map((b) => [KITS[a], KITS[b]] as const));
const LAYOUTS = ["open", "flat", "openTouch", "flatTouch"] as const;
const FLOOR = { open: 4, flat: 3, openTouch: 3, flatTouch: 2 } as const;
const BAND: readonly (keyof Layout)[] = ["top", "tl", "tc", "tr"];

const moved = (a: Layout, b: Layout) => ELEMENTS.filter((e) => regionOf(a, e) !== regionOf(b, e));
const differing = (a: object, b: object) => Object.keys(a).filter((k) => (a as Record<string, unknown>)[k] !== (b as Record<string, unknown>)[k]);
const city = OPEN_FIXTURES.open_saltmarrow as GameSpec;
const side = FIXTURES.side_emberwake as GameSpec;

describe("the kits are different designs", () => {
  it("there are at least five besides today's", () => {
    expect(AUTO.length).toBeGreaterThanOrEqual(5);
    expect(AUTO).not.toContain("classic");
    expect(Object.keys(KITS).sort()).toEqual([...HUD_KIT_IDS].sort());
    for (const id of HUD_KIT_IDS) expect(KITS[id].id).toBe(id);
  });

  it("any two put several elements in different places, on desktop and on phones, in open worlds and in 2D", () => {
    for (const [a, b] of PAIRS) for (const l of LAYOUTS) expect(moved(a[l], b[l]).length, `${a.id} and ${b.id}, ${l}`).toBeGreaterThanOrEqual(FLOOR[l]);
  });

  it("no kit keeps today's places", () => {
    for (const id of AUTO) for (const l of LAYOUTS) expect(moved(KITS.classic[l], KITS[id][l]).length, `${id}, ${l}`).toBeGreaterThanOrEqual(4);
  });

  it("any two draw most elements in a different form and build most screens differently", () => {
    for (const [a, b] of PAIRS) {
      expect(differing(a.forms, b.forms).length, `${a.id} and ${b.id}, forms`).toBeGreaterThanOrEqual(5);
      expect(differing(a.screens, b.screens).length, `${a.id} and ${b.id}, screens`).toBeGreaterThanOrEqual(5);
    }
    for (const key of ["title", "pause", "dead"] as const) expect(new Set(AUTO.map((id) => KITS[id].screens[key])).size, key).toBe(AUTO.length);
    for (const key of ["talk", "map", "wheel"] as const) expect(new Set(AUTO.map((id) => KITS[id].screens[key])).size, key).toBeGreaterThanOrEqual(5);
  });

  it("each has its own typefaces, type scale, panel shape and motion", () => {
    const only = (f: (k: KitDef) => string) => expect(new Set(AUTO.map((id) => f(KITS[id]))).size).toBe(AUTO.length);
    only((k) => k.type.display);
    only((k) => k.type.body);
    only((k) => JSON.stringify(k.type.scale));
    only((k) => k.shape.panel);
    only((k) => k.motion.enter);
    const values = AUTO.map((id) => KITS[id].type.scale.value);
    expect(Math.max(...values) / Math.min(...values)).toBeGreaterThan(2);
  });

  it("they do not all show the same elements", () => {
    const shown = (k: KitDef) => ELEMENTS.filter((e) => regionOf(k.open, e) && k.show[e] !== "change").join();
    expect(new Set(AUTO.map((id) => shown(KITS[id]))).size).toBeGreaterThanOrEqual(4);
    expect(AUTO.some((id) => KITS[id].nav === "compass")).toBe(true);
    expect(AUTO.some((id) => KITS[id].nav === "both")).toBe(true);
    expect(AUTO.some((id) => regionOf(KITS[id].open, "health") === "fx")).toBe(true);
    expect(AUTO.some((id) => regionOf(KITS[id].open, "weapon") === "aim")).toBe(true);
    expect(AUTO.some((id) => KITS[id].open.bottom?.length)).toBe(true);
    expect(AUTO.filter((id) => Object.values(KITS[id].show).includes("change")).length).toBeGreaterThanOrEqual(2);
  });
});

describe("every kit has a map screen of its own", () => {
  const ALL = HUD_KIT_IDS.map((id) => KITS[id]);
  const FIELDS = ["frame", "places", "placesAt", "move", "zoom", "key", "ink"] as const;

  it("no two kits share a map view, and no two share any part of its plan", () => {
    expect(new Set(ALL.map((k) => k.screens.map)).size).toBe(ALL.length);
    for (const f of FIELDS) expect(new Set(ALL.map((k) => k.mapScreen[f])).size, f).toBe(ALL.length);
    expect(Object.keys(KITS.classic.mapScreen).sort()).toEqual([...FIELDS].sort());
  });

  it("only today's kit keeps the list beside the map", () => {
    for (const id of AUTO) {
      expect(KITS[id].screens.map, id).not.toBe("modal");
      expect(KITS[id].mapScreen.places, id).not.toBe("list");
      expect(KITS[id].mapScreen.placesAt, id).not.toBe("right");
    }
    expect(KITS.classic.screens.map).toBe("modal");
  });

  it("every map view has its layout in the style sheet, and no old shared map rule is left", () => {
    for (const id of AUTO) {
      const at = `data-map="${KITS[id].screens.map}"] .gx-ow-map{`;
      expect(KIT_CSS, id).toContain(at);
      const rule = KIT_CSS.slice(KIT_CSS.lastIndexOf(at, KIT_CSS.indexOf("display:", KIT_CSS.indexOf(at))));
      expect(rule.length, id).toBeGreaterThan(0);
    }
    for (const old of ["full", "frame", "window", "sheet"]) expect(KIT_CSS).not.toContain(`data-map="${old}"`);
    expect(KIT_CSS).not.toMatch(/\.gx-ow-mapbody/);
  });
});

describe("every kit is complete", () => {
  const OPEN: readonly ElementId[] = ["health", "objective", "wanted", "money", "weapon", "vehicle", "boss", "wave", "banner", "toasts", "bark", "hint"];
  const FLAT: readonly ElementId[] = ["health", "xp", "counters", "objective", "boss", "wave", "banner", "toasts", "bark", "hint"];

  it("places what a game needs, once", () => {
    for (const id of AUTO) for (const l of LAYOUTS) {
      const layout = KITS[id][l];
      const all = REGIONS.flatMap((r) => layout[r] ?? []);
      expect(new Set(all).size, `${id}, ${l}: an element twice`).toBe(all.length);
      for (const e of l.startsWith("open") ? OPEN : FLAT) expect(regionOf(layout, e), `${id}, ${l}: ${e}`).not.toBeNull();
      if (l.startsWith("flat")) for (const e of ["map", "compass", "wanted", "money", "weapon", "vehicle", "clock"] as const) expect(regionOf(layout, e), `${id}, ${l}: ${e}`).toBeNull();
    }
  });

  it("keeps the prompt and the abilities for a keyboard and the menu buttons for a touch screen", () => {
    for (const id of AUTO) {
      for (const l of ["open", "flat"] as const) for (const e of ["prompt", "abilities"] as const) expect(regionOf(KITS[id][l], e), `${id}, ${l}: ${e}`).not.toBeNull();
      for (const l of ["openTouch", "flatTouch"] as const) {
        expect(regionOf(KITS[id][l], "menu"), `${id}, ${l}`).not.toBeNull();
        expect(regionOf(KITS[id][l], "prompt"), `${id}, ${l}`).toBeNull();
      }
    }
  });

  it("on a touch screen nothing sits on the stick or the action buttons, and the top band holds the rest", () => {
    for (const id of AUTO) for (const l of ["openTouch", "flatTouch"] as const) {
      const layout = KITS[id][l];
      for (const r of ["ml", "mr", "bl", "br", "bottom"] as const) expect(layout[r] ?? [], `${id}, ${l}, ${r}`).toEqual([]);
      for (const e of ["objective", "toasts", "banner", "menu"] as const) expect(BAND, `${id}, ${l}: ${e}`).toContain(regionOf(layout, e));
    }
  });

  it("the boss bar and the wave counter are at the top in every layout, clear of the fight (#126)", () => {
    for (const id of AUTO) for (const l of LAYOUTS) for (const e of ["boss", "wave"] as const) expect(BAND, `${id}, ${l}: ${e}`).toContain(regionOf(KITS[id][l], e));
  });

  it("a full-screen effect is only a form made for it", () => {
    for (const id of AUTO) for (const l of LAYOUTS) for (const e of KITS[id][l].fx ?? []) {
      expect(["health", "wanted"], `${id}, ${l}`).toContain(e);
      expect(["veil", "edge"], `${id}, ${l}: ${e}`).toContain(KITS[id].forms[e as "health" | "wanted"]);
    }
  });

  it("has a rule in the style sheet for every screen variant and form it names", () => {
    for (const id of AUTO) {
      expect(KIT_CSS, id).toContain(`[data-kit="${id}"]`);
      for (const [screen, variant] of Object.entries(KITS[id].screens)) if (screen !== "offer" && !["modal", "ring", "portrait"].includes(variant)) expect(KIT_CSS, `${id}: ${screen} ${variant}`).toContain(`data-${screen}="${variant}"`);
    }
    expect(KIT_CSS).not.toContain("&");
  });
});

describe("the kit a game gets", () => {
  it("is the stored kit, a forced kit, or the one chosen from the game", () => {
    const stored = { ...city, meta: { ...city.meta, hud: { kit: "pixel" as const } } };
    expect(kitRuntime(stored, { touch: false }).def.id).toBe("pixel");
    expect(kitRuntime(stored, { touch: false, force: "ghost" }).def.id).toBe("ghost");
    expect(AUTO).toContain(kitRuntime(city, { touch: false }).def.id);
    expect(kitRuntime(city, { touch: false }).def.id).toBe(kitRuntime(structuredClone(city), { touch: true }).def.id);
  });

  it("shows a minimap, a compass, both or neither as the game asks", () => {
    const has = (l: Layout, e: ElementId) => regionOf(l, e) !== null;
    for (const id of AUTO) {
      const def = KITS[id];
      for (const touch of [false, true]) {
        const base = touch ? def.openTouch : def.open;
        const map = navLayout(def, base, "map", touch);
        expect(has(map, "map"), `${id} map`).toBe(true);
        expect(has(map, "compass"), `${id} map`).toBe(def.nav === "both" && has(base, "compass"));
        const compass = navLayout(def, base, "compass", touch);
        expect([has(compass, "map"), has(compass, "compass")], `${id} compass`).toEqual([false, true]);
        const none = navLayout(def, base, "none", touch);
        expect([has(none, "map"), has(none, "compass")], `${id} none`).toEqual([false, false]);
        if (touch) expect(BAND, `${id} touch map`).toContain(regionOf(map, "map"));
      }
    }
  });

  it("a 2D game never gets a minimap or a compass, and density changes what stays on screen", () => {
    for (const id of AUTO) {
      const flat = kitRuntime({ ...side, meta: { ...side.meta, hud: { kit: id } } }, { touch: false });
      expect(regionOf(flat.layout, "map")).toBeNull();
      expect(regionOf(flat.layout, "compass")).toBeNull();
      const full = kitRuntime({ ...city, meta: { ...city.meta, hud: { kit: id, density: "full" } } }, { touch: false });
      expect(Object.values(full.show)).not.toContain("change");
      const lean = kitRuntime({ ...city, meta: { ...city.meta, hud: { kit: id, density: "lean" } } }, { touch: false });
      expect(lean.show.money).toBe("change");
      expect(regionOf(lean.layout, "clock")).toBeNull();
    }
  });
});
