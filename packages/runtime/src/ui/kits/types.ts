import type { HudGauge, HudKitId } from "@gen/spec";
import type { MapInkId } from "../open/map/inks";

export const REGIONS = ["top", "tl", "tc", "tr", "ml", "mr", "bl", "bc", "br", "bottom", "aim", "hero", "fx"] as const;
export type Region = (typeof REGIONS)[number];

export const ELEMENTS = [
  "health", "xp", "counters", "objective", "map", "compass", "wanted", "clock", "money", "weapon", "vehicle",
  "abilities", "power", "shape", "boss", "wave", "hint", "toasts", "banner", "prompt", "bark", "buttons", "menu",
] as const;
export type ElementId = (typeof ELEMENTS)[number];

export type Layout = Partial<Record<Region, readonly ElementId[]>>;

export type Show = "always" | "change";

export type FontId = "jost" | "barlow" | "jetbrains" | "kanit" | "oxanium" | "patrick" | "gochi" | "jersey15" | "pressstart";

export interface KitForms {
  health: "bar" | "line" | "cells" | "slab" | "hearts" | "pips" | "veil" | "gauge";
  objective: "card" | "line" | "ticket" | "marquee" | "note" | "box" | "made";
  map: "round" | "square" | "tilt";
  compass: "ticks" | "ruler";
  weapon: "chip" | "numerals" | "readout" | "slab" | "ticks" | "tag" | "cell" | "made";
  vehicle: "gauge" | "num" | "readout" | "slab" | "dash" | "tag" | "cell";
  wanted: "stars" | "dots" | "bars" | "edge";
  money: "chip" | "plain" | "readout" | "pop" | "tag" | "cell";
  power: HudGauge;
}

export interface KitScreens {
  title: "foot" | "poster" | "brief" | "splash" | "cinema" | "cover" | "cart" | "made";
  pause: "modal" | "veil" | "drawer" | "stack" | "rail" | "book" | "window" | "made";
  map: "modal" | "bleed" | "scope" | "stage" | "device" | "folded" | "grid" | "made";
  dead: "veil" | "fade" | "band" | "slam" | "blur" | "page" | "box" | "made";
  talk: "portrait" | "sub" | "comms" | "pop" | "bubble" | "box" | "made";
  offer: "card" | "stinger";
  wheel: "ring" | "list" | "strip" | "cards" | "window" | "made";
}

export interface KitMapPlan {
  frame: "panel" | "none" | "console" | "cabinet" | "handheld" | "paper" | "window" | "sheet";
  places: "list" | "pins" | "table" | "ribbon" | "pager" | "notes" | "cursor" | "schedule";
  placesAt: "right" | "over" | "left" | "below" | "sheet" | "margins" | "popup" | "foot";
  move: "list" | "pins" | "sweep" | "ribbon" | "pager" | "margins" | "cursor" | "schedule";
  zoom: "corner" | "rail" | "stepper" | "pad" | "stack" | "rose" | "menu" | "slider";
  key: "side" | "fold" | "strip" | "card" | "tab" | "box" | "menu" | "tabs";
  ink: MapInkId;
}

export interface KitType {
  display: string;
  body: string;
  num: string;
  scale: { label: number; body: number; value: number; title: number };
  caps: "none" | "labels" | "all";
  track: number;
}

export interface KitDef {
  id: HudKitId;
  open: Layout;
  flat: Layout;
  openTouch: Layout;
  flatTouch: Layout;
  nav: "map" | "compass" | "both";
  forms: KitForms;
  flatForms?: Partial<KitForms>;
  show: Partial<Record<ElementId, Show>>;
  type: KitType;
  fonts: readonly FontId[];
  shape: { panel: "box" | "none" | "line" | "slab" | "glass" | "paper" | "frame" | "made"; radius: number; line: number; skew: number };
  motion: { ms: number; enter: "drop" | "fade" | "focus" | "pop" | "draw" | "settle" | "step" | "flicker" | "clunk" };
  screens: KitScreens;
  mapScreen: KitMapPlan;
  flow: { intro: "pages" | "captions"; deadGuardMs: number };
}

export function regionOf(layout: Layout, el: ElementId): Region | null {
  for (const r of REGIONS) if (layout[r]?.includes(el)) return r;
  return null;
}

export function layoutFor(def: KitDef, open: boolean, touch: boolean): Layout {
  if (open) return touch ? def.openTouch : def.open;
  return touch ? def.flatTouch : def.flat;
}

export function formsFor(def: KitDef, open: boolean): KitForms {
  return open ? def.forms : { ...def.forms, ...def.flatForms };
}
