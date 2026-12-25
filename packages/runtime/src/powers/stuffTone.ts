import { Stuff } from "@gen/spec";
import { atLuma, blend, lift, lumaOf, sink, type Tones } from "@gen/design";

export interface StuffTone {
  fireCore: string;
  fire: string;
  fireLow: string;
  ember: string;
  water: string;
  waterLight: string;
  ice: string;
  iceEdge: string;
  oil: string;
  oilSheen: string;
  charge: string;
  chargeCore: string;
  smoke: string;
  smokeLow: string;
  metal: string;
  metalLight: string;
  timber: string;
  timberLight: string;
  brush: string;
  brushLight: string;
  ash: string;
  heat: string;
}

const LEAN = { storybook: 0.06, grit: 0.3, ink: 0.24, minimal: 0.22 } as const;

export function stuffTone(t: Tones): StuffTone {
  const k = LEAN[t.family], flat = t.family === "ink", put = (c: string, to: string, n: number = k) => blend(c, to, n);
  const mid = (c: string, lo: number, hi: number) => atLuma(c, Math.max(lo, Math.min(hi, lumaOf(c))));
  const fire = flat ? mid(put("#f2602a", t.accent, 0.35), 0.45, 0.62) : put("#f58a2e", t.accent, k * 0.6);
  const water = mid(put("#3f86ad", t.second), 0.3, 0.52), ice = put("#c3e6f2", t.light);
  const metal = put(t.family === "storybook" ? "#7d8a98" : "#6d747c", t.ground, 0.25), timber = put("#8a5f3c", t.ground), brush = put("#8d8740", t.ground, k * 0.8);
  return {
    fireCore: put("#fff0b8", t.light, 0.3), fire, fireLow: sink(blend(fire, "#a01f10", 0.6), 0.1), ember: "#ff5a1e",
    water, waterLight: lift(water, 0.45), ice, iceEdge: lift(ice, 0.6),
    oil: put("#17131c", t.dark, 0.5), oilSheen: blend("#8f6fc4", t.second, 0.35),
    charge: put("#f2e36a", t.light, 0.12), chargeCore: "#ffffff",
    smoke: put("#8f8b8a", t.shade, 0.25), smokeLow: put("#4c484a", t.dark, 0.3),
    metal, metalLight: lift(metal, 0.4), timber, timberLight: lift(timber, 0.32), brush, brushLight: lift(brush, 0.36), ash: put("#2c2826", t.dark, 0.4), heat: "#ff6a26",
  };
}

export const stuffLightOf = (kind: number, s: StuffTone): string => (kind === Stuff.Water ? s.waterLight : kind === Stuff.Ice ? s.iceEdge : s.fire);
