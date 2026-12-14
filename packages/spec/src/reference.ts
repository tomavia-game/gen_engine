/**
 * Reference cards: what a published game is made of, kept so later games can learn from
 * it (docs/feedback/streams/f-gallery.md, docs/REFERENCES.md).
 *
 * A card is written when a version of a game is published. It records what the game is,
 * which art it used, which proven combinations it is made of and how verification went.
 * During generation the pipeline retrieves the closest cards and builds a ReferencePack
 * from those that are close enough; below the threshold nothing is used.
 *
 * No story text. A card never holds a name, a line of dialogue, quest text, the title,
 * the synopsis or anything from the story bible, and no entity id (ids are derived from
 * names). Everything in it is one of: a vocabulary id, a tier or number, a library asset
 * id, a URL of a sprite, an axis option id, a lowercase keyword of the creator's request,
 * or look tags (the visual description an entity was matched to art with). The type has
 * no free-text field besides `look` and `concept` on purpose; `concept` is assembled by
 * code from axis ids and keywords, never copied from a model's prose.
 *
 * One narrow exception: `taken` (design review 1, ruling 21). It holds the game's own proper
 * names (hero, places, cast, quest titles, title) and exists ONLY so later games can be told
 * not to repeat them. It is never copied into a ReferencePack, never shown to a model as
 * something to use (only in the "names already used" block, as names to avoid), and follows
 * the mature rule: the names of a card made with the 18+ confirmation never reach a job made
 * without it. The no-story-text tests exempt exactly the `taken` paths.
 */
import type { Asset } from "./assets";

export const REFERENCE_CARD_VERSION = 1;

/** The kinds of thing a piece of art was chosen for. Never an entity id. */
export type ReferenceRole = "player" | "enemy" | "boss" | "npc" | "item" | "weapon" | "object" | "vehicle" | "creature" | "ped";

/** One entity's art: what it was described as and what was chosen. */
export interface ReferenceArt {
  role: ReferenceRole;
  /** The vocabulary id behind the entity when it has one (enemy archetype, boss movement, object type, weapon kind, vehicle kind). */
  vocab?: string;
  /** The entity's look tags: a visual description, not story. */
  look: string;
  /** Library asset id. */
  asset: string;
  hue?: number;
}

/** A sprite generated for the game, reusable as it is. */
export interface ReferenceSprite {
  role: ReferenceRole;
  vocab?: string;
  /** What the sprite was asked to show (the look tags it was generated from). */
  look: string;
  url: string;
  /**
   * The manifest entry a bundle needs to draw it (frames, size, facing), with `id`
   * rewritten to `ref:<gameId>:<n>` and `name` to the look tags, so nothing name-derived is left.
   */
  asset: Asset;
}

/** A world slot's choice: keys are biome and role based (`terrain:forest:ground`), never entity ids. */
export interface ReferenceWorldArt {
  slot: string;
  asset: string;
}

/** An enemy as proven: archetype and tiers only. */
export interface ReferenceEnemy {
  archetype: string;
  toughness: number;
  speed: number;
  power: number;
  aggression: number;
  element: string;
  flying: boolean;
  /** Id of a library gameplay element or the name-free steps of a custom behaviour, when it had one. */
  element_id?: string;
}

export interface ReferenceBoss {
  movement: string;
  toughness: number;
  flying: boolean;
  phases: { untilHpPct: number; attacks: { pattern: string; power: number; speed: number; element: string }[] }[];
  /** Balance multipliers verification settled on for this fight (keys with the boss id removed). */
  balance?: Record<string, number>;
  /** How the mid-skill bot fared: seconds, health lost, attempts. */
  fight?: { seconds: number; hpLostPct: number; attempts: number };
}

/** A region's make-up: layout, biome, pacing and enemy mix by archetype. */
export interface ReferenceRegion {
  layout: string;
  biome: string;
  size: string;
  difficulty: number;
  lighting: string;
  weather: string;
  beats: string[];
  /** Enemy mix: indexes into `made.enemies` with weights. */
  mix: { enemy: number; weight: number }[];
  /** Index into `made.bosses`, or -1. */
  boss: number;
  waves?: { count: number; seconds: number };
  /** Open worlds: the district set-up. */
  district?: { style: string; density: number; traffic: number; peds: number; water: string; safe: boolean };
}

/** Open worlds: the name-free shape of the sandbox. */
export interface ReferenceOpen {
  family: string;
  camera?: string;
  /** Which opt-in systems the game used (explore, life, needs, story, jobs, properties, creatures...). */
  systems: string[];
  vehicles: { kind: string; speed: number; handling: number; toughness: number }[];
  /** Recipe ladder: tool tier and ingredient count per recipe, station kind when it needs one. */
  recipes: { tier: number; inputs: number; station: string }[];
  /** Missions as objective-type sequences, with whether the bot proved them as written. */
  missions: { story: boolean; objectives: string[]; fails: string[]; outcome: "proven" | "simplified" | "cut" }[];
}

export interface ReferenceCard {
  v: typeof REFERENCE_CARD_VERSION;
  gameId: string;
  /** The published version the card describes. */
  version: number;
  /** When the card was written (ms). */
  at: number;
  /** Made with the creator's 18+ confirmation. Such a card is never used for a game made without it. */
  mature: boolean;

  /**
   * The game's own proper names, kept only so later games avoid them (see the header). Absent on
   * cards written before it existed. Never copied into a ReferencePack.
   */
  taken?: ReferenceTaken;

  /** What the game is. */
  what: {
    kind: "regional" | "open";
    view: "side" | "top";
    render: "2d" | "3d";
    /** Open-world family (city, survival...) or "". */
    family: string;
    /** Onboarding axis id to option id (genre, combat, structure, progression, narrative, tone, length, difficulty...). */
    axes: Record<string, string>;
    /**
     * Lowercase content words of the game's subject, proper nouns and protected names removed: of the
     * creator's request when the card's builder had it, else of what the game says it is about (`subject`).
     */
    keywords: string[];
    /**
     * Where `keywords` came from. "request": the creator's request (a card written by the job that made
     * the game; also every card written before this field existed that is not look-derived). "text":
     * the game's own fantasy line, tagline and synopsis, which the models wrote from the request (a card
     * built from a bundle alone: the back-fill, a republish of a game with no request-derived card).
     * "look": look tags, biomes and tone, for a game whose text gave too few words; such a card does not
     * pass the subject gate.
     */
    subject?: "request" | "text" | "look";
    /** One line assembled by code from the axes and keywords; what the embedding is made from. */
    concept: string;
    /** Embedding of `concept`; absent when the call failed (similarity then uses keywords and axes). */
    embedding?: { model: string; vector: number[] };
  };

  /** What it used. */
  used: {
    art: ReferenceArt[];
    world: ReferenceWorldArt[];
    sprites: ReferenceSprite[];
    /** Look: treatment, UI theme, sound kit, music moods, palettes (all vocabulary ids). */
    look: Record<string, string>;
    palettes: string[];
  };

  /** What it is made of. */
  made: {
    abilities: string[];
    weapons: { kind: string; element: string; power: number; speed: number }[];
    enemies: ReferenceEnemy[];
    bosses: ReferenceBoss[];
    regions: ReferenceRegion[];
    /** Quest objective types used, in order of first use. */
    objectives: string[];
    /** Systems switched on (xp drafts, shops, waves, permadeath, time limit...), as short ids. */
    systems: string[];
    win: string;
    /** All balance multipliers verification derived, keyed by kind only (entity ids removed) where possible. */
    balance: Record<string, number>;
    open?: ReferenceOpen;
  };

  /** How well it did. */
  outcome: {
    /** Verification passed with a won playtest. */
    verified: boolean;
    /** Repair rounds the pipeline needed, and what the open-world ladder did. */
    repairRounds: number;
    ladder?: { path: string; cut: number; simplified: number };
    /** Issue codes still open at the end (warnings), most frequent first. */
    openCodes: string[];
    playtest?: { seconds: number; deaths: number; skill: string };
    /**
     * What the chosen difficulty's human profile found at verification (GameBundle.human, human.ts),
     * name-free: its verdict ("ok", "hard", "trivial", "unproven"), the difficulty and the profile's
     * minutes. Absent for games verified before the human check existed. Only a card whose verdict
     * is "ok" lends its set-ups and balance to a new game (REFERENCE_SETUPS_VERDICT).
     */
    human?: { verdict: string; difficulty: string; minutes?: number };
    /** From stream H's play summaries when present: how people fared. */
    people?: { plays: number; finishedPct: number; medianMinutes: number };
  };
}

/** The proper names a published game took: names a later game must not reuse. */
export interface ReferenceTaken {
  /** The player character's name. */
  hero: string;
  /** Region names, then named landmarks. */
  places: string[];
  /** Named NPCs and bosses. */
  cast: string[];
  /** Quest and mission titles. */
  quests: string[];
  /** The game's title. */
  title: string;
}

/**
 * The human verdict a card needs for its combinations (enemies, bosses with their balance and
 * bot fight, regions, the open-world set-up) to enter a pack. Only the unambiguous good verdict:
 * "hard" and "trivial" are the wrong difficulty and "unproven" proved nothing. Cards without a
 * human report, or with another verdict, still lend art, world slots and sprites.
 */
export const REFERENCE_SETUPS_VERDICT = "ok";

/** A proven art choice offered to asset resolution. */
export interface PackArt extends ReferenceArt {
  /** The card it came from and how close that game is (0 to 1). */
  from: string;
  score: number;
}

export interface PackSprite extends ReferenceSprite {
  from: string;
  score: number;
}

/**
 * What a new game may reuse, built only from cards above the similarity threshold. Holds
 * vocabulary ids, tiers, asset ids and look tags only: nothing in it can carry story text
 * into a prompt.
 */
export interface ReferencePack {
  /** The cards used, closest first. */
  sources: { gameId: string; score: number; kind: "regional" | "open"; genre: string }[];
  art: PackArt[];
  world: (ReferenceWorldArt & { from: string })[];
  sprites: PackSprite[];
  /** Proven combinations, each tagged with its source. */
  enemies: (ReferenceEnemy & { from: string })[];
  bosses: (ReferenceBoss & { from: string })[];
  regions: (ReferenceRegion & { from: string })[];
  open?: ReferenceOpen & { from: string };
}

/** What a job reused, for the creator: plain sentences and the counts behind them. */
export interface ReuseNote {
  /** Shown on the progress screen, e.g. "Used art that worked in 2 similar games for 5 characters." */
  lines: string[];
  /** Number of published games the references came from (0 = nothing was close enough). */
  games: number;
  art: number;
  sprites: number;
  combinations: number;
  /**
   * Set when the library of published games could not be read for this job (a storage fault), so
   * nothing was checked. A library that was only slow to answer is not told to the creator. Distinct from "nothing was close enough", which has no
   * note at all. `lines` then says so in plain words and every count is 0.
   */
  library?: "unreadable";
}

/**
 * What the reference check did for one job, for an operator: kept in the build record
 * (BuildRecord.references), written as one note line (referenceCheckNote) and logged once by the
 * host. Every job of a host that keeps a library has one, whatever the outcome of the check, so
 * "read and nothing was close enough" can be told from "never read". Holds ids and numbers only.
 */
export interface ReferenceCheckSummary {
  /** PIPELINE_REFERENCES as the run read it. */
  mode: "off" | "art" | "all";
  /**
   * - "off": the switch is off, the library was not read.
   * - "unread": the library could not be read (`why`); a fault, and the creator is told (ReuseNote.library).
   * - "late": the library did not answer in the time the run waits for it. Not a failure of the library
   *   (a cold start, cards being written for older games): on the record and in the log, never told to the creator.
   * - "empty": read, and it holds no card.
   * - "none_close": read and compared; no card reached the bar.
   * - "used": a pack was built from `sources`.
   */
  state: "off" | "unread" | "late" | "empty" | "none_close" | "used";
  /** For "unread": an error's class name. Never an error's message. */
  why?: string;
  /** Cards the host returned. */
  cards: number;
  /** Cards of the same kind and view that the mature rule admits: the ones scored. */
  compared: number;
  /** The best-scoring compared card, whether or not it reached the bar. */
  closest?: { gameId: string; score: number };
  /** The score a card must reach to be used (REFERENCE_TUNING.useAt). */
  bar: number;
  /** Whether the query was compared by embedding (false: axes and keywords only). */
  embedded?: boolean;
  /** The games a pack was built from, closest first. */
  sources?: { gameId: string; score: number }[];
  /** Set when the game is finished: what it actually took (ReuseNote's counts, and world slots). */
  took?: { art: number; world: number; sprites: number; setups: number };
}

/** The summary as one line of the run's notes. Starts with "references:" in every state. */
export function referenceCheckNote(s: ReferenceCheckSummary): string {
  if (s.state === "unread") return libraryUnreadNote(s.why ?? "error");
  if (s.state === "late") return `references: mode ${s.mode}; the library did not answer in time; the game was made without references`;
  const head = `references: mode ${s.mode}`;
  if (s.state === "off") return `${head}; the library was not read`;
  const two = (n: number) => n.toFixed(2);
  const read = `${head}; ${s.cards} ${s.cards === 1 ? "card" : "cards"} read, ${s.compared} compared`;
  if (s.state === "empty") return `${read}; the library is empty`;
  const near = s.closest ? `; closest ${s.closest.gameId} ${two(s.closest.score)} (bar ${two(s.bar)}${s.embedded === false ? ", no embedding" : ""})` : "";
  if (s.state === "none_close") return `${read}${near}; nothing was close enough`;
  const from = (s.sources ?? []).map((x) => `${x.gameId} ${two(x.score)}`).join(", ");
  const took = s.took ? `; took art ${s.took.art}, world ${s.took.world}, sprites ${s.took.sprites}, set-ups ${s.took.setups}` : "";
  return `${read}${near}; close enough: ${from}${took}`;
}

/** What the creator reads when the library could not be read. */
export const LIBRARY_UNREAD_LINE = "The library of published games could not be read, so nothing from earlier games was used.";

/** The reuse note of a job whose library could not be read: one true line, no counts. */
export function libraryUnreadReuse(): ReuseNote {
  return { lines: [LIBRARY_UNREAD_LINE], games: 0, art: 0, sprites: 0, combinations: 0, library: "unreadable" };
}

/**
 * The line a run's notes (and so its report and build record) carry for an unread library.
 * `why` is an error's class name, never an error's message.
 */
export function libraryUnreadNote(why: string): string {
  return `references: the library of published games could not be read (${why}); the game was made without references`;
}

/** The fields of a card that are allowed to hold free text (for the no-story-text tests). `taken` is exempt as a whole (see the header). */
export const REFERENCE_TEXT_FIELDS = ["look", "concept", "url", "file"] as const;
