import type { Difficulty, HumanPass, HumanProfile, HumanProfileId } from "./human";
import type { Player } from "./spec";

const tier = <T>(table: readonly T[], t: number): T => table[Math.max(1, Math.min(5, Math.round(t))) - 1]!;

export const SIDE = {
  bodyW: 0.7,
  bodyH: 1.5,
  runSpeed: [6.0, 7.0, 8.0, 9.0, 10.0],
  accelTime: 0.09,
  decelTime: 0.07,
  airControl: 0.7,
  jumpHeight: [2.6, 3.1, 3.6, 4.1, 4.6],
  jumpApexTime: 0.4,
  fallGravityMul: 1.6,
  jumpCutMul: 0.45,
  maxFallSpeed: 24,
  coyoteTime: 0.1,
  jumpBufferTime: 0.12,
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
  cornerCorrection: 0.25,
  dashLedgeSnap: 0,
  ledgeSnap: 0,
  wallJumpReach: 0.06,
  climbSpeed: 4.5,
  hurtInvuln: 1.0,
} as const;

export const TOP = {
  bodyW: 0.7,
  bodyH: 0.6,
  tall: 1.5,
  moveSpeed: [4.5, 5.25, 6.0, 6.75, 7.5],
  accelTime: 0.07,
  decelTime: 0.06,
  dashSpeed: 20,
  dashTime: 0.2,
  dashCooldown: 0.7,
  sprintMul: 1.45,
  npcSpace: 0,
  npcSpaceOpen: 0.95,
  npcPush: 4,
  hurtInvuln: 0.8,
  knockbackHold: 0,
} as const;

export const PLAYER_HP = [60, 80, 100, 130, 160];
export const WEAPON_DAMAGE = [8, 12, 16, 22, 30];
export const WEAPON_COOLDOWN = [0.7, 0.5, 0.38, 0.28, 0.2];
export const MELEE_REACH = [1.0, 1.3, 1.6, 2.0, 2.5];
export const RANGED_RANGE = [6, 8, 10, 13, 16];
export const PROJECTILE_SPEED = 14;
export const KNOCKBACK = [2, 4, 6, 9, 12];

export const ENEMY_HP = [16, 30, 50, 80, 130];
export const ENEMY_DAMAGE = [6, 10, 15, 20, 28];
export const ENEMY_SPEED = [2.1, 3.0, 3.9, 4.8, 6.0];
export const ENEMY_AGGRO_RANGE = [5, 6.5, 8, 10, 12];
export const ENEMY_ATTACK_COOLDOWN = [3.2, 2.5, 1.9, 1.4, 1.0];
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
export const BOSS_TELL_TIME = [1.1, 0.9, 0.75, 0.6, 0.5];
export const FAIR = {
  minTell: 0.4,
  maxProjectileSpeedRatio: 1.6,
  minRecovery: 0.5,
  minGapBodies: 2.2,
  maxMinions: 4,
  sideBodyTall: 0.8,
  sideBodyClear: 0.5,
  sideBodyCross: 0.8,
  sideFanGap: 0.7,
  sideStalkClear: 0.4,
} as const;

export const difficultyHpMul = (d: number) => 0.8 + 0.12 * (clampD(d) - 1);
export const difficultyDamageMul = (d: number) => 0.85 + 0.07 * (clampD(d) - 1);
const clampD = (d: number) => Math.max(1, Math.min(10, d));

export const RAMP = {
  maxStep: 3,
  topPer1000: 1,
  sideTilesPerEnemy: 60,
} as const;

export const BALANCE_WINDOW: Record<Difficulty, { bossSeconds: [number, number]; bossHpLost: [number, number]; regionMaxShare: number; regionMinShare: number }> = {
  relaxed: { bossSeconds: [35, 100], bossHpLost: [20, 55], regionMaxShare: 1, regionMinShare: 0.03 },
  standard: { bossSeconds: [40, 120], bossHpLost: [30, 70], regionMaxShare: 1.5, regionMinShare: 0.05 },
  tough: { bossSeconds: [50, 140], bossHpLost: [45, 85], regionMaxShare: 2, regionMinShare: 0.1 },
};

export const DIFFICULTY_SETTING = {
  relaxed: { enemyHp: 0.8, enemyDamage: 0.6, playerHp: 1.25 },
  standard: { enemyHp: 1, enemyDamage: 1, playerHp: 1 },
  tough: { enemyHp: 1.2, enemyDamage: 1.3, playerHp: 0.9 },
} as const;

export const REVISION_BALANCE = {
  easier: { hp: 0.8, damage: 0.75 },
  harder: { hp: 1.2, damage: 1.25 },
  hp: [0.15, 6],
  damage: [0.1, 4],
  regionStep: 1,
} as const;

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

export const PACE = { personPerMidBot: 2, shortShare: 0.5 } as const;

export const HUMAN_PASS: Record<Difficulty, HumanPass> = {
  relaxed: { tries: [1, 2], seconds: [20, 90], winShare: 0.66, trivialHpLost: 10, firstTry: [0.6, 1], firstLoss: 55, regionFalls: 0.5 },
  standard: { tries: [1, 3], seconds: [25, 110], winShare: 0.66, trivialHpLost: 20, firstTry: [0.3, 1], firstLoss: 80, regionFalls: 1 },
  tough: { tries: [1, 5], seconds: [30, 130], winShare: 0.66, trivialHpLost: 35, firstTry: [0, 0.4], firstLoss: 105, regionFalls: 2 },
};

export const HUMAN_ADDS = {
  share: 0.35,
  shieldShare: 0.25,
  floor: 0.25,
  hpStep: 0.8,
} as const;

export const HUMAN_STEER = {
  hp: [0.15, 6],
  damage: [0.1, 4],
} as const;

export const HAZARD_EASE = { key: "hazard.damage", floor: 0.5, least: 0.85 } as const;

export const HUMAN_SHOP: Record<Difficulty, { need: number; named: number; rich: number }> = {
  relaxed: { need: 0.7, named: 0.6, rich: 10 },
  standard: { need: 0.85, named: 0.8, rich: 10 },
  tough: { need: 1, named: 1, rich: 10 },
};

export const HUMAN_WAVES: Record<Difficulty, { clear: [number, number]; hpLost: [number, number] }> = {
  relaxed: { clear: [0.2, 0.9], hpLost: [2, 30] },
  standard: { clear: [0.35, 0.95], hpLost: [5, 40] },
  tough: { clear: [0.5, 1], hpLost: [10, 55] },
};

export const HUMAN_SEEDS = 3;
export const HUMAN_BUDGET_MS = 12_000;
export const HUMAN_FIGHT_SECONDS = 3000;
export const HUMAN_BOSS_SECONDS = 1200;
export const HUMAN_FIGHT_CAP = 4800;

export const HUMAN_OPEN = {
  fightSeconds: 1000,
  replaySeconds: 180,
  budgetMs: 25_000,
  abortFactor: 8,
  fightCap: 180,
  botPressGap: 0.22,
  minPresses: 20,
  botGap: [0.1, 1],
  wrongWayLegs: 2,
  minTravelForWrongWay: 5,
  steer: {
    rounds: 4,
  },
} as const;

export const HUMAN_CALIBRATION = { minSamples: 30, maxShift: 1.5 } as const;
export const HUMAN_FALLS_PER_10MIN: Record<Difficulty, number> = { relaxed: 0.5, standard: 1, tough: 2 };

export const UPGRADE_TIER_PCT = [0, 5, 10, 15, 20, 25] as const;
export const UPGRADE_TIER_STATS: readonly string[] = ["max_hp", "damage", "move_speed", "attack_speed", "dash_cooldown", "area", "pickup_range", "armor", "xp_gain", "luck"];

export const XP = {
  next: (level: number) => Math.round(20 + 12 * (level - 1) ** 1.4),
  perKill: [2, 4, 7, 11, 18],
} as const;

export const DEFEND_TARGET_HP = [120, 180, 240, 320, 400];

export const t5 = tier;

export interface SideEnvelope {
  runSpeed: number;
  jumpHeight: number;
  gravity: number;
  jumpSpeed: number;
  jumpDistance: number;
  maxClimb: number;
  maxGap: number;
  dashDistance: number;
}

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

export const OPEN = {
  size: { S: 192, M: 256, L: 320 },
  chunk: 32,
  districtCell: 8,
  activeRadius: 48,
  despawnRadius: 64,
  maxEntities: 220,
  maxStep: 0.5,
  road: { street: 4, avenue: 6, path: 2, sidewalk: 1, water: 6 },
  interior: { w: 30, h: 22 },
  discoverRadius: 14,
  towerReveal: 48,
  genBudgetMs: 1500,
  streamReserve: 16,
  streamEvery: 15,
  exploreRadius: 40,
  screen: { x: 24, y: 16 },
  autosaveSeconds: 120,
  ambientEvery: 30,
  ambientTries: 4,
  ambientEnemies: [0, 2, 3, 3, 4, 5, 6, 7, 8, 9, 10],
} as const;

export const CLOCK = {
  dayLength: [360, 600, 900, 1200, 1800],
  dawn: 5,
  day: 7,
  dusk: 18,
  night: 20,
  duskWarning: 60,
  walkDetour: 1.4,
  homeSlack: 20,
  warnMax: 90,
  sleepSeconds: 3,
  nightCap: [0, 2, 4, 6, 9, 12],
  wake: 7,
  sleepFrom: 18,
  sleepUntil: 6,
  sleepClear: 12,
} as const;

export const VEHICLE = {
  topSpeed: [10, 13, 16, 20, 25],
  minOverSprint: 1.5,
  doorClear: 2,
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
  turnRate: [1.6, 2.0, 2.4, 2.9, 3.4],
  grip: [3.5, 4.5, 6, 8, 11],
  hp: [120, 200, 300, 450, 700],
  crashSpeed: 6,
  crashDamage: 4,
  ramSpeed: 5,
  ramDamage: 2.2,
  wreckDelay: 3,
  explodeRadius: 2.5,
  explodeDamagePct: 35,
  explodeDamage: 60,
  stage: { dented: 0.6, smoking: 0.3 },
  smokingTop: 0.85,
  burningTop: 0.6,
  explodeCore: 0.4,
  explodeEdge: 0.35,
  explodePush: 9,
  explodePushRadius: 1.6,
  chainDelay: 1.2,
  wreckLinger: 20,
  wreckLingerMax: 45,
  wreckCap: 10,
  wreckMass: 0.6,
  enterRange: 1.8,
  trafficSpeed: 0.5,
  reverse: 0.4,
  reverseAngle: 135,
  brake: 2.6,
  handbrake: 1.1,
  handbrakeGrip: 0.22,
  cornerSlow: 0.5,
  gallop: 1.3,
  enterTime: 0.3,
  exitTime: 0.2,
  enterMaxSpeed: 4,
  throwSpeed: 13,
  throwDamagePct: 10,
  ramRange: 14,
  ramWindow: 1.4,
  ramCooldown: 4,
  stuckReverse: 1.5,
  stuckReset: 5,
  pursueGap: 5,
  thrustPeak: 1.6,
  thrustExp: 2,
  thrustFloor: 0.2,
  rollDrag: 0.9,
  rollFloor: 0.3,
  turnPeakShare: 0.25,
  turnFallEnd: 1,
  turnAtTop: 0.55,
  handbrakeYaw: 1.3,
  glanceAngle: 40,
  glanceAlign: 0.5,
  glanceFriction: 0.2,
  spinGain: 1.2,
  spinMax: 12,
  spinDamp: 6,
  spinPlayer: 0.4,
} as const;

export const AMBIENT = {
  cars: [0, 3, 6, 10, 14, 18],
  peds: [0, 4, 8, 12, 18, 24],
  ringMin: 30,
  ringMax: 46,
  despawn: 56,
  fleeRadius: 9,
  every: 20,
  tries: 3,
  ray: 4,
  honkAfter: 2,
  passAfter: 4,
  giveUp: 8,
  turnMax: 12,
  carGap: 8,
  pedSpeed: 1.4,
  pedRun: 4.6,
  pedHp: 20,
  fleeTime: 6,
  dodgeSpeed: 7,
  dodgeTime: 0.35,
  dodgeWarn: 0.9,
} as const;

export const WANTED = {
  heat: { assault: 0.5, theft: 1, vandalism: 0.2, murder: 1.2, vehicle: 0.6, trespass: 0.3, law: 1.5 },
  heatMul: [0.6, 0.8, 1, 1.25, 1.5],
  reportDelay: 3,
  witnessRadius: 14,
  escape: [0, 8, 12, 18, 24, 28],
  searchRadius: [0, 30, 40, 55, 70, 90],
  foot: [0, 2, 4, 6, 7, 8],
  cars: [0, 0, 1, 2, 3, 4],
  spawnMin: 30,
  spawnMax: 46,
  respawnGrace: 5,
  sight: 20,
  cool: 0.04,
  spawnEvery: 1.2,
  patrols: 2,
  riseGap: 4,
  carEvery: 4,
} as const;

export const FACTION = {
  repTier: [5, 12, 25],
  hostileBelow: -30,
  friendlyAbove: 30,
  assault: -3,
  kill: -8,
  start: { hostile: -50, neutral: 0, friendly: 50 },
  alertRadius: 12,
} as const;

export const ARSENAL = {
  mag: [6, 10, 16, 24, 40],
  reload: [1.8, 1.5, 1.2, 1.0, 0.8],
  pickup: [6, 12, 24, 36, 60],
  autoRate: [5, 7, 9, 11, 13],
  maxWeapons: 8,
} as const;

export const ECONOMY = {
  reward: [0, 50, 120, 250, 500, 1000],
  price: [0, 20, 60, 150, 400, 1000],
  deathCost: [0, 5, 10, 15, 20, 30],
  drop: [0, 2, 5, 9, 15, 25],
  garage: 2,
} as const;

export const BLOCKS = {
  hits: [1, 3, 5, 8, 12],
  power: [1, 1.6, 2.4, 3.6, 5.4, 8.1],
  wrongTool: 0.5,
  reach: 2.2,
  placeCooldown: 0.15,
  stationReach: 3,
  density: [0, 0.004, 0.01, 0.025, 0.05, 0.1],
  maxEdits: 6000,
  homeRadius: 16,
  stationWalk: 40,
  lightRadius: 6,
  mineEvery: 0.25,
  forget: 5,
  refuseEvery: 3,
} as const;

export const MISSION = {
  timerSlack: [2.4, 2.0, 1.7, 1.45, 1.25],
  minTimer: 30,
  arriveRadius: 3,
  raceSpacing: [18, 40],
  raceMinRoute: [240, 320, 400, 480, 560],
  raceWaypoints: 4,
  chaseEscape: 70,
  chaseStart: 40,
  chaseShare: 0.85,
  chaseRams: 5,
  chaseRamSpeed: 1.5,
  chaseRamGap: 0.6,
  leaveGrace: 8,
  escortFollow: 2.5,
  escortWait: 18,
  escortHp: 2,
} as const;

export const SENT = { maxAlive: 12, clear: 8, near: 4 } as const;

export const OPEN_FAIR = {
  minSpawnDistance: 24,
  view: { foot: 28, drive: 66 },
  hostileEdge: { foot: 4, drive: 10 },
  missionSpawnReach: 24,
  postReach: 6,
  postedCalm: 1.5,
  ramTell: 0.6,
  safeRadius: 14,
  respawnGrace: 5,
  minSecondsPer100: 8,
} as const;

export const CAMERA = {
  fov: { overhead: 38, chase: 55, first: 72 },
  eye: { foot: 1.05, drive: 0.95 },
  chase: { back: 6.2, up: 2.8, backDrive: 7.5, upDrive: 3.2 },
  pitch: { min: -70, max: 70, chaseMin: -35, chaseMax: 40 },
  look: { mouse: 0.0024, stick: 2.6, key: 2.2, touch: 0.006 },
  near: 0.08,
  fadeBand: 6,
  assist: 0.09,
  blend: 0.45,
  shoulder: 0.55,
  wallGap: 0.3,
  recentre: 1.6,
} as const;

export const EXPLORE = {
  interiors: [0, 0.08, 0.16, 0.26, 0.38, 0.5],
  maxInteriors: 48,
  roofs: [0, 0.1, 0.18, 0.28, 0.4, 0.55],
  maxRoofFloors: 4,
  zipMin: 6,
  zipMax: 18,
  stashesPerDistrict: [0, 1, 2, 3, 4, 6],
  collectibles: [0, 6, 10, 15, 20, 30],
  vaultGap: 1.6,
  vaultAir: 0.42,
  vaultCooldown: 0.25,
  roofGap: 2.2,
  roofStep: 1,
  climbPerFloor: 0.45,
  zipSpeed: 11,
  safeDrop: 2,
  dropHurtPct: 8,
  lootRolls: [1, 2, 2, 3, 3],
  stashMoney: 0.35,
  floorH: 1.9,
  roofLift: 0.12,
  useRange: 1.1,
  grab: 0.75,
  edgeReach: 1.25,
  edgeMargin: 0.3,
  jumpAir: 0.5,
  dropAir: 0.3,
  dropPerFloor: 0.08,
  vaultArc: 0.7,
} as const;

export const LIFE = {
  eventEvery: [150, 110, 80, 60, 45],
  eventMin: 30,
  eventSeconds: 75,
  eventQuiet: 25,
  barkRange: 5,
  barkEvery: 40,
  saySeconds: 3.2,
  robSeconds: 1.6,
  robMoney: 0.25,
  fightBack: 0.12,
  follow: 2.2,
  catchUp: 7,
  regroup: 40,
  downSeconds: 20,
  companionHp: 4,
  medicHealPct: 2,
  talkReach: 2.2,
  robLeave: 4,
  cowerSeconds: 4,
  cowerRange: 7,
  punchPower: 1,
  punchReach: 1.3,
  punchEvery: 1.4,
  fightSeconds: 12,
  runMul: 1.3,
  engage: 9,
  companionRate: 0.6,
  calm: 14,
  eventReward: 1,
  traderPrice: 2,
  strandedMin: 30,
  strandedMax: 90,
  ambushSize: 3,
  rivalLead: 14,
} as const;

export const STORY = {
  callBase: 3.5,
  callPerChar: 0.045,
  callGap: 1.2,
  tail: { near: 5, far: 18, nearDrive: 9, farDrive: 34, lostSeconds: 6 },
  noticeFill: 1.6,
  noticeDrain: 3,
  sight: 9,
  sightCone: 110,
  sneakSight: 0.4,
  sneakSpeed: 0.5,
  hear: 1.6,
  noticeClose: 2,
  sweep: 0.55,
  actBanner: 7,
  callQueue: 6,
  tailWalk: 0.72,
  tailDrive: 0.6,
  tailStart: 24,
  tailStartDrive: 40,
  tailFollow: 1,
} as const;

export const NEEDS = {
  hungerSeconds: [1200, 960, 780, 600, 480],
  warmthSeconds: [240, 190, 150, 120, 90],
  low: 0.25,
  starvePct: 0.6,
  floorPct: 10,
  fed: 0.6,
  fedRegenPct: 0.5,
  food: [0.15, 0.25, 0.4, 0.6, 1],
  foodHealPct: [3, 5, 8, 12, 20],
  grow: [60, 110, 170, 240, 330],
  growStages: 3,
  fireRadius: 5,
  biteMin: 2.5,
  biteMax: 7,
  biteWindow: 1.4,
  castReach: 3,
  spotBite: 0.6,
  spotRadius: 10,
  rodTierBite: 0.12,
  reach: 2.2,
  coldBiomes: ["snow", "mountain"],
} as const;

export const CREATURES = {
  around: [1, 2, 3, 4, 6],
  max: 18,
  fleeRange: 7,
  fleeSpeed: 1.15,
  feeds: [1, 2, 2, 3, 4],
  tameMax: 6,
  hpMul: 0.5,
  wander: 1.1,
  run: 5.5,
  fleeTime: 2.5,
  rest: 2,
  ringMin: 30,
  ringMax: 44,
  every: 45,
  follow: 2.2,
  regroup: 20,
  guard: 7,
  biteDamage: [0, 6, 10, 15, 21, 28],
  biteEvery: 1.1,
  biteReach: 1.3,
  herdRoam: 5,
} as const;

export const JOBS = {
  pay: [30, 50, 80, 120, 180],
  streak: 0.15,
  routeMin: 60,
  routeMax: 170,
  slackPer100: 9,
  targetMin: 34,
  rampageSeconds: 90,
  cooldown: 8,
  timer: 3,
  outSeconds: 12,
  courierLoad: 3,
  bountyMin: 70,
  bountyMax: 120,
  rampageAlive: 4,
  offerRange: 4,
  findTries: 12,
} as const;

export const PROPERTY = {
  price: [400, 900, 1800, 3500, 6000],
  income: [40, 80, 150, 260, 400],
  holdDays: 3,
  sellShare: 0.4,
  armor: [0.25, 0.4, 0.6, 0.8, 1],
  bustedShare: 0.5,
  bustMaxStars: 2,
  bustRange: 2.2,
  bustSeconds: 2.5,
  near: 3.5,
} as const;

export function missionTimer(routeTiles: number, speed: number, timerTier: number): number {
  const est = routeTiles / Math.max(1, speed);
  const floor = (routeTiles / 100) * OPEN_FAIR.minSecondsPer100;
  return Math.max(MISSION.minTimer, Math.round(Math.max(floor, est * tier(MISSION.timerSlack, timerTier))));
}

export function blockHits(hardness: number, blockTier: number, toolTier: number, rightTool: boolean): number {
  if (toolTier < blockTier) return Infinity;
  const power = BLOCKS.power[Math.max(0, Math.min(5, Math.round(toolTier)))]! * (rightTool ? 1 : BLOCKS.wrongTool);
  return Math.max(1, Math.ceil(tier(BLOCKS.hits, hardness) / power));
}

export const THROWN_WEAPON_KINDS: readonly string[] = ["thrown_bomb", "boomerang"];

export const FACTS = { startSecond: 12 } as const;

export const REGARD = {
  deeds: { harm: -1, theft: -2, help: 1, broken_word: -2, waste: -0.5, kindness: 1, killing: -1 },
  told: 0.5,
  tellSeconds: 45,
  every: { harm: 4, theft: 0, help: 0, broken_word: 0, waste: 20, kindness: 0, killing: 20 },
  sight: 8,
  hostileNear: 6,
  priceTimes: { hates: 1.5, cold: 1.2, even: 1, warm: 0.9, loyal: 0.75 },
  partingSeconds: 3,
  standHealPct: 50,
  standBelowPct: 40,
  standBehind: 2.5,
  leaveFrom: 12,
  open: { failed: -0.5, walkedOut: -1.5, wordSpeed: 4 },
} as const;

export const DISTRICT_SCARS = {
  margin: 4,
  roadClear: 1,
  razed: { burned: 6, flooded: 2, collapsed: 7, frozen: 1, overgrown: 3, emptied: 2, rebuilt: 0, occupied: 2 },
  scatter: { burned: 14, flooded: 0, collapsed: 26, frozen: 10, overgrown: 40, emptied: 6, rebuilt: 0, occupied: 12 },
  pools: { flooded: 16, frozen: 0 },
  poolSize: [3, 7],
  lamps: { rebuilt: 24, occupied: 8 },
  bandDepth: 3,
  barrier: [8, 14],
  clearing: [4, 8],
  edgeMin: 8,
  doorClear: 7,
  holders: 8,
  holderGap: 7,
  holderNear: 14,
  tries: 24,
  peds: { burned: -2, flooded: -2, collapsed: -1, frozen: -1, overgrown: -1, emptied: -5, rebuilt: 1, occupied: -5 },
  traffic: { burned: -1, flooded: -2, collapsed: -1, frozen: -1, overgrown: -1, emptied: -5, rebuilt: 1, occupied: -5 },
} as const;

export const SCARS = {
  keepClear: 2,
  arrivalClear: 4,
  settleTicks: 20,
  maxStructural: 4,
  shortcutTries: 40,
  shortcutWall: 6,
  shortcutSaves: 14,
  pocketTries: 20,
  pocketDepth: 3,
  rubble: 6,
  pools: 3,
  poolMin: 6,
  poolMax: 26,
  bushes: 9,
  lamps: 6,
  holders: 3,
  holderGap: 9,
  closeWidth: 4,
  sideProofs: 3,
  sideSources: 4,
  cellarDepth: 4,
  cellarWidth: 5,
  nookDepth: 4,
  vineMin: 3,
  vineMax: 12,
  bridgeMax: 9,
} as const;
