import { z } from "zod";
import { splitSentences } from "./sentences";

export const TEXT_VOICES = ["plain", "clipped", "dry", "warm", "gruff"] as const;
export type TextVoice = (typeof TEXT_VOICES)[number];

export const TEXT_DENSITIES = ["bare", "lean", "full"] as const;
export type TextDensity = (typeof TEXT_DENSITIES)[number];

export const TextStyle = z.object({
  voice: z.enum(TEXT_VOICES),
  density: z.enum(TEXT_DENSITIES),
  rules: z.number().int().min(1).optional(),
});
export type TextStyle = z.infer<typeof TextStyle>;

export const TEXT_RULES = 2;
export const TEXT_WHOLE_SENTENCES = 2;

export const TEXT_STYLE_DEFAULT: TextStyle = { voice: "plain", density: "lean" };

export function textStyleOf(spec: { meta: { text?: TextStyle } }): TextStyle {
  return spec.meta.text ?? TEXT_STYLE_DEFAULT;
}

export function writtenTextStyle(spec: { meta: { text?: TextStyle } }): TextStyle | null {
  const t = spec.meta.text;
  return t && t.density !== "full" ? t : null;
}

export const wholeSentences = (style: TextStyle | null | undefined): boolean =>
  !!style && style.density !== "full" && (style.rules ?? 1) >= TEXT_WHOLE_SENTENCES;

export const TEXT_KINDS = [
  "goal", "tagline", "synopsis", "intro", "questTitle", "questDesc", "stage", "dialogue", "choice", "bark", "smallTalk",
  "banner", "toast", "sign", "item", "boss", "ending", "note", "call", "actTitle", "actIntro",
] as const;
export type TextKind = (typeof TEXT_KINDS)[number];

export interface TextLimit {
  words: number;
  sentences: number;
}

export interface TextLimits {
  byKind: Record<TextKind, TextLimit>;
  introLines: number;
  turns: number;
  exclaims: number;
  anchors: number;
}

const L = (words: number, sentences = 1): TextLimit => ({ words, sentences });

export const TEXT_LIMITS: Record<Exclude<TextDensity, "full">, TextLimits> = {
  lean: {
    byKind: {
      goal: L(12), tagline: L(10), synopsis: L(30, 2), intro: L(14), questTitle: L(4), questDesc: L(14), stage: L(7),
      dialogue: L(20, 2), choice: L(5), bark: L(8), smallTalk: L(8), banner: L(4), toast: L(6), sign: L(10), item: L(9),
      boss: L(9), ending: L(12, 2), note: L(25, 3), call: L(16, 2), actTitle: L(4), actIntro: L(10),
    },
    introLines: 1,
    turns: 2,
    exclaims: 1,
    anchors: 2,
  },
  bare: {
    byKind: {
      goal: L(8), tagline: L(8), synopsis: L(16), intro: L(0, 0), questTitle: L(3), questDesc: L(0, 0), stage: L(5),
      dialogue: L(9), choice: L(3), bark: L(5), smallTalk: L(5), banner: L(4), toast: L(4), sign: L(6), item: L(5),
      boss: L(5), ending: L(6), note: L(12, 2), call: L(8), actTitle: L(3), actIntro: L(0, 0),
    },
    introLines: 0,
    turns: 1,
    exclaims: 0,
    anchors: 1,
  },
};

export const SENTENCE_LIMITS: Record<Exclude<TextDensity, "full">, TextLimits> = {
  lean: {
    byKind: {
      goal: L(22), tagline: L(22), synopsis: L(34, 2), intro: L(20, 2), questTitle: L(7), questDesc: L(18), stage: L(10),
      dialogue: L(26, 3), choice: L(9), bark: L(14, 2), smallTalk: L(14, 2), banner: L(8), toast: L(12), sign: L(14, 2), item: L(14, 2),
      boss: L(14, 2), ending: L(22, 2), note: L(26, 3), call: L(20, 2), actTitle: L(6), actIntro: L(16, 2),
    },
    introLines: 1,
    turns: 2,
    exclaims: 1,
    anchors: 3,
  },
  bare: {
    byKind: {
      goal: L(20), tagline: L(18), synopsis: L(26, 2), intro: L(0, 0), questTitle: L(6), questDesc: L(14), stage: L(10),
      dialogue: L(18, 2), choice: L(8), bark: L(12), smallTalk: L(12), banner: L(8), toast: L(10), sign: L(12), item: L(12),
      boss: L(12), ending: L(16, 2), note: L(20, 2), call: L(16, 2), actTitle: L(6), actIntro: L(0, 0),
    },
    introLines: 0,
    turns: 1,
    exclaims: 1,
    anchors: 2,
  },
};

export function limitsOf(style: TextStyle): TextLimits | null {
  if (style.density === "full") return null;
  return wholeSentences(style) ? SENTENCE_LIMITS[style.density] : TEXT_LIMITS[style.density];
}

export const VOICE_SENTENCE_WORDS: Record<TextVoice, number> = { plain: 12, clipped: 6, dry: 12, warm: 12, gruff: 9 };

export interface MessagePolicy {
  perMinute: number;
  burst: number;
  toasts: number;
  cards: "all" | "key" | "none";
  briefing: boolean;
  bannerLine: boolean;
  introLines: number;
  tracker: { title: boolean; where: "always" | "stall"; how: "always" | "stall"; then: boolean; side: number };
  hintDelay: number;
  stall: { pulse: number; line: number };
  ambient: boolean;
  repeat: number;
}

export const MESSAGE_POLICY: Record<TextDensity, MessagePolicy> = {
  full: {
    perMinute: Infinity, burst: Infinity, toasts: 3, cards: "all", briefing: true, bannerLine: true, introLines: 3,
    tracker: { title: true, where: "always", how: "always", then: true, side: 2 },
    hintDelay: 0, stall: { pulse: Infinity, line: Infinity }, ambient: true, repeat: Infinity,
  },
  lean: {
    perMinute: 6, burst: 3, toasts: 2, cards: "key", briefing: false, bannerLine: false, introLines: 1,
    tracker: { title: false, where: "stall", how: "stall", then: false, side: 1 },
    hintDelay: 4, stall: { pulse: 12, line: 25 }, ambient: true, repeat: 1,
  },
  bare: {
    perMinute: 3, burst: 2, toasts: 1, cards: "none", briefing: false, bannerLine: false, introLines: 0,
    tracker: { title: false, where: "stall", how: "stall", then: false, side: 0 },
    hintDelay: 6, stall: { pulse: 15, line: 40 }, ambient: false, repeat: 1,
  },
};

export interface RevealPolicy {
  wanderSeconds: number;
  wanderTiles: number;
  stillSeconds: number;
  spotSeconds: number;
  fightSeconds: number;
  closeTiles: number;
  stride: number;
}

export const REVEAL_POLICY: RevealPolicy = { wanderSeconds: 45, wanderTiles: 60, stillSeconds: 90, spotSeconds: 30, fightSeconds: 4, closeTiles: 6, stride: 4 };

export function wordCount(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length : 0;
}

export function overLimit(text: string, limit: TextLimit): "words" | "sentences" | null {
  if (wordCount(text) > limit.words) return "words";
  if (splitSentences(text).length > limit.sentences) return "sentences";
  return null;
}

export const TEXT_TELLS = ["must", "stock", "feeling", "triad", "screen", "label", "dash", "contrast", "hedge", "address", "exclaim"] as const;
export type TextTell = (typeof TEXT_TELLS)[number];

export const TELL_MEANS: Record<TextTell, string> = {
  must: "orders the player about with must, remember to, be sure to, need to or in order to",
  stock: "uses stock fantasy or noir filler",
  feeling: "narrates a feeling or the atmosphere",
  triad: "lists three things in a row",
  screen: "explains what the screen already shows (a marker, the map, a button)",
  label: "recites a title or numbered steps instead of speaking",
  dash: "uses a dash or a semicolon",
  contrast: "uses a not-just-this-but-that turn",
  hedge: "hedges or pads with a stock phrase",
  address: "addresses the player with a stock greeting",
  exclaim: "shouts with more than one exclamation mark",
};

const TELL_PATTERNS: Record<TextTell, RegExp> = {
  must: /\b(you must|must (?:first|now|be|find|go|get|stop|reach|defeat)|remember to|remember that|be sure to|make sure|don['’]?t forget|do not forget|you(?:['’]ll| will) need to|you(?:['’]ll| will) have to|you need to|in order to|feel free|it['’]?s time to|it is time to|the time has come|get ready to|prepare to|prepare yourself|are you ready|you can now|you are now able|be careful|good luck|your (?:task|mission|quest|job) is to)\b/i,
  stock: /\b(ancient|mysterious|mystical|whispers?|whispering|echo(?:es|ing)?|shadows? (?:of|lurk|gather|fall|grow|stir)|in the shadows|darkness (?:falls|rises|gathers|spreads|awaits)|destiny|fate (?:of|awaits|hangs)|realms?|awaits?|beckons?|embark|journey|adventure awaits|tapestry|delve|unravel|secrets? (?:lie|lurk|await|hidden|of the)|lurks?|looms?|never sleeps|rain[- ]slicked|nothing is (?:what|as) it seems|brave (?:hero|soul|one|traveller|traveler|adventurer)|legend(?:s|ary)? (?:say|tell|speak|has it)|once upon|long ago|evil forces|forces of (?:evil|darkness)|perilous|treacherous|untold|unspeakable|fabled|forgotten (?:land|realm|age|times?)|chosen one|only you can|hope (?:rests|lies)|in these parts|mark my words|heed (?:my|this|the))\b/i,
  feeling: /\b(you feel|you sense|you can feel|a sense of|a feeling of|the air (?:is|feels|hangs|grows|smells|tastes|hums|crackles)|silence (?:falls|hangs|settles)|eerie|ominous|foreboding|uneasy|unsettling|chills? (?:runs?|down)|heart (?:pounds|races|sinks)|something stirs|something (?:is )?watch(?:es|ing)|seems to|feels (?:like|as if|wrong|heavy)|hangs heavy|heavy with|thick with)\b/i,
  triad: /\b[\w'’-]+(?: [\w'’-]+){0,3}, [\w'’-]+(?: [\w'’-]+){0,3},? (?:and|or) [\w'’-]+/i,
  screen: /\b(markers?|mini-?map|waypoints?|on (?:your|the) map|the map shows|tracker|quest log|objective list|health bar|the hud|press(?:ing)?|buttons?|click|tap|the (?:arrow|beacon|icon|prompt) (?:shows|points|leads|marks))\b/i,
  label: /^(?:[A-Z][\w'’-]*(?: [\w'’-]+){0,5}: \S|(?:first|second|third|next|then|later|finally|after that|step \d)\b[,:])|(?:[.!?] )(?:first|next|then|later|finally|after that),/i,
  dash: /—|–| - |;/,
  contrast: /\b(not just|not only|more than just|isn['’]?t just|is not just|not merely|no mere)\b/i,
  hedge: /\b(perhaps|it seems|you (?:may|might) (?:want|wish|be able)|of course|indeed|truly|certainly|surely|as you know|needless to say|to be honest)\b/i,
  address: /(?:^|[.!?] )(?:greetings|welcome|ah|oh|well,? well|hail|hello there|hey there|ahoy|psst|listen up|listen well)\b|\b(?:travell?er|adventurer|stranger|wanderer|young one|little one|my friend|dear (?:friend|child|one))\b/i,
  exclaim: /!.*!/,
};

export interface TellHit {
  tell: TextTell;
  match: string;
}

export function maskTextNames(text: string, names: readonly string[]): string {
  let out = text;
  for (const n of [...names].filter((x) => x.trim().length > 1).sort((a, b) => b.length - a.length)) {
    out = out.split(n).join("Name");
  }
  return out;
}

export function textTells(text: string, names: readonly string[] = []): TellHit[] {
  const masked = maskTextNames(text, names);
  const out: TellHit[] = [];
  for (const tell of TEXT_TELLS) {
    const m = TELL_PATTERNS[tell].exec(masked);
    if (m) out.push({ tell, match: m[0].trim() });
  }
  return out;
}
