/**
 * Tier tables and movement constants.
 *
 * These are the hand-tuned numbers every game inherits. Models write tiers
 * (1..5); these tables turn them into real values. The simulation and the
 * world generators both import from here so that generated geometry always
 * fits what the player can actually do.
 *
 * Units: tiles and seconds. One tick is 1/60 s.
 */
import type { Difficulty, HumanPass, HumanProfile, HumanProfileId } from "./human";
import type { Player } from "./spec";

const tier = <T>(table: readonly T[], t: number): T => table[Math.max(1, Math.min(5, Math.round(t))) - 1]!;

/* -------------------------------------------------------------- side view */

export const SIDE = {
  /** Player collider in tiles. */
  bodyW: 0.7,
  bodyH: 1.5,
  runSpeed: [6.0, 7.0, 8.0, 9.0, 10.0],
  /** Seconds to reach full speed on the ground, and to stop. */
  accelTime: 0.09,
  decelTime: 0.07,
  /** Fraction of ground acceleration available in the air. */
  airControl: 0.7,
  jumpHeight: [2.6, 3.1, 3.6, 4.1, 4.6],
  /** Seconds from take-off to apex. */
  jumpApexTime: 0.4,
  /** Gravity multiplier while falling: a snappier arc than a pure parabola. */
  fallGravityMul: 1.6,
  /** Upward speed is multiplied by this when jump is released early. */
  jumpCutMul: 0.45,
  maxFallSpeed: 24,
  /** Grace after walking off a ledge during which a jump still works. */
  coyoteTime: 0.1,
  /** A jump pressed this long before landing still fires. */
  jumpBufferTime: 0.12,
  /** Low gravity window near the apex while jump is held, for control. */
  apexHangMul: 0.55,
  apexHangSpeed: 2.2,
  doubleJumpMul: 0.85,
  dashSpeed: 24,
  dashTime: 0.17,
  dashCooldown: 0.55,
  wallSlideSpeed: 4,
  wallJumpX: 8.5,
  wallJumpLock: 0.14,
  glideFallSpeed: 3,
  groundPoundSpeed: 30,
  /** Pixels-of-forgiveness, in tiles: nudge around a corner the head clips. */
  cornerCorrection: 0.25,
  /**
   * Dashing into a wall whose top is at most this far above the feet pops up onto it (research 5.4
   * #12, Celeste's dash corner correction). Only adds reach; the worldgen arc model ignores it.
   */
  /* Off for Milestone 1 (old behaviour); the built value is in packages/sim/src/parity/side.test.ts. */
  dashLedgeSnap: 0,
  /**
   * The same step-up for a fall that lands a few pixels short of a ledge while pressing toward it.
   * Off (0): with it on (0.15-0.25) the guide-following bot ends up on a one-way platform over the
   * side_emberwake (seed 2) boss and never drops down (a bot weakness, verify/src/dynamic). Turn on
   * once the bot drops through to reach a boss below it.
   */
  ledgeSnap: 0,
  /** A wall jump is allowed with the wall this far (tiles) off the body (Celeste: 3/8 of a body width). */
  /* Off for Milestone 1 (old behaviour); the built value is in packages/sim/src/parity/side.test.ts. */
  wallJumpReach: 0.06,
  climbSpeed: 4.5,
  /** Seconds of invulnerability after being hurt. */
  hurtInvuln: 1.0,
} as const;

/* --------------------------------------------------------------- top view */

export const TOP = {
  bodyW: 0.7,
  bodyH: 0.6,
  /** Drawn height of a standing character in tiles (for hit shapes and sorting). */
  tall: 1.5,
  moveSpeed: [4.5, 5.25, 6.0, 6.75, 7.5],
  accelTime: 0.07,
  decelTime: 0.06,
  dashSpeed: 20,
  dashTime: 0.2,
  /**
   * Seconds from the start of one dodge roll to the next. The convention is 0.2 to 0.6 s; 0.55 was tried in the
   * feedback round and, together with that round's combat changes, the playtest bot lost the survival
   * reference game's finale on seed 4 (it wins at 0.7), so it stays at 0.7 until the bots cope
   * (packages/sim/src/parity/top.test.ts keeps the target as a todo).
   */
  dashCooldown: 0.7,
  sprintMul: 1.45,
  /**
   * #139: while a conversation is open, the top-view player steps back to this distance (tiles, centre to
   * centre) from the person they talk to, at `npcPush` tiles a second, so the two figures never merge. Walking
   * is untouched (an NPC never blocks a door, a pickup or a bot's path). Regional games: 0 (off: they play
   * exactly as before); open worlds: `npcSpaceOpen`.
   */
  npcSpace: 0,
  npcSpaceOpen: 0.95,
  npcPush: 4,
  hurtInvuln: 0.8,
  /**
   * Regional games: seconds a hit's knockback keeps its full speed before the normal stop, so a
   * contact hit carries the player about one to two body widths clear of what hit them (research
   * 6.3 #6). Inside FEEL.playerHurtLock, so it never outlasts the loss of control. Off (0): at 0.1 two of the
   * committed gameplay elements lost their proof (packages/pipeline/src/elements/library.test.ts: the bot was
   * pushed out of reach of a shielded guard on every seed, and a healer never left its first state), so the
   * push stays as short as it was until the elements and the bots are re-proven with it.
   */
  knockbackHold: 0,
} as const;

/* ----------------------------------------------------------------- combat */

export const PLAYER_HP = [60, 80, 100, 130, 160];
export const WEAPON_DAMAGE = [8, 12, 16, 22, 30];
/** Seconds between attacks by speed tier. */
export const WEAPON_COOLDOWN = [0.7, 0.5, 0.38, 0.28, 0.2];
export const MELEE_REACH = [1.0, 1.3, 1.6, 2.0, 2.5];
export const RANGED_RANGE = [6, 8, 10, 13, 16];
export const PROJECTILE_SPEED = 14;
export const KNOCKBACK = [2, 4, 6, 9, 12];

export const ENEMY_HP = [16, 30, 50, 80, 130];
export const ENEMY_DAMAGE = [6, 10, 15, 20, 28];
/** Enemy speed in tiles per second by tier. */
export const ENEMY_SPEED = [2.1, 3.0, 3.9, 4.8, 6.0];
export const ENEMY_AGGRO_RANGE = [5, 6.5, 8, 10, 12];
/** Seconds between an enemy's attacks by aggression tier. */
export const ENEMY_ATTACK_COOLDOWN = [3.2, 2.5, 1.9, 1.4, 1.0];
/** Minimum warning before an enemy attack lands, by aggression tier. */
export const ENEMY_TELL_TIME = [0.9, 0.75, 0.6, 0.5, 0.42];

export const GUARD_VIEW = {
  half: 0.6,
  near: 1.5,
  hold: 2.2,
  turn: 2.4,
  looks: 4,
  open: 2.5,
  sway: 1.1,
  samples: 16,
  rays: 12,
  startleTicks: 60,
} as const;

export const BOSS_HP = [400, 600, 850, 1150, 1500];
export const BOSS_DAMAGE = [10, 14, 18, 24, 30];
/** Warning time before a boss attack lands, by the attack's speed tier. Never below the floor. */
export const BOSS_TELL_TIME = [1.1, 0.9, 0.75, 0.6, 0.5];
export const FAIR = {
  /** No attack may land with less warning than this. */
  minTell: 0.4,
  /** Enemy projectiles may not exceed this multiple of the player's move speed. */
  maxProjectileSpeedRatio: 1.6,
  /** Every boss attack is followed by at least this long with no new attack. */
  minRecovery: 0.5,
  /** Projectile walls must leave a gap at least this many player-widths wide. */
  minGapBodies: 2.2,
  /** Max live minions a boss may have. */
  maxMinions: 4,
  /**
   * Side view, a boss that stands on the ground and is tall for the player: when 0.9 of its height is more
   * than `sideBodyTall` of the player's own jump height, its body harms only within `sideBodyClear` of that
   * jump height above its feet. So a jump from the floor clears any body charge, however large the boss is
   * drawn and whatever abilities the player has (a boss drawn at twice the size was 4.7 tiles of harm against
   * a 3.6-tile jump: the Bit Bounce boss, which no floor jump could clear). Smaller bosses are untouched.
   */
  sideBodyTall: 0.8,
  sideBodyClear: 0.5,
  /**
   * The same boss, across: its body harms only within a width that a running floor jump crosses while the
   * feet are above the `sideBodyClear` band, with this share of the jump to spare. Without it a player with
   * no dash or double jump could never get past a boss drawn at twice the size (3.8 tiles of harm against
   * 3 tiles crossed at the lowest speed tier) and was pinned in any corner it walked them into.
   */
  sideBodyCross: 0.8,
  /**
   * Side view, a fan of shots against a player with neither a dash nor a double jump (no invulnerability, no
   * second jump to get above it): the fan leaves one gap the player's height plus this much tall where its
   * shots cross the player's spot, centred on where a full jump from there puts the body. The side-view wall
   * leaves the same margin. Seven shots ten degrees apart left gaps shorter than the player inside about
   * 11 tiles, so a single jump could not get through.
   */
  sideFanGap: 0.7,
  /**
   * Side view, a tall grounded boss (the `sideBodyTall` floor applies) that walks at the player: it stops this
   * far (tiles) beyond the reach of its own body-centred strikes (sweep_melee, shield_phase), so a player it
   * walks into a corner is out of reach when the warning starts and need not cross over it in the warning.
   */
  sideStalkClear: 0.4,
} as const;

/** Enemy stat multiplier for region difficulty 1..10. */
export const difficultyHpMul = (d: number) => 0.8 + 0.12 * (clampD(d) - 1);
export const difficultyDamageMul = (d: number) => 0.85 + 0.07 * (clampD(d) - 1);
const clampD = (d: number) => Math.max(1, Math.min(10, d));

/**
 * Regional games (no `open`): the difficulty ramp between regions and the
 * fewest enemies a combat region holds. Verify re-tiers a region that climbs
 * more than `maxStep` above the hardest region before it on the way in, and
 * the generator tops up open-field stages (top_overworld, side_linear) that
 * hold fewer enemies than these floors.
 */
export const RAMP = {
  /** Most a region's difficulty (1..10) may exceed the hardest region the player must cross to reach it. */
  maxStep: 3,
  /** Top view: fewest enemies (ambushes included) per 1,000 walkable tiles of a region with an enemy mix. */
  topPer1000: 1,
  /** Side view: at least one enemy per this many columns (rows, for a tall stage) of a region with an enemy mix. */
  sideTilesPerEnemy: 60,
} as const;

/**
 * The mid-skill bot's balance windows by the game's chosen difficulty (#51): the boss fight it aims at when the human
 * stage is off (seconds to win, percent of its health lost) and the share of its health a region may cost before its
 * enemies are eased (`regionMaxShare`) or below which they are raised (`regionMinShare`). Standard is the one window
 * every difficulty used before; a tough game keeps more of its edge, a relaxed one is eased sooner.
 */
export const BALANCE_WINDOW: Record<Difficulty, { bossSeconds: [number, number]; bossHpLost: [number, number]; regionMaxShare: number; regionMinShare: number }> = {
  relaxed: { bossSeconds: [35, 100], bossHpLost: [20, 55], regionMaxShare: 1, regionMinShare: 0.03 },
  standard: { bossSeconds: [40, 120], bossHpLost: [30, 70], regionMaxShare: 1.5, regionMinShare: 0.05 },
  tough: { bossSeconds: [50, 140], bossHpLost: [45, 85], regionMaxShare: 2, regionMinShare: 0.1 },
};

/** Multiplier applied by the game's overall difficulty setting. */
export const DIFFICULTY_SETTING = {
  relaxed: { enemyHp: 0.8, enemyDamage: 0.6, playerHp: 1.25 },
  standard: { enemyHp: 1, enemyDamage: 1, playerHp: 1 },
  tough: { enemyHp: 1.2, enemyDamage: 1.3, playerHp: 0.9 },
} as const;

/**
 * Revising a game (revision.ts): "make the boss easier" and the like. Auto-balance pulls
 * every boss fight back into its target window whatever its tiers, so a boss made easier
 * or harder by a revision keeps a bias on top of the multipliers auto-balance found:
 * per step, boss health and damage are scaled by these factors, and the product stays
 * inside the bounds auto-balance itself steers within. The revision pipeline confirms
 * with one more playtest that the bot still wins, and backs a harder bias off when not.
 */
export const REVISION_BALANCE = {
  /** Per step easier: boss health and damage multipliers. */
  easier: { hp: 0.8, damage: 0.75 },
  /** Per step harder. */
  harder: { hp: 1.2, damage: 1.25 },
  /** Bounds of a boss's final multipliers (auto-balance times the bias), as steerBoss clamps them. */
  hp: [0.15, 6],
  damage: [0.1, 4],
  /** Region difficulty (1..10) moved per step. */
  regionStep: 1,
} as const;

/* ------------------------------------------------------------ human model */

/**
 * The three players verification proves a game with (human.ts; sources in
 * docs/feedback/research/human-play.md). Seconds unless the field says otherwise.
 */
export const HUMAN: Record<HumanProfileId, HumanProfile> = {
  newcomer: {
    id: "newcomer", reaction: 0.55, unfamiliarExtra: 0.25, notice: [0.35, 0.8], learnExposures: 6, dodgeSkill: [0.3, 0.75],
    pressGap: 0.5, attackUptime: 0.55, moveLatency: 0.3, timingSd: 0.07, wrongPress: [0.1, 0.02], practiceUses: 8, warmupMinutes: 4,
    lapsePerMinute: 1, lapseSeconds: 1, panicAt: 0.3, panicMul: 1.6, readWordsPerSecond: 2.5, readOrient: 0.6, detour: 1.25, wrongWay: 0.3, wrongWaySeconds: 3,
    bossTries: 4, stuckMinutes: 3, timeFactor: 2.5,
  },
  average: {
    id: "average", reaction: 0.45, unfamiliarExtra: 0.15, notice: [0.55, 0.9], learnExposures: 4, dodgeSkill: [0.5, 0.88],
    pressGap: 0.33, attackUptime: 0.7, moveLatency: 0.22, timingSd: 0.045, wrongPress: [0.05, 0.01], practiceUses: 5, warmupMinutes: 2.5,
    lapsePerMinute: 0.6, lapseSeconds: 0.75, panicAt: 0.25, panicMul: 1.3, readWordsPerSecond: 3.2, readOrient: 0.4, detour: 1.15, wrongWay: 0.2, wrongWaySeconds: 2.5,
    bossTries: 6, stuckMinutes: 5, timeFactor: 2,
  },
  practised: {
    id: "practised", reaction: 0.36, unfamiliarExtra: 0.08, notice: [0.75, 0.96], learnExposures: 2, dodgeSkill: [0.7, 0.95],
    pressGap: 0.25, attackUptime: 0.85, moveLatency: 0.15, timingSd: 0.025, wrongPress: [0.02, 0.005], practiceUses: 3, warmupMinutes: 1.5,
    lapsePerMinute: 0.3, lapseSeconds: 0.6, panicAt: 0.15, panicMul: 1.1, readWordsPerSecond: 4, readOrient: 0.25, detour: 1.05, wrongWay: 0.1, wrongWaySeconds: 2,
    bossTries: 10, stuckMinutes: 10, timeFactor: 1.6,
  },
};

/**
 * Play length against the length asked (#94). The mid-skill bot follows the guide with no
 * reading, no wrong turns and no retries; a person new to the game takes about `personPerMidBot`
 * times as long (the average profile's detours, reading and reactions; human.ts). A game whose
 * scaled time is under `shortShare` of `meta.minutes` is reported (a warning and a creator line).
 */
export const PACE = { personPerMidBot: 2, shortShare: 0.5 } as const;

/**
 * When a game is right for its difficulty, as its profile plays it. `firstTry` for standard has no upper
 * bound on purpose: a balanced game is never made harder only because the average profile wins at once
 * (a scripted, clumsier-than-the-profile fight in the real player lost the Bit Bounce boss as written,
 * docs/feedback/streams/g-difficulty.md), while a tough game is.
 */
export const HUMAN_PASS: Record<Difficulty, HumanPass> = {
  relaxed: { tries: [1, 2], seconds: [20, 90], winShare: 0.66, trivialHpLost: 10, firstTry: [0.6, 1], firstLoss: 55, regionFalls: 0.5 },
  standard: { tries: [1, 3], seconds: [25, 110], winShare: 0.66, trivialHpLost: 20, firstTry: [0.3, 1], firstLoss: 80, regionFalls: 1 },
  tough: { tries: [1, 5], seconds: [30, 130], winShare: 0.66, trivialHpLost: 35, firstTry: [0, 0.4], firstLoss: 105, regionFalls: 2 },
};

/**
 * Steering a boss fight whose damage comes largely from what fights beside the boss (study issue #52): its summons
 * (balance key `<boss>.minions`, a multiplier on the damage they deal) and the other enemies of its arena (their own
 * `<enemy>.damage`, only when no other region uses them). The boss's own multipliers cannot reach those, and
 * shrinking the boss to make up for them leaves a fight decided by the adds.
 */
export const HUMAN_ADDS = {
  /** Share of the damage taken (0 to 1) dealt by summons and arena enemies above which those are steered first. */
  share: 0.35,
  /** Share of a fight's time (0 to 1) the boss spends behind a shield its minions hold above which those are weakened before the boss shrinks. */
  shieldShare: 0.25,
  /** Lowest multiplier on the adds' damage. */
  floor: 0.25,
  /** While the adds can still be softened, one steering round cuts the boss's health by at most this factor. */
  hpStep: 0.8,
} as const;

/**
 * How far steering may move a boss's own multipliers (`<boss>.hp`, `<boss>.damage`), in the regional human stage and
 * the open-world pass alike. The lower ends are the floors: a boss steered to one (or its adds to HUMAN_ADDS.floor) is
 * "at its floor" (human.boss_floor; human.boss_floor_hard when the fight still leans hard there). One number each:
 * the clamp and the floor test read the same value.
 */
export const HUMAN_STEER = {
  hp: [0.15, 6],
  damage: [0.1, 4],
} as const;

export const HAZARD_EASE = { key: "hazard.damage", floor: 0.5, least: 0.85 } as const;

/**
 * Shop prices against what the difficulty's profile has earned (study issue #86; verify human/shops.ts). Shares of
 * the currency the profile's whole playthrough held or took in, never raw prices: prices are the spec's own.
 *
 * - `need`: a good the way needs (a key, a weapon or ability a gate asks for) should cost at most this share of
 *   what the profile has in hand when it first needs it; above it the price is lowered to it. Relaxed leaves a
 *   newcomer change for a heal; tough asks only that it can be paid.
 * - `named`: a good the brief names (the prompt's own purchase) should cost at most this share of all the currency
 *   the profile took in before the next boss after it first reached the shop (or by the end of the run).
 * - `rich`: the profile ending a won game having taken in more than this many times the price of everything every
 *   shop sells together is a game whose money buys nothing worth having (a warning; prices are not raised).
 */
export const HUMAN_SHOP: Record<Difficulty, { need: number; named: number; rich: number }> = {
  relaxed: { need: 0.7, named: 0.6, rich: 10 },
  standard: { need: 0.85, named: 0.8, rich: 10 },
  tough: { need: 1, named: 1, rich: 10 },
};

/**
 * Waves as the difficulty's profile meets them (study issue #116; verify human/waves.ts), judged on the late waves
 * (the last third of those its whole playthrough met in a region):
 * - `clear`: share of a wave's own time the profile should spend clearing it;
 * - `hpLost`: health lost per wave, percent of max health.
 * Under both lower ends the waves are thin for the difficulty (`human.waves_thin`); over the health end, or with
 * more falls in the waves than HUMAN_PASS.regionFalls, they are too hard (`human.waves_hard`, the wave enemies'
 * damage eased once).
 */
export const HUMAN_WAVES: Record<Difficulty, { clear: [number, number]; hpLost: [number, number] }> = {
  relaxed: { clear: [0.2, 0.9], hpLost: [2, 30] },
  standard: { clear: [0.35, 0.95], hpLost: [5, 40] },
  tough: { clear: [0.5, 1], hpLost: [10, 55] },
};

/** Bot seeds per measured fight, and the wall-clock budget of the human stage (ms). */
export const HUMAN_SEEDS = 3;
export const HUMAN_BUDGET_MS = 12_000;
/** Simulated seconds of boss fighting the human stage may spend measuring and steering, all bosses of a game together. */
export const HUMAN_FIGHT_SECONDS = 3000;
/**
 * Simulated seconds one boss's measuring and steering may cost at most, whatever is left of HUMAN_FIGHT_SECONDS. A
 * fight that steering cannot settle (adds, shields, long attempts) would otherwise take the whole game's share; the
 * reference games' bosses settle in under 900.
 */
export const HUMAN_BOSS_SECONDS = 1200;
/**
 * The purse grows with the bosses met: a game's purse is max(HUMAN_FIGHT_SECONDS, bosses x HUMAN_BOSS_SECONDS), never
 * more than this. Games with one or two bosses keep HUMAN_FIGHT_SECONDS exactly; three get 3,600 and four or more
 * 4,800 (each of four bosses its full share). At the 5 to 10 ms of wall clock a simulated second of fighting costs on
 * the build machine, the cap is 25 to 50 s of fighting for the largest game, which only a boss rush reaches (code
 * review 5; the boss rush in docs/feedback/streams/g-difficulty.md, "Budget, clock and calibration").
 */
export const HUMAN_FIGHT_CAP = 4800;

/**
 * The human pass for open worlds (verify dynamic/open/human.ts): a person's pace from the bot's recorded runs,
 * the boss fights with the profile, and the steering of a boss outside the window.
 */
export const HUMAN_OPEN = {
  /**
   * Simulated seconds of boss fighting the pass may spend, all bosses of a game together (measuring and steering);
   * what it measures depends on this, never on the clock. An open-world attempt costs about 25 ms of wall clock per
   * simulated second (2 ms a tick), so this is about 20 to 30 s of wall clock at most.
   */
  fightSeconds: 1000,
  /** A mission is replayed with a person only when the estimate says a person finishes it within this (simulated seconds). */
  replaySeconds: 180,
  /**
   * Nominal wall-clock cost of the pass (ms; VerifyOptions.human.budgetMs overrides it). The clock only aborts, at
   * `abortFactor` times this: a boss it cuts is human.boss_unmeasured, anything else human.unproven.
   */
  budgetMs: 25_000,
  abortFactor: 8,
  /** Simulated seconds one attempt at a boss may last. */
  fightCap: 180,
  /** Seconds between the bot's attack presses while fighting when its run pressed too few times to measure (fewer than `minPresses`). */
  botPressGap: 0.22,
  minPresses: 20,
  /** The measured cadence is clamped to this range (seconds). */
  botGap: [0.1, 1],
  /** A wrong first turn costs the way out and back; only on stages with at least this much travel (seconds). */
  wrongWayLegs: 2,
  minTravelForWrongWay: 5,
  steer: {
    /** Steering rounds per boss (the regional steering, human/stage.ts steerHumanBoss). */
    rounds: 4,
  },
} as const;

/** Calibration from real play: entries with fewer samples are ignored; no value moves by more than `maxShift` times. */
export const HUMAN_CALIBRATION = { minSamples: 30, maxShift: 1.5 } as const;
/**
 * Falls outside boss fights per ten minutes that each difficulty's profile is balanced to: the yardstick
 * real players' falls are compared with (estimate: HUMAN_PASS.regionFalls over about ten minutes of play).
 */
export const HUMAN_FALLS_PER_10MIN: Record<Difficulty, number> = { relaxed: 0.5, standard: 1, tough: 2 };

/**
 * An upgrade's percent amount written as a tier (round C, Fox Fold: "Gold Foil Fold" max_hp amount 1 gave one
 * hit point of 100). For the stats whose real steps are 5% or more, compile reads an amount of 1 to 5 as this
 * tier: index = tier, value = percent. Amounts of 6 to 100 are percents as written. Lifesteal, regen and crit
 * are left alone: a few percent is a real step for them.
 */
export const UPGRADE_TIER_PCT = [0, 5, 10, 15, 20, 25] as const;
/** Percent stats whose amount of 1 to 5 is read as a tier (see UPGRADE_TIER_PCT). */
export const UPGRADE_TIER_STATS: readonly string[] = ["max_hp", "damage", "move_speed", "attack_speed", "dash_cooldown", "area", "pickup_range", "armor", "xp_gain", "luck"];

export const XP = {
  /** XP needed to go from level n to n+1. */
  next: (level: number) => Math.round(20 + 12 * (level - 1) ** 1.4),
  /** XP an enemy gives by toughness tier. */
  perKill: [2, 4, 7, 11, 18],
} as const;

/**
 * Hit points of a pylon a defend stage guards, by its region's difficulty tier (meta.sim >= SIM_DEFEND; before,
 * every pylon had 40). Hostile bodies touching it take at most one bite every 0.6 s, so these hold for about
 * fifteen bites of an enemy of the same tier: a few attackers that slip past cost it, a whole wave left alone fells it.
 */
export const DEFEND_TARGET_HP = [120, 180, 240, 320, 400];

/* -------------------------------------------------------- derived helpers */

export const t5 = tier;

export interface SideEnvelope {
  runSpeed: number;
  jumpHeight: number;
  /** Gravity while rising, tiles/s^2. */
  gravity: number;
  jumpSpeed: number;
  /** Horizontal distance of a full-speed jump that lands at take-off height. */
  jumpDistance: number;
  /** Highest ledge reachable with every vertical ability the player has. */
  maxClimb: number;
  /** Widest gap crossable with every horizontal ability the player has. */
  maxGap: number;
  dashDistance: number;
}

/**
 * What a side-view player can physically do, given their tiers and abilities.
 * Generators must keep required jumps within about 80% of these numbers.
 */
export function sideEnvelope(player: Pick<Player, "speed" | "jump">, abilities: readonly string[]): SideEnvelope {
  const runSpeed = tier(SIDE.runSpeed, player.speed);
  const jumpHeight = tier(SIDE.jumpHeight, player.jump);
  const gravity = (2 * jumpHeight) / SIDE.jumpApexTime ** 2;
  const jumpSpeed = (2 * jumpHeight) / SIDE.jumpApexTime;
  const fallTime = Math.sqrt((2 * jumpHeight) / (gravity * SIDE.fallGravityMul));
  const airTime = SIDE.jumpApexTime + fallTime;
  const jumpDistance = runSpeed * airTime;
  const dashDistance = SIDE.dashSpeed * SIDE.dashTime;
  const has = (a: string) => abilities.includes(a);
  let maxClimb = jumpHeight;
  let maxGap = jumpDistance;
  if (has("double_jump")) {
    maxClimb += jumpHeight * SIDE.doubleJumpMul;
    maxGap += runSpeed * airTime * 0.8;
  }
  if (has("dash")) maxGap += dashDistance;
  if (has("glide")) maxGap += runSpeed * 0.8;
  return { runSpeed, jumpHeight, gravity, jumpSpeed, jumpDistance, maxClimb, maxGap, dashDistance };
}

/* ------------------------------------------------------------- open world */
// First-guess numbers for open-world games (docs/OPENWORLD.md). Each block names the
// work package that owns its numbers; that package re-measures them with the bots and
// may change values, but only that package. Arrays are indexed by tier 1..5 unless the
// comment says the table is indexed 0..5.

/** World scale and streaming (W1, S1). */
export const OPEN = {
  /** Tiles per side of the open area by spec.open.size. */
  size: { S: 192, M: 256, L: 320 },
  /** Tiles per chunk side. Streaming, decor and renderer meshes work per chunk. */
  chunk: 32,
  /** Cell size of the district map. */
  districtCell: 8,
  /** Spawns within this distance of the player are live; beyond `despawnRadius` they are stored and removed. */
  activeRadius: 48,
  despawnRadius: 64,
  /** Hard cap on live entities in the open area; ambient spawners stop before it. */
  maxEntities: 220,
  /** Largest visual height step between walkable neighbours (tiles); steeper is a cliff. */
  maxStep: 0.5,
  /** Road widths in tiles. */
  road: { street: 4, avenue: 6, path: 2, sidewalk: 1, water: 6 },
  /** Interior areas stay within this many tiles. */
  interior: { w: 30, h: 22 },
  /** Points of interest are discovered within this distance; reaching a tower reveals `towerReveal` around it. */
  discoverRadius: 14,
  towerReveal: 48,
  /** Target worst-case world generation time in a mid-range phone browser, milliseconds. */
  genBudgetMs: 1500,
  /** S1: streaming and ambient spawners stop this many short of maxEntities, leaving room for shots, drops and effects. */
  streamReserve: 16,
  /** S1: ticks between streaming passes (spawns in and out, exploration, discovery). */
  streamEvery: 15,
  /** S1: chunks within this many tiles of the player are marked explored. */
  exploreRadius: 40,
  /** S1: half the size of the largest screen in tiles. Superseded by OPEN_FAIR.view (the 3D orbit camera sees a circle); kept for stored callers. */
  screen: { x: 24, y: 16 },
  /** S1: seconds of play between automatic save points. */
  autosaveSeconds: 120,
  /** S1: ticks between ambient enemy spawn passes, and spawn attempts per pass. */
  ambientEvery: 30,
  ambientTries: 4,
  /** S1: most live ambient day enemies around the player by the district's difficulty 1..10 (index 0 unused). */
  ambientEnemies: [0, 2, 3, 3, 4, 5, 6, 7, 8, 9, 10],
} as const;

/** Day and night (S1). */
export const CLOCK = {
  /** Real seconds for a full 24-hour day by spec.open.clock.dayLength tier. */
  dayLength: [360, 600, 900, 1200, 1800],
  /** Phase start hours. Night runs from `night` to `dawn`. */
  dawn: 5,
  day: 7,
  dusk: 18,
  night: 20,
  /**
   * Seconds of warning before night falls when nights are dangerous (the least; far from shelter it comes
   * earlier, up to `warnMax`). Research note 8.2 #7: dusk gives 60-90 s.
   */
  duskWarning: 60,
  /**
   * Far from shelter the warning comes early enough to walk back: the straight line to the nearest
   * shelter times `walkDetour` (roads and walls make the way longer), at walking speed, plus `homeSlack`
   * seconds to spare; never more than `warnMax` seconds before night.
   */
  walkDetour: 1.4,
  homeSlack: 20,
  warnMax: 90,
  /** Real seconds a sleep takes, whatever the hours skipped. */
  sleepSeconds: 3,
  /** Max live night-only enemies by spec.open.clock.nights, indexed 0..5. */
  nightCap: [0, 2, 4, 6, 9, 12],
  /** Hour sleeping wakes at, and the earliest and latest hours a bed lets the player sleep (evening to early morning). */
  wake: 7,
  sleepFrom: 18,
  sleepUntil: 6,
  /** No hostile enemy may be this close (tiles) for the player to sleep. */
  sleepClear: 12,
} as const;

/** Vehicles and mounts (S2). Speeds in tiles per second. */
export const VEHICLE = {
  topSpeed: [10, 13, 16, 20, 25],
  /**
   * #131: while the player drives it, a vehicle that drives on land tops out at least this multiple of the
   * game's on-foot sprint speed (TOP.moveSpeed by the player's speed tier times TOP.sprintMul), so taking a
   * vehicle always pays. Below the floor the tier speed is raised to it; acceleration scales with it (a heavy
   * still takes its kind's seconds to reach top speed) and so does the turn rate (the same turning circles). Boats are exempt
   * (nobody sprints on water). AI drivers, traffic, mission timers and chase shares keep the tier speed.
   * Played from simulation version 3 (spec.meta.sim >= SIM_DRIVE_FLOOR; sim open/vehicles/top.ts): a game stored
   * before it has no floor, as it was verified (with the floor a stored survival game lost a bot mission).
   */
  minOverSprint: 1.5,
  /**
   * A vehicle a mission or a job gives is parked at least this many tiles (edge to edge) from a doorway when the
   * lanes near offer such a spot, so the player can walk up to it and get in without being taken indoors.
   * Played from simulation version 3 (spec.meta.sim >= SIM_DOOR_CLEAR; sim open/vehicles/api.ts): a game stored
   * before it takes the nearest free lane spot, as it was verified.
   */
  doorClear: 2,
  /**
   * By VEHICLE_KINDS id: speed multiplier, drawn size in tiles (w along the heading, h across), seconds to
   * top speed, and the handling character: mass (shoves and is shoved in collisions), slide (multiplies grip:
   * below 1 drifts, above 1 sticks), turn (multiplies turnRate), pivot (share of the turn rate available at a
   * standstill: 1 turns on the spot like an animal), coast (deceleration with no input, as a share of the
   * acceleration: low for boats that glide).
   */
  kind: {
    car: { speed: 1, w: 1.9, h: 1.0, accel: 2.2, mass: 1, slide: 1, turn: 1, pivot: 0.3, coast: 0.9 },
    fast_car: { speed: 1.25, w: 1.9, h: 0.95, accel: 1.8, mass: 0.9, slide: 0.7, turn: 1, pivot: 0.25, coast: 0.8 },
    heavy: { speed: 0.75, w: 2.8, h: 1.3, accel: 3.4, mass: 2.6, slide: 1.25, turn: 0.75, pivot: 0.2, coast: 1 },
    bike: { speed: 1.1, w: 1.3, h: 0.6, accel: 1.6, mass: 0.45, slide: 1.35, turn: 1.15, pivot: 0.5, coast: 0.9 },
    mount: { speed: 0.7, w: 1.6, h: 0.7, accel: 1.2, mass: 0.8, slide: 2, turn: 1.4, pivot: 1, coast: 1.6 },
    cart: { speed: 0.5, w: 2.2, h: 1.2, accel: 2.5, mass: 1.6, slide: 1.5, turn: 0.85, pivot: 0.4, coast: 1.2 },
    boat: { speed: 0.85, w: 2.6, h: 1.2, accel: 2.8, mass: 1.5, slide: 0.45, turn: 0.9, pivot: 0.35, coast: 0.35 },
    hover: { speed: 1.05, w: 1.6, h: 0.8, accel: 1.7, mass: 0.6, slide: 0.5, turn: 1.1, pivot: 0.6, coast: 0.5 },
  },
  /** Turn rate at speed (radians per second) by handling tier. */
  turnRate: [1.6, 2.0, 2.4, 2.9, 3.4],
  /** Sideways velocity removed per second (higher grips, lower drifts) by handling tier. */
  grip: [3.5, 4.5, 6, 8, 11],
  /** Hit points by toughness tier. */
  hp: [120, 200, 300, 450, 700],
  /** Impacts above this speed damage the vehicle by `crashDamage` per tile/s over it. */
  crashSpeed: 6,
  crashDamage: 4,
  /** Hitting a walker above `ramSpeed` deals `ramDamage` per tile/s (mounts never do). */
  ramSpeed: 5,
  ramDamage: 2.2,
  /** Seconds a wrecked vehicle burns before it explodes (well above FAIR.minTell). */
  wreckDelay: 3,
  explodeRadius: 2.5,
  /** Explosion damage as a percent of the player's max health. */
  explodeDamagePct: 35,
  /** Explosion damage to other walkers and vehicles in the radius. */
  explodeDamage: 60,
  /**
   * Damage stages as shares of max hp (destruction.ts): at or under `dented` the body shows it, at or under
   * `smoking` the engine smokes and the vehicle loses speed.
   */
  stage: { dented: 0.6, smoking: 0.3 },
  /** Top speed and acceleration of a smoking vehicle, and of a burning one, as shares of normal. */
  smokingTop: 0.85,
  burningTop: 0.6,
  /**
   * The blast: full damage inside `explodeCore` of the radius, falling in a line to `explodeEdge` of it at the
   * rim. Vehicles and wrecks within `explodePushRadius` radii are thrown outward at up to `explodePush` tiles
   * per second (divided by their mass).
   */
  explodeCore: 0.4,
  explodeEdge: 0.35,
  explodePush: 9,
  explodePushRadius: 1.6,
  /** A vehicle a blast finishes off burns only this long before its own blast (a chain reaction; above FAIR.minTell). */
  chainDelay: 1.2,
  /**
   * The burnt wreck: it stays at least `wreckLinger` seconds and is then removed once the player cannot see it,
   * or after `wreckLingerMax` wherever it is; at most `wreckCap` wrecks exist (the oldest goes first). Other
   * vehicles push it as a body of `wreckMass` times its mass.
   */
  wreckLinger: 20,
  wreckLingerMax: 45,
  wreckCap: 10,
  wreckMass: 0.6,
  /** How close the player must be to get in, tiles (from the vehicle's edge). */
  enterRange: 1.8,
  /** Ambient traffic drives at this share of its top speed. */
  trafficSpeed: 0.5,
  /** Reverse top speed as a share of top speed; the stick reverses when it points more than `reverseAngle` degrees behind. */
  reverse: 0.4,
  reverseAngle: 135,
  /** Braking against the motion, as a multiple of the acceleration; the handbrake (Dash) brakes at `handbrake` and keeps `handbrakeGrip` of the grip. */
  brake: 2.6,
  handbrake: 1.1,
  handbrakeGrip: 0.22,
  /** Sharp stick angles slow the vehicle down so corners are forgiving: up to this share of the speed at 90 degrees and more. */
  cornerSlow: 0.5,
  /** Mounts: holding Dash gallops at this multiple of top speed (they have no handbrake). */
  gallop: 1.3,
  /** Seconds of the getting-in and getting-out animations (input is locked), and the fastest a vehicle may move for the player to get in. */
  enterTime: 0.3,
  exitTime: 0.2,
  enterMaxSpeed: 4,
  /** Bikes: an impact faster than this throws the rider off, costing `throwDamagePct` of max health. */
  throwSpeed: 13,
  throwDamagePct: 10,
  /** Hostile drivers: a ram is lined up within `ramRange`, delivered within `ramWindow` seconds of the tell, then waits `ramCooldown`. */
  ramRange: 14,
  ramWindow: 1.4,
  ramCooldown: 4,
  /** AI drivers: seconds without progress before reversing, and before a reset to the nearest road node. */
  stuckReverse: 1.5,
  stuckReset: 5,
  /** Pursuers keep this far behind the player unless ramming. */
  pursueGap: 5,
  /* ---- Handling feel (stream C driving; asserted in packages/sim/src/parity/driving.test.ts). ---- */
  /**
   * Front-loaded thrust: forward acceleration is `acc * thrustPeak * max(thrustFloor, 1 - share^thrustExp)`
   * with share = speed / top, so half the top speed comes early and the last tenth takes a while; each kind
   * still reaches about nine tenths of its top speed in its `accel` seconds.
   */
  thrustPeak: 1.6,
  thrustExp: 2,
  thrustFloor: 0.2,
  /**
   * Rolling with the stick let go (the player's vehicle): engine braking and drag of `acc * coast * rollDrag *
   * (rollFloor + (1 - rollFloor) * share)`, strong at speed and gentle near a stop, so a car rolls on for
   * seconds. Easing the stick off while still pushing it (and every AI driver) keeps the full `coast`.
   */
  rollDrag: 0.9,
  rollFloor: 0.3,
  /**
   * Yaw rate falls above `turnPeakShare` of top speed to `turnAtTop` of the peak at `turnFallEnd` of top
   * speed and beyond; the handbrake skips that fall-off (and turns `handbrakeYaw` times faster).
   */
  turnPeakShare: 0.25,
  turnFallEnd: 1,
  turnAtTop: 0.55,
  handbrakeYaw: 1.3,
  /**
   * Glancing wall hits: under `glanceAngle` degrees between the velocity and the wall the heading swings
   * `glanceAlign` of the way along the wall each tick of contact and the speed along the wall loses only
   * `glanceFriction` times the speed into it (scraping); only the speed into the wall counts toward crash
   * damage. Steeper hits stop and bounce as before.
   */
  glanceAngle: 40,
  glanceAlign: 0.5,
  glanceFriction: 0.2,
  /**
   * Off-centre vehicle hits spin the struck vehicle: angular impulse = contact lever (along its drawn length and
   * width) times the impulse over its moment of inertia, times `spinGain`, capped at `spinMax` rad/s, decaying
   * by `spinDamp` of itself per second (total turn about the start rate / spinDamp).
   */
  spinGain: 1.2,
  spinMax: 12,
  spinDamp: 6,
  /** Share of a spin the vehicle the player drives takes (their own taps and armed rams turn them less than they turn others). */
  spinPlayer: 0.4,
} as const;

/** Ambient life (S2). Indexed 0..5 by a district's traffic or peds tier. */
export const AMBIENT = {
  cars: [0, 3, 6, 10, 14, 18],
  peds: [0, 4, 8, 12, 18, 24],
  /** Ambient spawns appear in this ring around the player, off screen, and vanish beyond `despawn`. */
  ringMin: 30,
  ringMax: 46,
  despawn: 56,
  /** Pedestrians flee violence within this distance. */
  fleeRadius: 9,
  /** Ticks between ambient traffic and pedestrian passes, and spawn attempts per pass. */
  every: 20,
  tries: 3,
  /** Traffic looks this far ahead for obstacles, honks after `honkAfter` seconds blocked and overtakes a still obstacle after `passAfter`. */
  ray: 4,
  honkAfter: 2,
  passAfter: 4,
  /**
   * A traffic car blocked this many seconds gives up waiting (a gridlock, a dead end, a car parked in a
   * lane with oncoming traffic): off screen an ambient car is replaced, on screen it turns round, taking at
   * most `turnMax` seconds before the stuck watch puts it back on a road. A car that gave up never counts
   * toward the district's traffic cap.
   */
  giveUp: 8,
  turnMax: 12,
  /** No new car within this distance of another vehicle. */
  carGap: 8,
  /** Pedestrians: walking and running speeds, health, seconds of fleeing, dodge speed and how soon an oncoming vehicle makes them dodge (seconds to impact). */
  pedSpeed: 1.4,
  pedRun: 4.6,
  pedHp: 20,
  fleeTime: 6,
  dodgeSpeed: 7,
  dodgeTime: 0.35,
  dodgeWarn: 0.9,
} as const;

/** Wanted level (S3). One star is 1.0 heat. */
export const WANTED = {
  /** Heat per crime the law sees, by crime kind ("law" is attacking the law itself). A car stolen in view is one star at the standard heat tier. */
  heat: { assault: 0.5, theft: 1, vandalism: 0.2, murder: 1.2, vehicle: 0.6, trespass: 0.3, law: 1.5 },
  /** Heat multiplier by spec.open.wanted.heat tier. */
  heatMul: [0.6, 0.8, 1, 1.25, 1.5],
  /** A pedestrian witness reports after this many seconds unless the player is out of sight by then. */
  reportDelay: 3,
  witnessRadius: 14,
  /**
   * Seconds unseen to drop one star, and search circle radius, indexed 0..5 by stars. Losing the
   * whole level from n stars takes the sum (8, 20, 38, 62, 90 s): never longer than the community
   * timings of the reference games (30, 45, 60, 75, 90 s; research note 4.1), kinder at low stars.
   */
  escape: [0, 8, 12, 18, 24, 28],
  searchRadius: [0, 30, 40, 55, 70, 90],
  /** Max live pursuers on foot and in vehicles, indexed 0..5 by stars. */
  foot: [0, 2, 4, 6, 7, 8],
  cars: [0, 0, 1, 2, 3, 4],
  /** Pursuers spawn this far away (just past what the player sees on foot, OPEN_FAIR.view; further while driving) and never on screen. */
  spawnMin: 30,
  spawnMax: 46,
  /** After respawning, crimes do not count for this many seconds. */
  respawnGrace: 5,
  /** A law member or witness sees a crime or the player within this many tiles (with line of sight). */
  sight: 20,
  /** Heat below one star cools by this much per second. */
  cool: 0.04,
  /** Seconds between pursuer spawns while below the cap. */
  spawnEvery: 1.2,
  /** Law members walking a beat around the player at zero stars (they witness crimes). */
  patrols: 2,
  /**
   * The level rises at most one star per crime and per `riseGap` seconds, so every star between is
   * visited and shows its rank before the next. Heat beyond the next star waits, and raises the level
   * one more star per `riseGap` only while the law still sees the player; escaping clears it.
   */
  riseGap: 4,
  /** Seconds between two pursuit cars joining a chase: they arrive one by one, each announced by its siren. */
  carEvery: 4,
} as const;

/** Factions and reputation (S3). */
export const FACTION = {
  /** Points per reputation tier 1..3 (add_rep and mission rewards use -3..3). */
  repTier: [5, 12, 25],
  hostileBelow: -30,
  friendlyAbove: 30,
  /** Reputation lost for hurting or defeating a member. */
  assault: -3,
  kill: -8,
  /** Starting reputation by the faction's attitude. */
  start: { hostile: -50, neutral: 0, friendly: 50 },
  /** Hitting a member turns the members of its faction within this many tiles hostile too. */
  alertRadius: 12,
} as const;

/** Arsenal (S3). */
export const ARSENAL = {
  /** Rounds per magazine by the weapon's mag tier. */
  mag: [6, 10, 16, 24, 40],
  /** Reload seconds by the weapon's speed tier. */
  reload: [1.8, 1.5, 1.2, 1.0, 0.8],
  /** Rounds per ammo pickup by the item's n tier. */
  pickup: [6, 12, 24, 36, 60],
  /** ranged_auto: shots per second by the weapon's speed tier. */
  autoRate: [5, 7, 9, 11, 13],
  /** Most weapons the wheel holds. */
  maxWeapons: 8,
} as const;

/** Money (S3). Indexed 0..5. */
export const ECONOMY = {
  /** Mission reward by tier. */
  reward: [0, 50, 120, 250, 500, 1000],
  /** Price by tier (vehicles, garage services, shop items written as tiers). */
  price: [0, 20, 60, 150, 400, 1000],
  /** Percent of money lost on falling, by spec.open.deathCost. */
  deathCost: [0, 5, 10, 15, 20, 30],
  /** Money dropped by a defeated enemy by toughness tier 1..5 (index 0 unused). */
  drop: [0, 2, 5, 9, 15, 25],
  /** Price tier of a garage visit (repair and clearing the wanted level). */
  garage: 2,
} as const;

/** Blocks, tools and crafting (S4). */
export const BLOCKS = {
  /** Hits to mine by hardness tier (with a tier-1 tool of the right kind divide by power[1]). */
  hits: [1, 3, 5, 8, 12],
  /**
   * Damage per hit by tool tier, indexed 0..5 (0 = hand). Each tier is 1.5x the one below and the
   * first right tool about 3x the bare hand (research note 8.2 #1: wood, stone, iron each cut the
   * time by 1.5-2x).
   */
  power: [1, 1.6, 2.4, 3.6, 5.4, 8.1],
  /** A hit with the wrong tool kind (or by hand) counts this much. */
  wrongTool: 0.5,
  /** Reach for mining and placing, tiles from the player's centre. */
  reach: 2.2,
  placeCooldown: 0.15,
  /** A station counts as near within this many tiles. */
  stationReach: 3,
  /** Share of a region's free tiles holding a natural block, by abundance 0..5. */
  density: [0, 0.004, 0.01, 0.025, 0.05, 0.1],
  /** Most edits remembered per area; beyond it the oldest mined natural blocks grow back. */
  maxEdits: 6000,
  /** Radius around the home point of interest that counts for build objectives. */
  homeRadius: 16,
  /** A crafting station is put down at home when home is within this many tiles; farther out it goes down where the player stands. */
  stationWalk: 40,
  /** S4: a light block keeps night spawns this many tiles away. */
  lightRadius: 6,
  /** S4: seconds between hits while Secondary is held in build mode. */
  mineEvery: 0.25,
  /** S4: mining progress on a block is forgotten after this many seconds without a hit. */
  forget: 5,
  /** S4: seconds between two refusal hints with the same text ("You need a Stone Pick"). */
  refuseEvery: 3,
} as const;

/** Missions (S5). */
export const MISSION = {
  /** Timer = estimated route seconds at the expected speed times this slack, by timer tier 1..5. */
  timerSlack: [2.4, 2.0, 1.7, 1.45, 1.25],
  minTimer: 30,
  /** Reaching a checkpoint, a destination or a giver: within this many tiles. */
  arriveRadius: 3,
  /** Race checkpoints are spaced along the road route between these distances. */
  raceSpacing: [18, 40],
  /**
   * Shortest road route of a race, in tiles, by the mission's reward tier 1..5 (issue #110: a race between two
   * places of one district was over in six seconds). A shorter route from start to finish is lengthened through
   * places of the same districts, then by laps back to the start (sim open/missions/race.ts).
   */
  raceMinRoute: [240, 320, 400, 480, 560],
  /** At most this many places a race is routed through on its way to the finish. */
  raceWaypoints: 4,
  /** A chased target escapes beyond this distance. */
  chaseEscape: 70,
  /** A chased target waits where it was spawned until the player comes this close, then runs (below chaseEscape, so the chase starts in reach). */
  chaseStart: 40,
  /**
   * A chased vehicle drives at most this share of the top speed of the vehicle the player drives
   * (on foot: of the fastest common car in traffic), so it can be caught.
   */
  chaseShare: 0.85,
  /**
   * In a chase every ram of the target by the player's vehicle (closing at `chaseRamSpeed` tiles per second or
   * more, at most one every `chaseRamGap` seconds) takes 1/`chaseRams` of its health, whatever its toughness and
   * whatever the player drives: at chaseShare the closing speed from behind stays under VEHICLE.crashSpeed, so
   * crash damage alone would never wreck it (sim open/missions/ram.ts).
   */
  chaseRams: 5,
  chaseRamSpeed: 1.5,
  chaseRamGap: 0.6,
  /** Seconds out of the mission vehicle before left_vehicle fails. */
  leaveGrace: 8,
  /** Escorts follow at this distance and wait when the player is further than `escortWait`. */
  escortFollow: 2.5,
  escortWait: 18,
  /** An escort's health as a multiple of the player's maximum health. */
  escortHp: 2,
} as const;

export const SENT = { maxAlive: 12, clear: 8, near: 4 } as const;

/** Fairness floors the open-world systems enforce in code, on top of FAIR. */
export const OPEN_FAIR = {
  /** Nothing hostile spawns closer than this, and never on screen. */
  minSpawnDistance: 24,
  /**
   * What the player can see, as a radius in tiles around them: the 3D orbit camera shows
   * about 17 tiles ahead, 6 behind and 21 to each side on foot, and up to 45 ahead and 49
   * to each side when driving fast. Nothing appears inside it. While driving, every spawn
   * ring and streaming radius grows by (drive - foot), so what was off screen on foot stays
   * off screen at speed.
   *
   * Measured later on generated worlds (docs/OPENWORLD.md, R1 status): 27 tiles on foot at
   * 16:9, 31 on a phone held sideways, 28 upright; driving fast 68, 76 and 63. So on a wide
   * phone the far screen edge reaches a few tiles past these values. Widening them means
   * moving AMBIENT.ringMin/ringMax/despawn and WANTED.spawnMin/spawnMax out with them and
   * re-checking sim/src/open/core/view.test.ts and life.test.ts (docs/STATUS.md).
   */
  view: { foot: 28, drive: 66 },
  /**
   * Pursuers (WANTED) appear at least this much further out than `view`: the far corner of the overhead
   * camera on a phone held sideways (31 tiles on foot, 76 driving, measured above). The chase and
   * first-person cameras draw nothing beyond `view` at all (CAMERA.fadeBand).
   */
  hostileEdge: { foot: 4, drive: 10 },
  /**
   * Mission foes (a stage's `spawn_enemy`) sent to a place within sight of the player appear at the walkable
   * spot nearest that place that is past every camera's view (sim open/missions/spawns.ts), searched at most
   * this many tiles past that edge; with no such spot they stand by the place as before.
   */
  missionSpawnReach: 24,
  postReach: 6,
  postedCalm: 1.5,
  /** A vehicle ram is announced (headlights, horn, a telegraph line) at least this long before it accelerates at the player. */
  ramTell: 0.6,
  /** No hostile spawns within this many tiles of a safehouse, bed or home. */
  safeRadius: 14,
  /** After a respawn: no hostile spawns near and no wanted heat for this many seconds. */
  respawnGrace: 5,
  /** A stage timer never gives less than this many seconds per 100 tiles of route on the fastest vehicle the stage provides. */
  minSecondsPer100: 8,
} as const;

/* ------------------------------------------- fleshing out open worlds */
// docs/FLESHOUT.md. Each table is owned by the work package named on it, which may tune
// the numbers and add keys; nobody else changes them. Tier tables are indexed 0..5 where
// a spec field allows 0 (off), otherwise by tier 1..5 through tier().

/** F1 first person (runtime). The chase and first-person cameras of the 3D open world. */
export const CAMERA = {
  /** Vertical field of view in degrees. */
  fov: { overhead: 38, chase: 55, first: 72 },
  /** Eye height above the ground in tiles (first person), and the same in a vehicle seat. */
  eye: { foot: 1.05, drive: 0.95 },
  /**
   * Chase camera: distance behind and height above the player, on foot and driving. On foot
   * the hero stays a small figure low in the frame (under a fifth of the view's height,
   * render3d/open/rig.test.ts), so the street ahead reads (#29).
   */
  chase: { back: 6.2, up: 2.8, backDrive: 7.5, upDrive: 3.2 },
  /** Pitch limits in degrees (negative looks down). */
  pitch: { min: -70, max: 70, chaseMin: -35, chaseMax: 40 },
  /** Radians per pixel of mouse movement (and of a touch drag), and per second of full stick or key deflection. */
  look: { mouse: 0.0024, stick: 2.6, key: 2.2, touch: 0.006 },
  /** Near plane in tiles for first person, so walls an arm's length away do not clip. */
  near: 0.08,
  /**
   * Entities fade in over this many tiles just inside OPEN_FAIR.view so nothing pops into a
   * first-person or chase view: the fairness floor says nothing appears in what the player sees.
   */
  fadeBand: 6,
  /**
   * Aim assist with `InputFrame.look`, radians either side of the crosshair: a hostile in
   * sight inside this cone is aimed at, so a sprite seen side on is not missed by a hair.
   */
  assist: 0.09,
  /** Seconds a change of camera mode, or getting in or out of a vehicle, blends over. */
  blend: 0.45,
  /** Chase camera: shoulder offset to the right in tiles, and how close to a wall it may come. */
  shoulder: 0.55,
  wallGap: 0.3,
  /** Seconds after the last look input before a vehicle camera swings back behind the vehicle. */
  recentre: 1.6,
} as const;

/** X1 exploration (worldgen and sim). */
export const EXPLORE = {
  /** Share of ordinary buildings with a door and an interior, by spec.open.explore.interiors 0..5. */
  interiors: [0, 0.08, 0.16, 0.26, 0.38, 0.5],
  /** Most building interiors in one world, whatever the share says (each is an area in memory). */
  maxInteriors: 48,
  /** Share of buildings with a walkable roof and a way up, by explore.roofs 0..5. Only buildings of at most maxRoofFloors. */
  roofs: [0, 0.1, 0.18, 0.28, 0.4, 0.55],
  maxRoofFloors: 4,
  /** A zip line joins two roofs when they are between these many tiles apart. */
  zipMin: 6,
  zipMax: 18,
  /** Stashes per district, by explore.secrets 0..5; collectibles per world. */
  stashesPerDistrict: [0, 1, 2, 3, 4, 6],
  collectibles: [0, 6, 10, 15, 20, 30],
  /** Vault: longest gap and tallest obstacle (in tiles) a jump clears; seconds in the air; seconds between jumps. */
  vaultGap: 1.6,
  vaultAir: 0.42,
  vaultCooldown: 0.25,
  /** Roof to roof: widest street-level gap a running jump crosses, and the most floors of height difference. */
  roofGap: 2.2,
  roofStep: 1,
  /** Seconds to climb one floor on a ladder; a zip line's speed in tiles per second. */
  climbPerFloor: 0.45,
  zipSpeed: 11,
  /** Dropping from a roof hurts above this many floors (percent of max health per floor over it). */
  safeDrop: 2,
  dropHurtPct: 8,
  /** Loot rolls per searched building interior, by the district's danger tier 1..5. */
  lootRolls: [1, 2, 2, 3, 3],
  /** Money in a stash or a searched drawer, as a share of ECONOMY.reward tier 1. */
  stashMoney: 0.35,
  /** Height of one storey in tiles (the 3D renderer's FLOOR_H) and of the roof deck above the top storey: EntityView.z on a roof. */
  floorH: 1.9,
  roofLift: 0.12,
  /** How close (tiles) the player stands to a ladder foot or top, a zip line start, a stash or a note to use it; a collectible is taken within `grab`. */
  useRange: 1.1,
  grab: 0.75,
  /** On a roof: how near the edge (tiles) a jump or a drop starts, and the margin kept from the edge while walking. */
  edgeReach: 1.25,
  edgeMargin: 0.3,
  /** Seconds in the air for a jump between roofs and for a drop, plus this much per storey dropped. */
  jumpAir: 0.5,
  dropAir: 0.3,
  dropPerFloor: 0.08,
  /** Peak of a vault's arc in tiles. */
  vaultArc: 0.7,
} as const;

/** L1 life (sim). */
export const LIFE = {
  /** Seconds between street events, by spec.open.life.events 1..5 (0 = never). */
  eventEvery: [150, 110, 80, 60, 45],
  /** A street event starts at least this far away and ends by itself after this many seconds. */
  eventMin: 30,
  eventSeconds: 75,
  /** No street event starts during a timed, tail or escort mission stage, or within this many seconds of the last one ending. */
  eventQuiet: 25,
  /** Barks: how close the player must be, and seconds before the same character speaks again. */
  barkRange: 5,
  barkEvery: 40,
  /** Seconds a spoken line stays over a head. */
  saySeconds: 3.2,
  /** Robbing a bystander: seconds they take to hand money over, and what they carry as a share of ECONOMY.reward tier 1. */
  robSeconds: 1.6,
  robMoney: 0.25,
  /** Share of bystanders with nerve "fight" who fight back when none is written. */
  fightBack: 0.12,
  /** Companions: follow distance, the distance beyond which they run to catch up, and beyond which they are brought to the player's side out of sight. */
  follow: 2.2,
  catchUp: 7,
  regroup: 40,
  /** A downed companion gets up after this many seconds once the fight is over. */
  downSeconds: 20,
  /** Companion health as an enemy health tier, and medic healing in percent of the player's max health per second out of combat. */
  companionHp: 4,
  medicHealPct: 2,
  /** Bystanders: how close (tiles) the player must stand to speak to or rob one, and how far a held-up bystander lets the player step away before running. */
  talkReach: 2.2,
  robLeave: 4,
  /** Seconds a bystander cowers from a drawn gun before running, and how close the gun must be. */
  cowerSeconds: 4,
  cowerRange: 7,
  /** A bystander who fights back: punch damage as an enemy power tier, reach in tiles, seconds between punches, and how long they keep at it. */
  punchPower: 1,
  punchReach: 1.3,
  punchEvery: 1.4,
  fightSeconds: 12,
  /** Companions run at this multiple of the player's walking speed while catching up, and fight hostiles within `engage` tiles of themselves or the player. */
  runMul: 1.3,
  engage: 9,
  /** Companions attack at this share of their weapon's rate in the player's hands. */
  companionRate: 0.6,
  /** Out of combat means no hostile within this many tiles of the player (medic healing, getting up). */
  calm: 14,
  /** Street events: reward as an ECONOMY.reward tier, a trader's price as an ECONOMY.price tier and how far a stranded walker's destination is (tiles). */
  eventReward: 1,
  traderPrice: 2,
  strandedMin: 30,
  strandedMax: 90,
  /** Ambush: how many come. Supply drop: how much farther away than the crate (tiles) its rivals start. */
  ambushSize: 3,
  rivalLead: 14,
} as const;

/** M1 missions and story (sim). */
export const STORY = {
  /** Seconds a call stays on screen: a base plus this per character of text. */
  callBase: 3.5,
  callPerChar: 0.045,
  /** Seconds between two queued calls. */
  callGap: 1.2,
  /** Tail objective: closer than `near` fills the target's notice; farther than `far` starts losing them. Tiles on foot and driving. */
  tail: { near: 5, far: 18, nearDrive: 9, farDrive: 34, lostSeconds: 6 },
  /** Notice fills in this many seconds inside a watcher's sight, and drains in this many outside it. */
  noticeFill: 1.6,
  noticeDrain: 3,
  /** A watcher sees this far ahead in a cone of this many degrees; sneaking multiplies the distance. */
  sight: 9,
  sightCone: 110,
  sneakSight: 0.4,
  /** Sneaking speed as a share of walking speed. */
  sneakSpeed: 0.5,
  /** A watcher notices someone walking (not sneaking) this close from any side, cone or not. Tiles. */
  hear: 1.6,
  /** Notice fills up to this many times faster at point blank than at the edge of sight. */
  noticeClose: 2,
  /** An idle watcher's gaze sweeps this far (radians) either side of where it last faced. */
  sweep: 0.55,
  /** Seconds the act banner stays on screen. */
  actBanner: 7,
  /** At most this many calls wait in the queue; older ones are dropped. */
  callQueue: 6,
  /** Tail objective: the target walks at this share of the player's walking speed, and drives at this share of the player's vehicle's top speed (or the fastest common car's). */
  tailWalk: 0.72,
  tailDrive: 0.6,
  /** Tail objective: the target starts moving when the player comes this close (tiles; the drive value when it drives). */
  tailStart: 24,
  tailStartDrive: 40,
  /** Tail objective by car: a car behind the target counts as on its tail only while it moves the target's way faster than this (tiles a second). */
  tailFollow: 1,
} as const;

/** V1 survival depth (sim). */
export const NEEDS = {
  /** Seconds from full to empty, by spec.open.needs.hunger and .warmth 1..5. Hunger: 20 to 8 minutes (research note 8.2 #5). */
  hungerSeconds: [1200, 960, 780, 600, 480],
  warmthSeconds: [240, 190, 150, 120, 90],
  /** Below this share the HUD warns; at 0 health drains by this percent of max per second, never below `floorPct`. */
  low: 0.25,
  starvePct: 0.6,
  floorPct: 10,
  /** Above this share health slowly comes back, percent of max per second. */
  fed: 0.6,
  fedRegenPct: 0.5,
  /** Hunger restored by a food item of tier 1..5, as a share of full. */
  food: [0.15, 0.25, 0.4, 0.6, 1],
  /** Health a food item also restores, percent of max. */
  foodHealPct: [3, 5, 8, 12, 20],
  /** Seconds a crop takes to grow, by Block.grow 1..5; it shows this many stages. */
  grow: [60, 110, 170, 240, 330],
  growStages: 3,
  /** Warmth comes back within this many tiles of a light block or campfire, or indoors. */
  fireRadius: 5,
  /** Fishing: seconds until a bite (min, max) and the window to answer it. */
  biteMin: 2.5,
  biteMax: 7,
  biteWindow: 1.4,
  /** Fishing: the rod reaches water this many tiles in front; a bite comes this much sooner within `spotRadius` of a fishing spot. */
  castReach: 3,
  spotBite: 0.6,
  spotRadius: 10,
  /** Each rod tier above the first shortens the wait for a bite by this share. */
  rodTierBite: 0.12,
  /** Interact reaches a crop, a planting spot or an animal this far from the player's centre. */
  reach: 2.2,
  /** Warmth: night counts, and these biomes are cold by day too. */
  coldBiomes: ["snow", "mountain"],
} as const;

/** V1 survival depth (sim): animals. */
export const CREATURES = {
  /** Animals kept alive around the player, by Creature.abundance 1..5 (per active ring). */
  around: [1, 2, 3, 4, 6],
  /** Most animals alive at once. */
  max: 18,
  /** Prey notices the player this far away (sneaking multiplies it by STORY.sneakSight) and runs at this share of the player's speed. */
  fleeRange: 7,
  fleeSpeed: 1.15,
  /** Feeds needed to tame: by the creature's hp tier 1..5. */
  feeds: [1, 2, 2, 3, 4],
  /** A tame herd animal gives its item once per in-game day; pets regroup like companions (LIFE.regroup). */
  tameMax: 6,
  /** Health as a share of the enemy health scale (ENEMY_HP) by the creature's hp tier. */
  hpMul: 0.5,
  /** Walking speed while grazing or roaming, and a pet's or herd animal's running speed, in tiles per second. */
  wander: 1.1,
  run: 5.5,
  /** Prey runs for this long once it notices the player, then rests (and does not notice) for `rest`. */
  fleeTime: 2.5,
  rest: 2,
  /** Spawn ring around the player (tiles, before `reach`), and how often the spawner runs (ticks). */
  ringMin: 30,
  ringMax: 44,
  every: 45,
  /** Pets: keep within `follow` tiles of the player, jump back beside them beyond `regroup`, fight hostiles within `guard` of the player. */
  follow: 2.2,
  regroup: 20,
  guard: 7,
  /** Pets: damage of one bite by Creature.bite 0..5, seconds between bites, and reach. */
  biteDamage: [0, 6, 10, 15, 21, 28],
  biteEvery: 1.1,
  biteReach: 1.3,
  /** Tame herd animals wander this far from where they were tamed. */
  herdRoam: 5,
} as const;

/** C1 city depth (sim). */
export const JOBS = {
  /** Pay per fare, delivery or target in currency units, by Job.pay 1..5; each one in a row pays this much more. */
  pay: [30, 50, 80, 120, 180],
  streak: 0.15,
  /** Taxi and courier: route length in tiles (min, max) and seconds allowed per 100 tiles on top of OPEN_FAIR.minSecondsPer100. */
  routeMin: 60,
  routeMax: 170,
  slackPer100: 9,
  /** Vigilante, bounty, rampage: targets appear at least this far away; a rampage lasts this many seconds. */
  targetMin: 34,
  rampageSeconds: 90,
  /** Seconds between a job ending and the next being offered. */
  cooldown: 8,
  /** Timer tier (missionTimer) of a timed fare or delivery, before the per-100-tile slack. */
  timer: 3,
  /** Seconds out of the job's vehicle before a vehicle job fails. */
  outSeconds: 12,
  /** Courier: parcels loaded at the depot per round. */
  courierLoad: 3,
  /** Bounty: the named target appears this far away (min, max tiles). */
  bountyMin: 70,
  bountyMax: 120,
  /** Rampage: most faction members alive near the player at once (more are sent as they fall). */
  rampageAlive: 4,
  /** The player is offered a job within this many tiles of its place's door. */
  offerRange: 4,
  /** Tries per tick to find a fare, a door or a target spot before waiting for the next tick. */
  findTries: 12,
} as const;

/** C1 city depth (sim). */
export const PROPERTY = {
  /** Price in currency units, by Property.price 1..5. */
  price: [400, 900, 1800, 3500, 6000],
  /** Income per in-game day, by Property.income 1..5 (0 = none); it waits at the property up to this many days. */
  income: [40, 80, 150, 260, 400],
  holdDays: 3,
  /** Selling an item to a shop pays this share of its price there (or of ECONOMY.reward tier 1 for items no shop sells). */
  sellShare: 0.4,
  /** Armour points of an armor item, by its tier 1..5, as a share of the player's max health. */
  armor: [0.25, 0.4, 0.6, 0.8, 1],
  /** Busted (the law reaches a player on foot who is down or cornered at 1-2 stars): money lost as a share of ECONOMY.deathCost, and guns are kept. */
  bustedShare: 0.5,
  /** Highest wanted level at which the law arrests instead of killing. */
  bustMaxStars: 2,
  /** An enforcer this close (tiles) to a player on foot who has not fought back for bustSeconds makes the arrest. */
  bustRange: 2.2,
  bustSeconds: 2.5,
  /** The player is at a property within this many tiles of its door (offered for sale, or visited when owned). */
  near: 3.5,
} as const;

/** Seconds for a mission stage timer, from the route length and the expected travel speed. */
export function missionTimer(routeTiles: number, speed: number, timerTier: number): number {
  const est = routeTiles / Math.max(1, speed);
  const floor = (routeTiles / 100) * OPEN_FAIR.minSecondsPer100;
  return Math.max(MISSION.minTimer, Math.round(Math.max(floor, est * tier(MISSION.timerSlack, timerTier))));
}

/** Hits needed to mine a block, or Infinity when the tool tier is too low. */
export function blockHits(hardness: number, blockTier: number, toolTier: number, rightTool: boolean): number {
  if (toolTier < blockTier) return Infinity;
  const power = BLOCKS.power[Math.max(0, Math.min(5, Math.round(toolTier)))]! * (rightTool ? 1 : BLOCKS.wrongTool);
  return Math.max(1, Math.ceil(tier(BLOCKS.hits, hardness) / power));
}

/**
 * Weapon kinds that are thrown: their ammo is the things carried (bottles, bombs), one a throw, with no magazine.
 * The one list for the simulation (open/crime/arsenal.ts) and the HUD's ammo line (runtime ui/open/ammo.ts).
 */
export const THROWN_WEAPON_KINDS: readonly string[] = ["thrown_bomb", "boomerang"];

export const FACTS = { startSecond: 12 } as const;
