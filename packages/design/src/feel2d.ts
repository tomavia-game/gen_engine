import {
  SIDE_FEEL_MODEL_IDS, SIDE_FEEL_MODELS, TOP_FEEL_MODEL_IDS, TOP_FEEL_MODELS, flatFeelView, type FeelSpec, type FlatFeelModel, type SideFeelModel, type TopFeelModel,
} from "@gen/spec";

export interface FlatFeelSignals {
  view: "side" | "top";
  text: string;
  arms: string;
  abilities: readonly string[];
  speed: number;
  jump: number;
  melee: number;
  ranged: number;
  layouts: readonly string[];
  bosses: number;
  seed: number;
  ask?: FlatFeelModel;
}

export const SIDE_FEEL_WORDS: Readonly<Record<SideFeelModel, RegExp>> = {
  side_crisp: /\b(precis\w*|exact\w*|tight|trial\w*|gauntlet\w*|spike\w*|clockwork|gear\w*|trap\w*|puzzle\w*|careful|lab\w*|robot\w*|circuit\w*|factory|machine\w*|pixel\w*|retro|tower\w*|needle\w*)\b/g,
  side_floaty: /\b(dream\w*|cloud\w*|sky|skies|float\w*|moon\w*|balloon\w*|feather\w*|spirit\w*|ghost\w*|bubble\w*|gentle|cozy|cosy|soft|star\w*|drift\w*|whimsical|fairy|fairies|kite\w*|petal\w*|lullab\w*)\b/g,
  side_heavy: /\b(armou?r\w*|giant\w*|mech\w*|golem\w*|stone|iron|grim|castle\w*|tank\w*|heavy|brute\w*|viking\w*|ogre\w*|dwar\w+|forge\w*|anvil\w*|crypt\w*|fortress\w*|siege|titan\w*|undead)\b/g,
  side_slick: /\b(ice|icy|frost\w*|frozen|slid\w*|slip\w*|skat\w*|speed\w*|racer\w*|courier\w*|wind\w*|sled\w*|momentum|rush\w*|surf\w*|glacier\w*|river\w*|rail\w*|slope\w*|downhill|oil\w*)\b/g,
  side_punchy: /\b(brawl\w*|fist\w*|ninja\w*|punch\w*|combo\w*|fight\w*|arena\w*|sword\w*|blade\w*|slash\w*|samurai|fury|strik\w*|martial|duel\w*|gladiator\w*|rival\w*|hunter\w*|claw\w*|revenge|vengeance)\b/g,
};

export const TOP_FEEL_WORDS: Readonly<Record<TopFeelModel, RegExp>> = {
  top_crisp: /\b(precis\w*|exact\w*|puzzle\w*|maze\w*|trap\w*|retro|pixel\w*|grid|tactic\w*|dodg\w*|bullet\w*|lab\w*|robot\w*|circuit\w*|vault\w*|clockwork|cellar\w*|tomb\w*|archer\w*|marksman)\b/g,
  top_glide: /\b(ghost\w*|spirit\w*|ice|icy|frost\w*|frozen|float\w*|hover\w*|boat\w*|sail\w*|water\w*|dream\w*|skat\w*|drift\w*|fish\w*|swim\w*|sea|lake\w*|cloud\w*|mist\w*|wisp\w*|moth\w*)\b/g,
  top_heavy: /\b(armou?r\w*|giant\w*|mech\w*|golem\w*|tank\w*|iron|heavy|brute\w*|viking\w*|ogre\w*|bear\w*|siege|war|warlord\w*|fortress\w*|dwar\w+|forge\w*|stone|titan\w*|bull\w*|ox)\b/g,
  top_scrappy: /\b(brawl\w*|fist\w*|rogue\w*|thief|thieves|bandit\w*|street\w*|scrap\w*|fight\w*|arena\w*|rat\w*|gang\w*|sword\w*|blade\w*|nimble|alley\w*|pirate\w*|claw\w*|knife|knives|dagger\w*|raid\w*)\b/g,
  top_runner: /\b(courier\w*|messenger\w*|deliver\w*|runner\w*|explor\w*|wander\w*|journey\w*|travel\w*|road\w*|route\w*|horse\w*|scout\w*|trail\w*|expedition\w*|pilgrim\w*|ranger\w*|postal|letter\w*|herd\w*|shepherd\w*|caravan\w*)\b/g,
};

export const FLAT_FEEL_PICK = { prior: 1, word: 2, wordCap: 3, margin: 1, second: 0.6, tierMin: 2, tierMax: 4 } as const;

const HEAVY_BODY = /\b(armou?r\w*|tank\w*|mech\w*|giant\w*|brute\w*|hulking|heavy|juggernaut\w*|golem\w*|burly|towering|knight\w*)\b/;
const LIGHT_BODY = /\b(nimble|light|quick|swift|agile|small|kid|child|fox|cat|rabbit|sprite|feather\w*|scout\w*|thief|thieves|lithe|tiny|mouse|bird)\b/;
const HARD_HIT = /\b(hammer\w*|maul\w*|cannon\w*|club\w*|axe\w*|greatsword\w*|shotgun\w*|mace\w*|boulder\w*|bomb\w*|anvil\w*|wrecking)\b/;
const SOFT_HIT = /\b(feather\w*|toy|water|foam|bubble\w*|pillow\w*|sling\w*|spark\w*|pea ?shooter\w*|wand\w*|brush\w*|lantern\w*)\b/;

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

function sideSignal(s: FlatFeelSignals, text: string): Record<SideFeelModel, number> {
  const out = {} as Record<SideFeelModel, number>;
  for (const m of SIDE_FEEL_MODEL_IDS) out[m] = Math.min(FLAT_FEEL_PICK.wordCap, hits(SIDE_FEEL_WORDS[m], text)) * FLAT_FEEL_PICK.word;
  const has = (a: string) => s.abilities.includes(a);
  const meleeOnly = s.melee > 0 && s.ranged === 0;
  out.side_crisp += (has("wall_jump") ? 1 : 0) + (s.ranged > s.melee ? 1 : 0) + (s.layouts.filter((l) => l === "side_vertical").length >= 2 ? 1 : 0);
  out.side_floaty += (has("double_jump") ? 1 : 0) + (has("glide") ? 2 : 0) + (s.jump >= 4 ? 1 : 0);
  out.side_heavy += (s.speed <= 2 ? 2 : 0) + (has("ground_pound") ? 2 : 0) - (s.speed >= 4 ? 2 : 0);
  out.side_slick += (s.speed >= 4 ? 2 : 0) + (has("dash") && has("sprint") ? 1 : 0) - (s.speed <= 2 ? 2 : 0);
  out.side_punchy += (meleeOnly ? 2 : 0) + (s.bosses >= 2 ? 1 : 0) + (s.layouts.includes("side_arena") ? 1 : 0);
  return out;
}

function topSignal(s: FlatFeelSignals, text: string): Record<TopFeelModel, number> {
  const out = {} as Record<TopFeelModel, number>;
  for (const m of TOP_FEEL_MODEL_IDS) out[m] = Math.min(FLAT_FEEL_PICK.wordCap, hits(TOP_FEEL_WORDS[m], text)) * FLAT_FEEL_PICK.word;
  const has = (a: string) => s.abilities.includes(a);
  const meleeOnly = s.melee > 0 && s.ranged === 0;
  out.top_crisp += (s.ranged > s.melee ? 2 : 0) + (s.layouts.filter((l) => l === "top_dungeon").length >= 2 ? 1 : 0);
  out.top_glide += has("swim") ? 1 : 0;
  out.top_heavy += (s.speed <= 2 ? 2 : 0) - (s.speed >= 4 ? 2 : 0);
  out.top_scrappy += (meleeOnly ? 2 : 0) + (has("dash") ? 1 : 0) + (s.bosses >= 2 ? 1 : 0);
  out.top_runner += (has("sprint") ? 2 : 0) + (s.layouts.filter((l) => l === "top_overworld").length >= 2 ? 2 : 0) + (s.speed >= 4 ? 1 : 0) - (s.speed <= 2 ? 2 : 0);
  return out;
}

export function flatFeelSignal(s: FlatFeelSignals): Partial<Record<FlatFeelModel, number>> {
  const text = `${s.text} ${s.arms}`.toLowerCase();
  return s.view === "side" ? sideSignal(s, text) : topSignal(s, text);
}

function tier(base: number, up: boolean, down: boolean): number {
  return Math.max(FLAT_FEEL_PICK.tierMin, Math.min(FLAT_FEEL_PICK.tierMax, base + (up ? 1 : 0) - (down ? 1 : 0)));
}

export function chooseFlatFeel(s: FlatFeelSignals): FeelSpec {
  const ids: readonly FlatFeelModel[] = s.view === "side" ? SIDE_FEEL_MODEL_IDS : TOP_FEEL_MODEL_IDS;
  const text = s.text.toLowerCase();
  const arms = s.arms.toLowerCase();
  const weight = tier(3, HEAVY_BODY.test(text), LIGHT_BODY.test(text));
  const kick = tier(3, HARD_HIT.test(arms), SOFT_HIT.test(arms));
  const tiers = { ...(weight !== 3 ? { weight } : {}), ...(kick !== 3 ? { kick } : {}) };
  if (s.ask && flatFeelView(s.ask) === s.view && (Object.hasOwn(SIDE_FEEL_MODELS, s.ask) || Object.hasOwn(TOP_FEEL_MODELS, s.ask))) return { model: s.ask, ...tiers };
  const signal = flatFeelSignal(s);
  const score = (m: FlatFeelModel) => FLAT_FEEL_PICK.prior + (signal[m] ?? 0);
  const top = Math.max(...ids.map(score));
  const close = ids.filter((m) => score(m) >= top - FLAT_FEEL_PICK.margin);
  const h = hash(`${s.seed}:${text}`);
  const model = close[h % close.length]!;
  const second = ids
    .filter((m) => m !== model && (signal[m] ?? 0) > 0 && score(m) >= score(model) * FLAT_FEEL_PICK.second)
    .sort((a, b) => score(b) - score(a) || ids.indexOf(a) - ids.indexOf(b))[0];
  const axis = second ? ((h >>> 8) % 2 === 0 ? { camera: second } : { impact: second }) : {};
  return { model, ...axis, ...tiers };
}
