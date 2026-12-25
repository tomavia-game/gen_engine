import {
  HUD_MOTIF_IDS, HudDesign, type ArtFamily, type GameSpec, type HudFace, type HudGauge, type HudMotif, type HudMotion, type HudPlace, type PowerId, type ShapeId,
} from "@gen/spec";
import { AA_SHAPE, AA_TEXT, INK_FLOOR, contrastOf, farEnd, isDark, mixHex, readableOn, saturationOf, towardGrey } from "./contrast";
import { paletteById } from "./palettes";
import { stableHash } from "./stableHash";

interface MotifRule {
  words: RegExp;
  shapes: Partial<Record<ShapeId, number>>;
  art: Partial<Record<ArtFamily, number>>;
  powers: readonly PowerId[];
  faces: readonly HudFace[];
  gauges: readonly HudGauge[];
  places: readonly HudPlace[];
  motions: readonly HudMotion[];
  papers: readonly string[];
  tint: number;
}

export const MOTIF_RULES: Readonly<Record<HudMotif, MotifRule>> = {
  instrument: {
    words: /\b(submarines?|submersibles?|trains?|railway|locomotives?|aircraft|airships?|cockpit|engines?|reactors?|pressure|depth|divers?|deep[- ]sea|lighthouse|factory|pumps?|boilers?|mines?|miners?|machines?|clockwork|turbines?|hull)\b/g,
    shapes: { clock: 2, hold: 1 }, art: { grit: 1 }, powers: ["time_stop", "pour"],
    faces: ["wide", "condensed"], gauges: ["dial", "dial", "column"], places: ["bottom", "corners"], motions: ["mechanical", "snap"], papers: ["#0d1312", "#15120d", "#0c1218"], tint: 0.2,
  },
  blueprint: {
    words: /\b(heists?|vaults?|banks?|architects?|architecture|engineers?|bridges?|museums?|blueprints?|robber(y|s)|rob|thie(f|ves)|safe|scaffold\w*|plans?|floor plans?|prison|escape)\b/g,
    shapes: { heist: 4, hold: 1 }, art: { minimal: 1, ink: 1 }, powers: ["gravity_flip", "size_shift"],
    faces: ["mono", "condensed"], gauges: ["cells", "bar"], places: ["corners", "left"], motions: ["snap", "mechanical"], papers: ["#0f2f57", "#12324a", "#e9eef0"], tint: 0.12,
  },
  dossier: {
    words: /\b(detectives?|murder\w*|cases?|police|spy|spies|agents?|witness(es)?|suspects?|interrogat\w*|archives?|evidence|files?|missing|inspector|investigat\w*|noir|informants?|clues?)\b/g,
    shapes: { case: 4, heist: 1 }, art: { ink: 1, grit: 1 }, powers: ["recall"],
    faces: ["slab", "mono"], gauges: ["count", "bar"], places: ["right", "corners"], motions: ["snap", "still"], papers: ["#e8dfc9", "#ddd4bd", "#efe9da"], tint: 0.08,
  },
  signal: {
    words: /\b(radios?|signals?|broadcasts?|transmissions?|static|horror|space|stations?|haunt\w*|tapes?|satellites?|antennas?|frequenc(y|ies)|void|orbit\w*|abandoned|derelict|voices?|anomal(y|ies))\b/g,
    shapes: { clock: 2 }, art: { grit: 1, minimal: 1 }, powers: ["time_stop", "world_swap", "recall"],
    faces: ["mono", "wide"], gauges: ["pulse"], places: ["bottom", "corners", "rim"], motions: ["flicker"], papers: ["#070b0a", "#0a0a10", "#0c0708"], tint: 0.16,
  },
  stencil: {
    words: /\b(wars?|riots?|salvage\w*|scav\w*|wastelands?|surviv\w*|barricades?|sieges?|militias?|scrap|zombies?|outbreak|evacuat\w*|checkpoints?|infected|raiders?|bunkers?|trench(es)?|soldiers?|convoys?)\b/g,
    shapes: { hold: 4 }, art: { grit: 2 }, powers: ["pour"],
    faces: ["stencil"], gauges: ["cells", "bar"], places: ["bottom", "left"], motions: ["snap"], papers: ["#23241c", "#c9c1a6", "#2a211a"], tint: 0.18,
  },
  ledger: {
    words: /\b(trad(e|er|ers|ing)|merchants?|smuggl\w*|debts?|mafia|mobs?|mobsters?|casinos?|markets?|money|bookies?|ports?|docks?|gangs?|loans?|cargo|syndicates?|famil(y|ies)|rackets?)\b/g,
    shapes: { heist: 1, clock: 1 }, art: { grit: 1, ink: 1 }, powers: [],
    faces: ["serif", "slab"], gauges: ["count", "column"], places: ["left", "top"], motions: ["ease", "still"], papers: ["#f0ead9", "#1c2620", "#ebe6d8"], tint: 0.08,
  },
  carved: {
    words: /\b(ruins?|temples?|gods?|tombs?|ancient|stones?|cathedrals?|monaster(y|ies)|shrines?|myths?|kings?|queens?|castles?|crypts?|dungeons?|relics?|priests?|oracles?|titans?)\b/g,
    shapes: { journey: 1 }, art: { grit: 1 }, powers: ["gravity_flip", "size_shift"],
    faces: ["serif", "wide"], gauges: ["column", "cells"], places: ["rim", "bottom"], motions: ["still", "ease"], papers: ["#2b2a28", "#b9b2a4", "#24262a"], tint: 0.2,
  },
  glass: {
    words: /\b(labs?|laborator(y|ies)|clinics?|future|futuristic|dreams?|androids?|clones?|corporat\w*|cyber\w*|neon|simulations?|hologra\w*|quantum|experiments?|scientists?|sterile|hospitals?|sleep\w*)\b/g,
    shapes: { heist: 1 }, art: { minimal: 2 }, powers: ["world_swap", "size_shift"],
    faces: ["grotesk", "wide"], gauges: ["bar", "thread"], places: ["top", "right"], motions: ["ease"], papers: ["#0e1a24", "#eef4f6", "#161427"], tint: 0.2,
  },
  poster: {
    words: /\b(revolutions?|revolutionar(y|ies)|chases?|races?|racers?|racing|sports?|rebels?|rebellion|uprising|punks?|boxers?|box(ing)?|fighters?|streets?|protests?|gladiators?|arenas?|riders?|couriers?|strike)\b/g,
    shapes: { clock: 1 }, art: { ink: 2 }, powers: ["gravity_flip"],
    faces: ["condensed", "grotesk"], gauges: ["bar", "count"], places: ["corners", "top"], motions: ["snap"], papers: ["#111111", "#f1ead8", "#c8231c"], tint: 0.06,
  },
  thread: {
    words: /\b(quiet\w*|lonel(y|iness)|alone|silen(ce|t)|grie(f|ving)|snow\w*|memor(y|ies)|drift\w*|seas?|letters?|walks?|wander\w*|solitude|strange|moons?|winter|lost|goodbye|gentle)\b/g,
    shapes: { journey: 1 }, art: { minimal: 1, storybook: 1 }, powers: ["recall", "world_swap"],
    faces: ["serif", "grotesk"], gauges: ["thread"], places: ["rim", "bottom", "top"], motions: ["ease", "still"], papers: ["#14171c", "#f3f1ec", "#1b1720"], tint: 0.24,
  },
};

const GENRE_LEAN: Readonly<Record<string, HudMotif>> = { survive: "stencil", boss: "poster", flag: "poster", quest: "thread" };
const WORD_POINTS = 2;
const WORD_CAP = 6;

export function worldWords(spec: GameSpec): string {
  const s = spec.shape;
  return [
    spec.meta.synopsis, spec.meta.tone, spec.brief.loop, spec.brief.fantasy, spec.brief.twist, spec.text?.goal ?? "",
    ...spec.regions.map((r) => r.name), spec.signature?.name ?? "", spec.signature?.rule ?? "",
    s?.kind === "clock" ? s.what : s?.kind === "case" ? s.question : "",
  ].join(" ").toLowerCase();
}

export function motifScores(spec: GameSpec): Record<HudMotif, number> {
  const text = worldWords(spec);
  const family = spec.look.art?.family;
  const power = spec.signature?.power;
  return Object.fromEntries(HUD_MOTIF_IDS.map((id) => {
    const r = MOTIF_RULES[id];
    const words = new Set(text.match(r.words) ?? []);
    const score = Math.min(WORD_CAP, words.size * WORD_POINTS)
      + (spec.shape ? r.shapes[spec.shape.kind] ?? 0 : 0)
      + (family ? r.art[family] ?? 0 : 0)
      + (power && r.powers.includes(power) ? 1 : 0)
      + (GENRE_LEAN[spec.win.kind] === id ? 0.5 : 0);
    return [id, score];
  })) as Record<HudMotif, number>;
}

export function motifFor(spec: GameSpec): HudMotif {
  const scores = motifScores(spec);
  const best = Math.max(...HUD_MOTIF_IDS.map((m) => scores[m]));
  const tied = HUD_MOTIF_IDS.filter((m) => scores[m] >= best - 0.01);
  return tied[stableHash(`motif|${spec.start}|${spec.meta.seed}`) % tied.length]!;
}

interface Colours { ink: string; paper: string; accent: string }

function coloursFor(spec: GameSpec, motif: HudMotif, at: number): Colours {
  const rule = MOTIF_RULES[motif];
  const region = spec.regions.find((r) => r.id === spec.start) ?? spec.regions[0];
  const pal = paletteById(region?.palette ?? "");
  const art = spec.look.art;
  const base = rule.papers[at % rule.papers.length]!;
  const dark = isDark(base);
  const world = dark ? art?.dark ?? art?.ground ?? pal.shadow : art?.light ?? pal.haze;
  const paper = isDark(world) === dark ? mixHex(base, world, rule.tint) : base;
  const ink = mixHex(farEnd(paper), dark ? art?.light ?? pal.ambient : art?.dark ?? pal.shadow, 0.14);
  const hue = art?.accent ?? pal.accent;
  const accent = motif === "carved" ? towardGrey(mixHex(paper, farEnd(paper), 0.72), 0.35) : towardGrey(hue, 0.12);
  return { ink, paper, accent };
}

export function fitColours(c: Colours): Colours {
  const paper = contrastOf(farEnd(c.paper), c.paper) >= INK_FLOOR ? c.paper : readablePaper(c.paper);
  const ink = readableOn(c.ink, paper, INK_FLOOR);
  let accent = readableOn(c.accent, paper, AA_SHAPE);
  if (saturationOf(accent) < 0.04 && saturationOf(c.accent) >= 0.2) accent = readableOn(mixHex(c.accent, farEnd(paper), 0.4), paper, AA_SHAPE);
  return { ink, paper, accent };
}

function readablePaper(paper: string): string {
  const end = isDark(paper) || contrastOf("#ffffff", paper) >= contrastOf("#000000", paper) ? "#000000" : "#ffffff";
  for (let i = 1; i <= 20; i++) {
    const p = mixHex(paper, end, i / 20);
    if (contrastOf(farEnd(p), p) >= INK_FLOOR) return p;
  }
  return end;
}

export function designHud(spec: GameSpec): HudDesign {
  const motif = motifFor(spec);
  const rule = MOTIF_RULES[motif];
  const pick = <T>(list: readonly T[], salt: string): T => list[stableHash(`${salt}|${motif}|${spec.start}|${spec.meta.seed}`) % list.length]!;
  const colours = fitColours(coloursFor(spec, motif, stableHash(`paper|${spec.start}|${spec.meta.seed}`)));
  return {
    motif, gauge: pick(rule.gauges, "gauge"), face: pick(rule.faces, "face"), place: pick(rule.places, "place"), motion: pick(rule.motions, "motion"), ...colours,
  };
}

export interface HudDesignIssue {
  code: "missing" | "malformed" | "ink_contrast" | "accent_contrast" | "words";
  message: string;
}

const PLAIN_WORD = /^[\p{L}\p{N}][\p{L}\p{N} '&-]*$/u;

export function hudDesignIssues(raw: unknown): HudDesignIssue[] {
  if (raw === undefined || raw === null) return [{ code: "missing", message: "No design was written." }];
  const parsed = HudDesign.safeParse(raw);
  if (!parsed.success) return parsed.error.issues.map((i) => ({ code: "malformed" as const, message: `${i.path.join(".") || "design"}: ${i.message}` }));
  const d = parsed.data;
  const out: HudDesignIssue[] = [];
  const ink = contrastOf(d.ink, d.paper), accent = contrastOf(d.accent, d.paper);
  if (ink < INK_FLOOR) out.push({ code: "ink_contrast", message: `ink on paper is ${ink.toFixed(1)} to 1 and must be ${INK_FLOOR} or more` });
  if (accent < AA_SHAPE) out.push({ code: "accent_contrast", message: `accent on paper is ${accent.toFixed(1)} to 1 and must be ${AA_SHAPE} or more` });
  for (const [k, v] of Object.entries(d.words ?? {})) if (v !== undefined && !PLAIN_WORD.test(v.trim())) out.push({ code: "words", message: `words.${k} must be a plain word` });
  return out;
}

export function repairHudDesign(raw: unknown, spec: GameSpec): HudDesign {
  const parsed = HudDesign.safeParse(raw);
  if (!parsed.success) return mended(raw, designHud(spec));
  const d = parsed.data;
  const words = Object.fromEntries(Object.entries(d.words ?? {}).filter(([, v]) => v !== undefined && PLAIN_WORD.test(v.trim())).map(([k, v]) => [k, v!.trim()]));
  const { words: _old, ...rest } = d;
  return { ...rest, ...fitColours(d), ...(Object.keys(words).length ? { words } : {}) };
}

function mended(raw: unknown, base: HudDesign): HudDesign {
  if (!raw || typeof raw !== "object") return base;
  const from = raw as Record<string, unknown>;
  const kept: Record<string, unknown> = { ...base };
  for (const [k, field] of Object.entries(HudDesign.shape)) {
    const one = field.safeParse(from[k]);
    if (from[k] !== undefined && one.success) kept[k] = one.data;
  }
  const d = kept as HudDesign;
  return { ...d, ...fitColours(d) };
}

export interface HudPalette {
  dark: boolean;
  ink: string;
  paper: string;
  accent: string;
  dim: string;
  accentText: string;
  onAccent: string;
  lift: string;
  sunk: string;
  line: string;
  good: string;
  warn: string;
  bad: string;
  plate: number;
}

const PLATES = [0.8, 0.84, 0.88, 0.92, 0.95, 0.97, 1] as const;

export function hudPalette(design: Pick<HudDesign, "ink" | "paper" | "accent">): HudPalette {
  const { ink, paper, accent } = fitColours(design);
  const dark = isDark(paper);
  const lift = mixHex(paper, ink, 0.07);
  const sunk = mixHex(paper, dark ? "#000000" : ink, dark ? 0.35 : 0.13);
  const papers = [paper, lift, sunk];
  const dim = readableOn(mixHex(ink, paper, 0.32), papers, AA_TEXT);
  const accentText = readableOn(accent, papers, AA_TEXT);
  const onAccent = contrastOf(paper, accent) >= AA_TEXT ? paper : contrastOf(ink, accent) >= AA_TEXT ? ink : farEnd(accent);
  const status = (hex: string) => readableOn(hex, papers, AA_TEXT);
  const texts = [ink, dim, accentText];
  const plate = PLATES.find((a) => ["#000000", "#ffffff"].every((world) => texts.every((t) => contrastOf(t, mixHex(world, paper, a)) >= AA_TEXT))) ?? 1;
  return {
    dark, ink, paper, accent, dim, accentText, onAccent, lift, sunk, line: mixHex(paper, ink, 0.38),
    good: status("#4fae78"), warn: status("#d99a2b"), bad: status("#d8483c"), plate,
  };
}
