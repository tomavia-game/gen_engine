import { ELEMENTS, type BossAttack, type Look } from "@gen/spec";
import { PALETTE_IDS, recipeFor, type Implies } from "@gen/design";
import { hash, rng } from "../util/text";

const BIOME_PALETTE: Record<string, string> = {
  forest: "verdant_dawn", meadow: "sunny_meadow", autumn_woods: "autumn_rust", jungle: "jungle_canopy",
  swamp: "toxic_swamp", desert: "desert_gold", beach: "sunny_meadow", snow: "snow_day", mountain: "misty_morning",
  cave: "deep_cave", crystal_cave: "crystal_glow", volcano: "lava_core", ruins: "ashen_ruin", temple: "golden_hour",
  castle: "royal_hall", dungeon: "deep_cave", crypt: "haunted_violet", haunted: "haunted_violet", village: "golden_hour",
  city: "moonlit_town", sewer: "toxic_swamp", factory: "rust_works", lab: "clean_lab", space_station: "starfield",
  alien: "alien_bloom", sky_islands: "sky_blue", underwater: "coral_reef", candyland: "candy_pop",
  library: "library_candle", farm: "sunny_meadow",
};

const LIGHTING_PALETTE: Record<string, string> = { night: "moonlit_town", dark: "deep_cave", eerie: "haunted_violet", dusk: "ember_dusk" };

export function paletteFor(biome: string, lighting: string): string {
  const byBiome = BIOME_PALETTE[biome];
  if (lighting === "night" && (biome === "snow" || biome === "mountain")) return "frost_moon";
  const p = byBiome ?? LIGHTING_PALETTE[lighting] ?? "verdant_dawn";
  return PALETTE_IDS.includes(p) ? p : PALETTE_IDS[0]!;
}

export function defaultLook(tone: string, genre: string, implies?: Implies): Look {
  const d = heuristicLook(tone, genre);
  const r = recipeFor(genre);
  if (r) {
    d.health = r.health;
    d.music = { ...r.music };
  }
  if (implies?.treatment?.[0]) d.treatment = implies.treatment[0];
  if (implies?.uiTheme?.[0]) d.uiTheme = implies.uiTheme[0];
  if (implies?.sfxKit?.[0]) d.sfxKit = implies.sfxKit[0];
  if (implies?.music?.[0]) d.music.title = implies.music[0];
  return d;
}

function heuristicLook(tone: string, genre: string): Look {
  const t = `${tone} ${genre}`.toLowerCase();
  const spooky = /horror|eerie|spooky|haunt|dark|grim|creep/.test(t);
  const cozy = /cozy|cosy|gentle|warm|wholesome|calm|relax/.test(t);
  const scifi = /space|neon|robot|cyber|sci|laser|station/.test(t);
  const intense = /precision|survivor|shooter|bullet|boss|hard|tough/.test(t);
  return {
    treatment: "painted",
    uiTheme: spooky ? "spooky" : cozy ? "cozy" : scifi ? "neon" : "parchment",
    sfxKit: spooky ? "eerie" : intense ? "crunchy" : "soft",
    health: intense ? "bar" : "hearts",
    music: {
      title: spooky ? "eerie" : cozy ? "cozy" : "adventurous",
      explore: spooky ? "mysterious" : cozy ? "serene" : "adventurous",
      combat: intense ? "frantic" : "tense",
      boss: "epic",
    },
  };
}

type Pattern = BossAttack["pattern"];

const HEAVY: readonly Pattern[] = ["slam", "leap", "laser_sweep", "spikes", "bomb_lob", "wall", "sweep_melee"];
const QUICK: readonly Pattern[] = ["charge", "fan", "aimed_burst", "ring", "dash_combo", "teleport_strike", "rain"];
const LATE: readonly Pattern[] = ["spiral", "rain", "wall", "dash_combo", "ring", "spikes"];
const STILL: readonly Pattern[] = ["charge", "dash_combo", "leap"];

export interface PhaseTheme {
  seed: number;
  movement: string;
  element: string;
}

export function defaultPhases(bossId: string, toughness: number, minion: string, theme: PhaseTheme = { seed: 1, movement: "", element: "none" }): { untilHpPct: number; attacks: BossAttack[]; bark: string }[] {
  const n = toughness >= 4 ? 3 : 2;
  const next = rng(hash(`${theme.seed}|${bossId}|${theme.movement}`));
  const used = new Set<Pattern>();
  const take = (pool: readonly Pattern[]): Pattern => {
    const fits = pool.filter((p) => theme.movement !== "stationary" || !STILL.includes(p));
    const fresh = fits.filter((p) => !used.has(p));
    const from = fresh.length ? fresh : fits;
    const p = from[Math.floor(next() * from.length)]!;
    used.add(p);
    return p;
  };
  const element = Object.hasOwn(ELEMENTS, theme.element) ? (theme.element as BossAttack["element"]) : "none";
  const known: Pattern[] = [];
  const phases = [];
  for (let i = 0; i < n; i++) {
    const last = i === n - 1;
    const fresh = [take(HEAVY), take(QUICK), ...(last ? [take(LATE)] : [])];
    const back = known.length ? [known[Math.floor(next() * known.length)]!] : [];
    known.push(...fresh);
    const attacks: BossAttack[] = [...new Set([...fresh, ...(last ? [] : back)])].map((pattern) => ({ pattern, power: Math.min(5, 2 + i), speed: Math.min(5, 2 + i), element, minion: "" }));
    if (last && minion && next() < 0.35) attacks.push({ pattern: "summon", power: 2, speed: 2, element: "none", minion });
    phases.push({ untilHpPct: last ? 0 : Math.round(100 - (100 / n) * (i + 1)), attacks, bark: "" });
  }
  return phases;
}
