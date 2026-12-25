import { FEEL_MODEL_IDS, FEEL_MODELS, type FeelModel, type FeelSpec } from "@gen/spec";
import { chooseFlatFeel, type FlatFeelSignals } from "./feel2d";

export type FeelFamily = "city" | "survival" | "both" | "core";

export interface FeelSignals {
  family: FeelFamily;
  text: string;
  arms: string;
  guns: number;
  melee: number;
  long: number;
  auto: number;
  mounts: boolean;
  roofs: number;
  needs: boolean;
  stealth: boolean;
  sprint: boolean;
  seed: number;
  ask?: FeelModel;
}

export const FEEL_WORDS: Readonly<Record<FeelModel, RegExp>> = {
  heavy: /\b(horror|dread|haunt\w*|fog\w*|zombie\w*|undead|infect\w*|plague\w*|nightmare\w*|creep\w*|curse\w*|grim|bleak|asylum|scarce|eerie|rot\w*|grave\w*|crypt\w*|ghoul\w*|terror|decay\w*|ash\w*)\b/g,
  arcade: /\b(arcade|neon|frantic|chaos|chaotic|mayhem|wild|explosive|rampage|party|cartoon\w*|bright|zany|score|combo\w*|hyper\w*|carnival|loud|caper|joyride|stunt\w*|turbo|blast\w*)\b/g,
  tactical: /\b(tactical|military|soldier\w*|squad\w*|operative\w*|agent\w*|spy|spies|stealth\w*|covert|heist\w*|sniper\w*|mercenar\w*|precise|infiltrat\w*|espionage|commando\w*|recon|patrol\w*|checkpoint\w*|bunker\w*|silent)\b/g,
  momentum: /\b(parkour|rooftop\w*|runner\w*|courier\w*|free ?run\w*|speed\w*|skate\w*|agile|acrobat\w*|ninja\w*|leap\w*|vault\w*|momentum|flow\w*|dash\w*|sprint\w*|messenger\w*|chase\w*)\b/g,
  gunslinger: /\b(western|frontier|outlaw\w*|sheriff\w*|cowboy\w*|revolver\w*|saloon\w*|bount\w+|duel\w*|gunslinger\w*|ranch\w*|prairie|canyon\w*|dust\w*|posse|stagecoach\w*|rustler\w*|marshal\w*|six.?shooter\w*|mesa)\b/g,
  brawler: /\b(brawl\w*|fist\w*|martial|kung|karate|sword\w*|blade\w*|knight\w*|samurai|gladiator\w*|melee|punch\w*|hammer\w*|axe\w*|barbarian\w*|viking\w*|warrior\w*|duelist\w*|spear\w*|boxer\w*|wrestl\w*)\b/g,
  steady: /\b(explor\w*|gather\w*|farm\w*|craft\w*|cozy|cosy|calm|gentle|peaceful|wander\w*|homestead\w*|garden\w*|fish\w*|island\w*|village\w*|pastoral|quiet|settler\w*|harvest\w*|forag\w*|meadow\w*)\b/g,
};

export const FEEL_PRIOR: Readonly<Record<FeelFamily, Readonly<Record<FeelModel, number>>>> = {
  city: { heavy: 0, arcade: 2, tactical: 2, momentum: 2, gunslinger: 0, brawler: 1, steady: 1 },
  survival: { heavy: 1, arcade: 0, tactical: 0, momentum: 1, gunslinger: 0, brawler: 2, steady: 2 },
  both: { heavy: 1, arcade: 1, tactical: 1, momentum: 1, gunslinger: 0, brawler: 1, steady: 2 },
  core: { heavy: 1, arcade: 1, tactical: 0, momentum: 2, gunslinger: 0, brawler: 2, steady: 2 },
};

export const FEEL_PICK = { word: 2, wordCap: 4, margin: 1, second: 0.6, tierMin: 2, tierMax: 4 } as const;

const HEAVY_BODY = /\b(armou?r\w*|tank\w*|mech\w*|giant\w*|brute\w*|hulking|heavy|juggernaut\w*|golem\w*|burly|towering)\b/;
const LIGHT_BODY = /\b(nimble|light|quick|swift|agile|small|kid|child|fox|cat|rabbit|sprite|feather\w*|scout\w*|thief|thieves|lithe)\b/;
const HARD_KICK = /\b(shotgun\w*|magnum\w*|cannon\w*|blunderbuss\w*|launcher\w*|sawn|elephant|musket\w*|hand cannon)\b/;
const SOFT_KICK = /\b(silenced|suppressed|dart\w*|pellet\w*|air ?gun\w*|toy|water|foam|sling\w*|pea ?shooter\w*|blowpipe\w*)\b/;

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function hits(re: RegExp, text: string): number {
  return new Set(text.match(re) ?? []).size;
}

export function feelSignal(s: FeelSignals): Record<FeelModel, number> {
  const text = `${s.text} ${s.arms}`.toLowerCase();
  const out = {} as Record<FeelModel, number>;
  for (const m of FEEL_MODEL_IDS) out[m] = Math.min(FEEL_PICK.wordCap, hits(FEEL_WORDS[m], text)) * FEEL_PICK.word;
  if (s.guns === 0 && s.melee > 0) out.brawler += 3;
  if (s.guns >= 2 && s.melee <= 1) out.brawler -= 2;
  out.tactical += Math.min(2, s.long) + (s.stealth ? 2 : 0);
  out.arcade += Math.min(2, s.auto) + (s.guns >= 4 ? 1 : 0);
  out.momentum += (s.roofs >= 2 ? 2 : 0) + (s.sprint ? 1 : 0) - (s.guns >= 4 ? 1 : 0);
  out.heavy += s.needs ? (s.guns <= 1 ? 2 : 1) : 0;
  out.gunslinger += s.mounts && s.guns > 0 ? 2 : 0;
  out.steady += s.needs ? 1 : 0;
  return out;
}

export function feelScores(s: FeelSignals): Record<FeelModel, number> {
  const signal = feelSignal(s);
  const out = {} as Record<FeelModel, number>;
  for (const m of FEEL_MODEL_IDS) {
    const gunsOnly = m === "gunslinger" || m === "tactical";
    out[m] = gunsOnly && s.guns === 0 ? -1 : FEEL_PRIOR[s.family][m] + signal[m];
  }
  return out;
}

function tier(base: number, up: boolean, down: boolean): number {
  return Math.max(FEEL_PICK.tierMin, Math.min(FEEL_PICK.tierMax, base + (up ? 1 : 0) - (down ? 1 : 0)));
}

export function chooseFeel(s: FeelSignals | FlatFeelSignals): FeelSpec {
  if ("view" in s) return chooseFlatFeel(s);
  const text = s.text.toLowerCase();
  const arms = s.arms.toLowerCase();
  const weight = tier(3, HEAVY_BODY.test(text), LIGHT_BODY.test(text));
  const kick = tier(3, HARD_KICK.test(arms), SOFT_KICK.test(arms));
  const tiers = { ...(weight !== 3 ? { weight } : {}), ...(kick !== 3 && s.guns > 0 ? { kick } : {}) };
  if (s.ask && Object.hasOwn(FEEL_MODELS, s.ask)) return { model: s.ask, ...tiers };
  const scores = feelScores(s);
  const signal = feelSignal(s);
  const top = Math.max(...FEEL_MODEL_IDS.map((m) => scores[m]));
  const close = FEEL_MODEL_IDS.filter((m) => scores[m] >= top - FEEL_PICK.margin && scores[m] >= 0);
  const h = hash(`${s.seed}:${text}`);
  const model = close[h % close.length]!;
  const second = FEEL_MODEL_IDS
    .filter((m) => m !== model && signal[m] > 0 && scores[m] >= scores[model] * FEEL_PICK.second)
    .sort((a, b) => scores[b] - scores[a] || FEEL_MODEL_IDS.indexOf(a) - FEEL_MODEL_IDS.indexOf(b))[0];
  const axis = second ? ((h >>> 8) % 2 === 0 ? { camera: second } : { impact: second }) : {};
  return { model, ...axis, ...tiers };
}
