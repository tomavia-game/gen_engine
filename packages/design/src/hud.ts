import { HUD_AUTO_KITS, HUD_KITS, isHudKit, type GameSpec, type HudKitId, type HudNav, type HudSpec } from "@gen/spec";
import { isGenreId, type GenreId } from "./genre_ids";
import { designHud } from "./hudDesign";
import { paletteById } from "./palettes";
import { stableHash } from "./stableHash";

export type AutoKit = Exclude<HudKitId, "classic" | "made">;
type Weights = Partial<Record<AutoKit, number>>;

export const GENRE_HUD: Readonly<Record<GenreId, Weights>> = {
  action_platformer: { arcade: 3, pixel: 3, ghost: 2, storybook: 2, diegetic: 1 },
  precision_platformer: { ghost: 3, pixel: 3, arcade: 2, diegetic: 2 },
  metroidvania_lite: { ghost: 3, pixel: 3, diegetic: 2, tactical: 1, storybook: 1 },
  run_and_gun: { arcade: 3, tactical: 3, pixel: 2, diegetic: 1 },
  top_down_adventure: { storybook: 3, pixel: 3, ghost: 2, diegetic: 1, arcade: 1 },
  dungeon_crawler: { pixel: 3, ghost: 2, tactical: 2, storybook: 2, diegetic: 2 },
  roguelite_chambers: { pixel: 3, arcade: 3, tactical: 2, ghost: 2 },
  survivor_arena: { arcade: 3, pixel: 2, tactical: 2, ghost: 1 },
  twin_stick_shooter: { arcade: 3, tactical: 3, diegetic: 2, pixel: 1 },
  boss_rush: { ghost: 3, arcade: 3, tactical: 2, pixel: 2 },
  story_adventure: { storybook: 3, ghost: 3, diegetic: 2, pixel: 1 },
  cozy_exploration: { storybook: 4, ghost: 2, pixel: 2 },
  stealth_puzzle: { tactical: 3, ghost: 3, diegetic: 3, pixel: 1 },
  collectathon: { arcade: 3, storybook: 3, pixel: 2, ghost: 1 },
  city_sandbox: { tactical: 3, arcade: 3, diegetic: 3, ghost: 2 },
  survival_sandbox: { diegetic: 3, ghost: 3, storybook: 2, pixel: 2, tactical: 1 },
  open_adventure: { storybook: 3, ghost: 3, diegetic: 2, pixel: 1, arcade: 1 },
};

const THEME_HUD: Readonly<Record<GameSpec["look"]["uiTheme"], Weights>> = {
  parchment: { storybook: 2, ghost: 1 },
  minimal: { ghost: 2, tactical: 1, diegetic: 1 },
  neon: { tactical: 2, arcade: 2, diegetic: 1 },
  pixel: { pixel: 3 },
  spooky: { ghost: 2, diegetic: 2 },
  cozy: { storybook: 3, arcade: 1 },
};

const TREATMENT_HUD: Readonly<Record<string, Weights>> = {
  pixel: { pixel: 3 },
  noir: { ghost: 1, diegetic: 1, tactical: 1 },
  silhouette: { ghost: 2 },
  dream: { storybook: 1, ghost: 1 },
};

const TONE_HUD: readonly { words: RegExp; add: Weights }[] = [
  { words: /\b(cozy|cosy|gentle|warm|whimsical|sweet|cute|charming|wholesome|storybook|fairy)\b/, add: { storybook: 3, tactical: -2 } },
  { words: /\b(grim|bleak|dread|horror|eerie|haunt\w*|lonely|quiet|melanchol\w*|somber|sombre|noir)\b/, add: { ghost: 2, diegetic: 2, arcade: -2 } },
  { words: /\b(arcade|frantic|fast|loud|wild|zany|silly|funny|over the top|chaotic|punchy|bouncy)\b/, add: { arcade: 3, ghost: -1 } },
  { words: /\b(retro|8-bit|16-bit|pixel\w*|old-school|chiptune)\b/, add: { pixel: 3 } },
  { words: /\b(tactical|military|heist|spy|stealth\w*|cyber\w*|sci-fi|hard-boiled|gritty|tense|covert|mercenar\w*)\b/, add: { tactical: 2, diegetic: 1, storybook: -2 } },
];

export function guessGenre(spec: GameSpec): GenreId {
  const fights = spec.enemies.length > 0 || spec.bosses.length > 0;
  if (spec.open) {
    if (spec.open.family === "city") return "city_sandbox";
    if (spec.open.family === "survival") return "survival_sandbox";
    return "open_adventure";
  }
  const ranged = spec.weapons.find((w) => w.id === spec.player.primary)?.kind.startsWith("ranged") ?? false;
  if (!fights) return "cozy_exploration";
  if (spec.win.kind === "survive") return "survivor_arena";
  if (spec.meta.runs || (spec.lose.death === "permadeath" && spec.meta.view === "top")) return "roguelite_chambers";
  if (spec.player.aim === "twin_stick") return "twin_stick_shooter";
  if (spec.meta.view === "side") return ranged ? "run_and_gun" : "action_platformer";
  return spec.progression.xp ? "dungeon_crawler" : "top_down_adventure";
}

export interface HudHint {
  genre?: string | undefined;
  mature?: boolean | undefined;
  kit?: string | undefined;
}

export function hudScores(spec: GameSpec, hint?: HudHint): Record<AutoKit, number> {
  const genre = hint?.genre && isGenreId(hint.genre) ? hint.genre : guessGenre(spec);
  const out = Object.fromEntries(HUD_AUTO_KITS.map((k) => [k, 0])) as Record<AutoKit, number>;
  const add = (w: Weights | undefined) => {
    if (w) for (const [k, n] of Object.entries(w) as [AutoKit, number][]) out[k] += n;
  };
  add(GENRE_HUD[genre]);
  add(THEME_HUD[spec.look.uiTheme]);
  add(TREATMENT_HUD[spec.look.treatment]);
  const tone = `${spec.meta.tone} ${spec.brief.fantasy}`.toLowerCase();
  for (const t of TONE_HUD) if (t.words.test(tone)) add(t.add);
  if (spec.meta.camera === "first") add({ diegetic: 2, tactical: 1 });
  if (spec.meta.camera === "overhead" || (spec.open && !spec.meta.camera)) add({ arcade: 1, pixel: 1 });
  if (spec.meta.mature || hint?.mature) add({ storybook: -3, tactical: 1, diegetic: 1 });
  return out;
}

const BAND = 1.5;
const MAX_CANDIDATES = 3;

export function hudCandidates(spec: GameSpec, hint?: HudHint): { kit: AutoKit; weight: number }[] {
  const scores = hudScores(spec, hint);
  const ranked = (HUD_AUTO_KITS as AutoKit[]).map((kit) => ({ kit, score: scores[kit] })).sort((a, b) => b.score - a.score || a.kit.localeCompare(b.kit));
  const top = ranked[0]!.score;
  let picked = ranked.filter((r) => r.score >= top - BAND).slice(0, MAX_CANDIDATES);
  if (picked.length < 2) picked = ranked.slice(0, 2);
  const floor = picked[picked.length - 1]!.score;
  return picked.map((r) => ({ kit: r.kit, weight: 1 + (r.score - floor) }));
}

export function hudAccent(spec: GameSpec): string {
  const region = spec.regions.find((r) => r.id === spec.start) ?? spec.regions[0];
  return paletteById(region?.palette ?? "").accent;
}

export function hudNav(kit: HudKitId, spec: GameSpec): HudNav | undefined {
  if (!spec.open) return undefined;
  const drives = (spec.vehicles?.length ?? 0) > 0;
  if (kit === "ghost" || kit === "diegetic") return drives ? "map" : "compass";
  return "map";
}

export function chooseHud(spec: GameSpec, hint?: HudHint): HudSpec {
  let kit: HudKitId;
  if (hint?.kit && isHudKit(hint.kit)) kit = hint.kit;
  else {
    const list = hudCandidates(spec, hint);
    const total = list.reduce((n, c) => n + c.weight, 0);
    let at = (stableHash(`${spec.start}|${spec.meta.seed}`) / 0x100000000) * total;
    kit = list[list.length - 1]!.kit;
    for (const c of list) {
      if (at < c.weight) {
        kit = c.kit;
        break;
      }
      at -= c.weight;
    }
  }
  const out: HudSpec = { kit, accent: hudAccent(spec) };
  if (kit === "made") {
    out.design = designHud(spec);
    out.accent = out.design.accent;
  }
  const nav = hudNav(kit, spec);
  if (nav) out.nav = nav;
  return out;
}

export function hudOf(spec: GameSpec): HudSpec {
  const stored = spec.meta.hud;
  if (!stored) return chooseHud(spec);
  const auto = chooseHud(spec, { kit: stored.kit });
  const out = { ...auto, ...stored };
  return stored.kit === "made" && !stored.design && auto.design ? { ...out, design: auto.design } : out;
}

export const HUD_SHEET: readonly { id: "auto" | HudKitId; label: string; hint: string }[] = [
  { id: "auto", label: "Pick for me", hint: "We choose one that suits the game." },
  ...HUD_AUTO_KITS.map((id) => ({ id, label: HUD_KITS[id].label, hint: HUD_KITS[id].desc })),
];

export const HUD_SHEET_MADE: { id: HudKitId; label: string; hint: string } = { id: "made", label: HUD_KITS.made.label, hint: HUD_KITS.made.desc };
