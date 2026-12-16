/**
 * Sim-local feel constants.
 *
 * Everything that has a number in @gen/spec tuning.ts is read from there. These
 * are only the knobs tuning.ts does not cover (hit-stop lengths, buffer windows,
 * arc widths). They are engine-wide, never per game, and never written by models.
 */
export const FEEL = {
  /** Seconds an attack, dash or interact press is remembered before it can fire. */
  inputBuffer: 0.15,
  /** Seconds after a swing ends during which the next combo hit continues the chain. */
  comboWindow: 0.38,
  /** Swing duration as a fraction of the weapon cooldown, clamped below. */
  swingFrac: 0.8,
  swingMin: 0.18,
  swingMax: 0.34,
  /** Fraction of the swing during which the hitbox is live. */
  swingActive: 0.65,
  /** Forward impulse on a melee swing, tiles/s. */
  lungeSide: 3.2,
  lungeTop: 5.0,
  /**
   * Top view (facing and twin_stick aim): an attack aimed within this many degrees of a hostile
   * in sight and in range goes to it (combat/aim.ts softLock). Research note 3.2: 15-30 degrees; built and
   * tested at 20. Off (0): regional games play on foot exactly as before until the bots are re-proven with it.
   */
  aimAssistDeg: 0 as number,
  /**
   * A boss's body does no contact damage during its intro and its phase changes (boss/machine.ts). Off: regional
   * games play on foot exactly as before until the bots are re-proven with each on-foot change (Milestone 2).
   */
  bossCalm: false as boolean,
  /**
   * A boss's body is not an attack (feedback round, stream C): every boss attack shows a tell of at least
   * FAIR.minTell, and walking into a boss that stands, stalks or recovers shows none. On: the body deals contact
   * damage only while a pattern marked `body` in boss/registry.ts strikes (after its tell has run); in every other
   * state it is passable and harmless (boss/helpers.ts restContact, boss/machine.ts updateBoss). Off: the old rule,
   * full contact damage in every state but dormant and intro. Bosses differ from ordinary enemies (whose bodies keep
   * hurting on touch) because a boss is fought at close range for a minute or more and an enemy for seconds: an
   * untelegraphed body that steps onto a melee player in its idle, wind-up, stun or recovery turned the fight into
   * a test of standing 0.2 s further away. Harmless also in a body attack's wind-up (until its tell has run) and
   * in its stun and slow-down. Solidity is unchanged: a boss's body never blocked or pushed the player, and does not now.
   * Built and tested (boss/body.test.ts) but shipped off: with it on, auto-balance tunes a stored game's boss (Clockwork
   * Mouse, seed 651536832) until the mid bot loses, and twelve recorded human-model runs in @gen/verify move. Switch it
   * on together with those.
   */
  bossBodyInAttackOnly: false as boolean,
  /** Full arc of melee swings in degrees (top view must be at least 100). */
  sideArcDeg: 160,
  topArcDeg: 130,
  thrustWidth: 0.7,
  thrustReachMul: 1.5,
  /** Final combo hit multipliers. */
  finisherDamage: 1.5,
  finisherKnockback: 1.5,

  hitstopHit: 3,
  hitstopCrit: 5,
  hitstopKill: 5,
  hitstopHeavyKill: 9,
  hitstopPlayerHurt: 6,
  hitstopBossPhase: 18,
  hitstopBossDeath: 24,
  /** Slow motion after a boss dies. */
  bossDeathSlow: 0.3,
  bossDeathSlowTime: 1.8,
  /** Camera shake amounts, in tiles of maximum displacement. */
  shakeHit: 0.06,
  shakeKill: 0.12,
  shakeHeavyKill: 0.3,
  shakePlayerHurt: 0.3,
  shakeBossPhase: 0.6,
  shakeBossDeath: 0.9,
  shakePound: 0.35,
  shakeExplosion: 0.3,

  /** Enemies fade in and cannot hurt or be hurt for this long after appearing. */
  enemySpawnTime: 0.5,
  /** Knockback stagger: the enemy's AI pauses. */
  staggerTime: 0.25,
  /** Player loses control briefly after being knocked back. */
  playerHurtLock: 0.12,
  /** Player knockback speed when hurt, tiles/s. */
  playerKnockback: 7,

  /** Base enemy projectile speed before the FAIR cap, tiles/s. */
  enemyProjectileSpeed: 8.5,
  critBase: 0.05,
  stompBounceMul: 0.8,
  /** Hazard tiles cost this fraction of max health and return the player to safe ground. */
  hazardDamagePct: 0.1,
  /** Activation range around the player for entities outside the player's room. */
  activeRangeX: 18,
  activeRangeY: 12,
  /** Range of the interact prompt in tiles. */
  interactRange: 1.4,
  /** Top view (#28): how far, in tiles, the player steps aside to slide past a corner it only clips. */
  cornerSlide: 0.4,
  pickupRange: 0.9,
  magnetRange: 5,
  /** Ranged charge weapon: seconds to full charge. */
  chargeTime: 0.9,
  /** heal_pulse: percent of max health per damage tier step, and cooldown multiple. */
  healPulseBasePct: 10,
  healPulsePerTier: 5,
  healPulseCooldownMul: 18,
  /** Passive weapons. */
  orbitRadius: 1.6,
  orbitSpeed: 3.2,
  orbitHitCooldown: 0.45,
  auraCooldownMul: 2,
  autoShotRange: 10,
  /** Status effects. */
  burnTime: 3,
  burnTick: 0.5,
  burnFrac: 0.12,
  chillTime: 2,
  chillMul: 0.55,
  playerChillMul: 0.75,
  poisonTime: 6,
  poisonTick: 1,
  poisonFrac: 0.08,
  shockStun: 0.45,
  playerShockStun: 0.2,
  chainRange: 3.5,
  chainFrac: 0.5,
  /** shield_block: damage from the front is blocked; inside this window projectiles reflect. */
  perfectBlock: 0.22,
  blockMoveMul: 0.5,
  /** Boss defaults. */
  bossIntroTime: 1.6,
  bossTransitionTime: 1.2,
  bossBaseRecovery: 1.0,
  bossWakeRange: 11,
  /**
   * Push blocks: seconds of walking into a block before it slides. Long enough
   * that brushing past one does not shove it; a deliberate push is a held step.
   */
  pushHold: 0.35,
  /**
   * Top view: a block that can no longer reach any pressure plate slides back
   * to its start cell once the player is at least this many tiles away.
   */
  pushResetDistance: 2,
} as const;
