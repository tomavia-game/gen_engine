import type { GameSpec, HudDesign, HudFace, HudMotif, HudMotion, HudPlace } from "@gen/spec";
import { designHud, hudPalette } from "@gen/design";
import type { FontId, KitDef, KitForms, KitType, Layout } from "../types";

const SYS = `system-ui,-apple-system,"Segoe UI",Roboto,sans-serif`;
const MONO = `ui-monospace,"SF Mono","Cascadia Mono",Menlo,Consolas,monospace`;
const GROTESK = `"Helvetica Neue",Helvetica,"Inter","Arial Nova",Arial,${SYS}`;
const NARROW = `"Barlow Condensed","Arial Narrow",${SYS}`;
const TYPED = `"JetBrains Mono",${MONO}`;
const BOOK = `"Iowan Old Style","Palatino Linotype",Palatino,Charter,Georgia,Cambria,"Caladea","Times New Roman",serif`;
const SLAB = `"Rockwell","Rockwell Nova","Roboto Slab","Caladea",Cambria,Georgia,serif`;

export interface FaceDef {
  type: KitType;
  fonts: readonly FontId[];
  weight: number;
  size: number;
}

export const FACES: Readonly<Record<HudFace, FaceDef>> = {
  grotesk: { type: { display: GROTESK, body: GROTESK, num: GROTESK, scale: { label: 0.68, body: 0.94, value: 2.1, title: 3 }, caps: "none", track: -0.02 }, fonts: [], weight: 800, size: 0.95 },
  condensed: { type: { display: NARROW, body: NARROW, num: NARROW, scale: { label: 0.78, body: 1.1, value: 2.5, title: 3.6 }, caps: "all", track: 0.01 }, fonts: ["barlow"], weight: 700, size: 1.1 },
  mono: { type: { display: TYPED, body: TYPED, num: TYPED, scale: { label: 0.66, body: 0.86, value: 1.7, title: 2.2 }, caps: "labels", track: -0.03 }, fonts: ["jetbrains"], weight: 600, size: 0.86 },
  slab: { type: { display: SLAB, body: SLAB, num: TYPED, scale: { label: 0.7, body: 0.98, value: 1.8, title: 2.7 }, caps: "none", track: 0 }, fonts: ["jetbrains"], weight: 700, size: 0.98 },
  serif: { type: { display: BOOK, body: BOOK, num: BOOK, scale: { label: 0.76, body: 1.02, value: 2, title: 2.9 }, caps: "none", track: 0.005 }, fonts: [], weight: 500, size: 1.02 },
  wide: { type: { display: `"Oxanium","Eurostile Extended",${SYS}`, body: `"Jost",${SYS}`, num: `"Oxanium",${MONO}`, scale: { label: 0.64, body: 1, value: 1.7, title: 2.3 }, caps: "all", track: 0.12 }, fonts: ["oxanium", "jost"], weight: 600, size: 0.98 },
  stencil: { type: { display: `"Stencil Std","Stencil",${NARROW}`, body: NARROW, num: `"Barlow Condensed",${TYPED}`, scale: { label: 0.8, body: 1.1, value: 2.4, title: 3.8 }, caps: "all", track: 0.04 }, fonts: ["barlow"], weight: 700, size: 1.1 },
};

interface PlaceLayouts { open: Layout; flat: Layout; openTouch: Layout; flatTouch: Layout }

const TALK = ["bark", "hint", "prompt"] as const;
const NEWS = ["boss", "wave", "banner"] as const;
const ABOVE = ["boss", "wave", "banner", "hint", "bark", "toasts"] as const;

export const PLACE_LAYOUTS: Readonly<Record<HudPlace, PlaceLayouts>> = {
  corners: {
    open: { tl: ["health", "power", "xp"], tc: ["compass", ...NEWS], tr: ["objective", "shape", "wanted"], ml: ["toasts"], bl: ["map", "clock"], bc: [...TALK, "vehicle"], br: ["counters", "money", "weapon", "abilities"] },
    flat: { tl: ["health", "power", "xp"], tc: [...NEWS], tr: ["objective", "shape"], ml: ["toasts"], bl: ["counters"], bc: [...TALK], br: ["abilities"] },
    openTouch: { tl: ["health", "power", "map"], tc: ["objective", "shape", ...ABOVE], tr: ["menu", "wanted", "money"], bc: ["weapon", "vehicle"] },
    flatTouch: { tl: ["health", "power", "shape", "xp"], tc: ["objective", ...ABOVE], tr: ["menu", "counters"] },
  },
  top: {
    open: { top: ["health", "power", "compass", "money", "clock"], tl: ["objective", "shape"], tc: [...NEWS], tr: ["wanted", "xp", "counters"], mr: ["toasts"], bl: ["map"], bc: [...TALK, "vehicle"], br: ["weapon", "abilities"] },
    flat: { top: ["health", "power", "xp", "counters"], tl: ["objective"], tr: ["shape"], tc: [...NEWS], mr: ["toasts"], bc: [...TALK], br: ["abilities"] },
    openTouch: { top: ["health", "power", "money", "menu"], tl: ["map"], tc: ["objective", "shape", ...ABOVE], tr: ["wanted"], bc: ["weapon", "vehicle"] },
    flatTouch: { top: ["health", "power", "counters", "menu"], tl: ["objective"], tr: ["shape", "xp"], tc: [...ABOVE] },
  },
  bottom: {
    open: { tl: ["objective", "shape"], tc: ["compass", ...NEWS], tr: ["map", "clock"], ml: ["toasts"], bc: [...TALK, "vehicle"], br: ["wanted"], bottom: ["health", "power", "xp", "money", "counters", "weapon", "abilities"] },
    flat: { tl: ["objective"], tc: [...NEWS], tr: ["shape"], ml: ["toasts"], bc: [...TALK], bottom: ["health", "power", "xp", "counters", "abilities"] },
    openTouch: { tl: ["map", "vehicle"], tc: ["objective", "shape", ...ABOVE], tr: ["menu", "wanted", "money", "weapon"], bc: ["health", "power"] },
    flatTouch: { tl: ["objective", "shape"], tc: [...ABOVE], tr: ["menu", "xp", "counters"], bc: ["health", "power"] },
  },
  left: {
    open: { tl: ["health", "power", "objective", "shape", "xp"], tc: ["compass", ...NEWS], tr: ["wanted", "toasts"], bl: ["money", "counters", "clock"], bc: [...TALK, "vehicle"], br: ["map", "weapon", "abilities"] },
    flat: { tl: ["health", "power", "objective", "shape"], tc: [...NEWS], mr: ["toasts"], bl: ["abilities", "counters", "xp"], bc: [...TALK] },
    openTouch: { tl: ["health", "power", "wanted", "objective"], tc: ["shape", ...ABOVE], tr: ["menu", "map"], bc: ["money", "weapon", "vehicle"] },
    flatTouch: { tl: ["health", "power", "objective"], tc: ["shape", ...ABOVE], tr: ["menu", "counters", "xp"] },
  },
  right: {
    open: { tl: ["wanted", "money"], tc: ["compass", ...NEWS], tr: ["objective", "shape", "health", "power", "xp", "counters"], ml: ["toasts"], bl: ["weapon", "vehicle", "abilities"], bc: [...TALK], br: ["map", "clock"] },
    flat: { tl: ["counters"], tc: [...NEWS], tr: ["objective", "shape", "health", "power", "xp"], ml: ["toasts"], bc: [...TALK], br: ["abilities"] },
    openTouch: { tl: ["map", "money"], tc: ["objective", "shape", ...ABOVE], tr: ["menu", "health", "power", "wanted"], bc: ["weapon", "vehicle"] },
    flatTouch: { tl: ["counters", "shape"], tc: ["objective", ...ABOVE], tr: ["menu", "health", "power", "xp"] },
  },
  rim: {
    open: { tl: ["shape", "money", "wanted"], tc: ["objective", "compass", ...NEWS], tr: ["counters", "clock", "xp"], ml: ["health"], mr: ["power", "toasts"], bl: ["map"], bc: [...TALK, "vehicle"], br: ["weapon", "abilities"] },
    flat: { tl: ["shape"], tc: ["objective", ...NEWS], tr: ["counters", "xp"], ml: ["health"], mr: ["power", "toasts"], bc: [...TALK], br: ["abilities"] },
    openTouch: { tl: ["health", "shape", "map"], tc: ["objective", ...ABOVE], tr: ["menu", "power", "wanted", "money"], bc: ["weapon", "vehicle"] },
    flatTouch: { tl: ["health", "shape", "xp"], tc: ["objective", ...ABOVE], tr: ["menu", "power", "counters"] },
  },
};

const FORMS: Omit<KitForms, "power"> = {
  health: "gauge", objective: "made", map: "square", compass: "ruler", weapon: "made", vehicle: "readout", wanted: "bars", money: "plain",
};

const ROUND_MAP: ReadonlySet<HudMotif> = new Set(["instrument", "signal", "thread", "glass"]);

const ENTER: Readonly<Record<HudMotion, KitDef["motion"]>> = {
  still: { ms: 1, enter: "fade" },
  ease: { ms: 360, enter: "fade" },
  snap: { ms: 120, enter: "draw" },
  flicker: { ms: 260, enter: "flicker" },
  mechanical: { ms: 220, enter: "clunk" },
};

const PANEL: Readonly<Record<HudMotif, KitDef["shape"]>> = {
  instrument: { panel: "made", radius: 0.5, line: 1, skew: 0 },
  blueprint: { panel: "made", radius: 0, line: 1, skew: 0 },
  dossier: { panel: "made", radius: 0.1, line: 0, skew: 0 },
  signal: { panel: "made", radius: 0, line: 0, skew: 0 },
  stencil: { panel: "made", radius: 0, line: 2, skew: 0 },
  ledger: { panel: "made", radius: 0, line: 1, skew: 0 },
  carved: { panel: "made", radius: 0, line: 3, skew: 0 },
  glass: { panel: "made", radius: 1, line: 1, skew: 0 },
  poster: { panel: "made", radius: 0, line: 0, skew: -12 },
  thread: { panel: "made", radius: 0, line: 0, skew: 0 },
};

export const DEFAULT_DESIGN: HudDesign = {
  motif: "blueprint", gauge: "cells", face: "mono", place: "corners", motion: "snap", ink: "#e8f0f6", paper: "#0f2f57", accent: "#ffb547",
};

export function madeDef(design: HudDesign): KitDef {
  const face = FACES[design.face];
  const place = PLACE_LAYOUTS[design.place];
  return {
    id: "made", ...place,
    nav: "map",
    forms: { ...FORMS, power: design.gauge, map: ROUND_MAP.has(design.motif) ? "round" : "square" },
    show: {},
    type: face.type,
    fonts: face.fonts,
    shape: PANEL[design.motif],
    motion: ENTER[design.motion],
    screens: { title: "made", pause: "made", map: "made", dead: "made", talk: "made", offer: "stinger", wheel: "made" },
    mapScreen: { frame: "sheet", places: "schedule", placesAt: "foot", move: "schedule", zoom: "slider", key: "tabs", ink: "made" },
    flow: { intro: "captions", deadGuardMs: 350 },
  };
}

export function designOf(spec: GameSpec): HudDesign {
  return spec.meta.hud?.design ?? designHud(spec);
}

export function designStyle(design: HudDesign): Record<string, string> {
  const p = hudPalette(design);
  const face = FACES[design.face];
  return {
    "--m-ink": p.ink, "--m-paper": p.paper, "--m-accent": p.accent, "--m-dim": p.dim, "--m-acc": p.accentText, "--m-on": p.onAccent,
    "--m-lift": p.lift, "--m-sunk": p.sunk, "--m-line": p.line, "--m-good": p.good, "--m-warn": p.warn, "--m-bad": p.bad,
    "--m-plate": `color-mix(in srgb, ${p.paper} ${Math.round(p.plate * 100)}%, transparent)`,
    "--m-display": face.type.display, "--m-body": face.type.body, "--m-num": face.type.num,
    "--m-weight": String(face.weight), "--m-size": String(face.size), "--m-track": `${face.type.track}em`,
    "--m-case": face.type.caps === "all" ? "uppercase" : "none", "--m-title": String(face.type.scale.title),
  };
}

export const designTone = (design: HudDesign): "dark" | "light" => (hudPalette(design).dark ? "dark" : "light");
