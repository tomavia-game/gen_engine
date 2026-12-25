import { ArtSpec, HUD_KIT_IDS, HudDesign, type GameSpec, type HudSpec } from "@gen/spec";
import type { Concept } from "../../idea/concept";
import { clip } from "../../util/text";
import { late } from "./late";

const HEX = /^#[0-9a-f]{6}$/i;
const hex = (x: string): string | undefined => (HEX.test(x.trim()) ? x.trim().toLowerCase() : undefined);
const channel = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16) / 255;
const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const light = (h: string): number => 0.2126 * linear(channel(h, 0)) + 0.7152 * linear(channel(h, 1)) + 0.0722 * linear(channel(h, 2));
export const contrast = (a: string, b: string): number => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);

const READABLE = 4.5;
const SEEN = 3;

export function artOf(c: Concept): ArtSpec {
  const l = c.look;
  let dark = hex(l.dark);
  let bright = hex(l.light);
  if (dark && bright && light(dark) > light(bright)) [dark, bright] = [bright, dark];
  const clampStep = (n: number) => Math.max(0, Math.min(5, Math.round(Number(n) || 0)));
  const ground = hex(l.ground), accent = hex(l.accent), second = hex(l.second);
  return ArtSpec.parse({
    family: l.family, ...(ground ? { ground } : {}), ...(dark ? { dark } : {}), ...(bright ? { light: bright } : {}), ...(accent ? { accent } : {}), ...(second ? { second } : {}),
    grain: clampStep(l.grain), line: clampStep(l.line),
  });
}

export function hudDesignOf(c: Concept, art: ArtSpec): HudDesign | null {
  const s = c.screen;
  const paper = hex(s.paper) ?? art.dark ?? "#14161a";
  let ink = hex(s.ink) ?? art.light ?? "#f2efe8";
  if (contrast(ink, paper) < READABLE) ink = light(paper) > 0.3 ? "#111317" : "#f5f2ea";
  let accent = hex(s.accent) ?? art.accent ?? "#ffb000";
  if (contrast(accent, paper) < SEEN) accent = art.accent && contrast(art.accent, paper) >= SEEN ? art.accent : ink;
  const word = (x: string) => clip(x, 12).trim();
  const words = Object.fromEntries((["health", "power", "goal"] as const).map((k) => [k, word(s[k])] as const).filter(([, v]) => v));
  const r = HudDesign.safeParse({ motif: s.motif, gauge: s.gauge, face: s.face, place: s.place, motion: s.motion, ink, paper, accent, ...(Object.keys(words).length ? { words } : {}) });
  return r.success ? r.data : null;
}

export function madeHud(spec: GameSpec, c: Concept, chosen: string | undefined): HudSpec | undefined {
  if (chosen && chosen !== "auto") return undefined;
  if (!HUD_KIT_IDS.includes("made")) return undefined;
  const written = hudDesignOf(c, spec.look.art ?? artOf(c));
  const design = written && late.repairHudDesign ? late.repairHudDesign(written, spec) : written ?? late.designHud?.(spec);
  return design ? { kit: "made", design } : undefined;
}
