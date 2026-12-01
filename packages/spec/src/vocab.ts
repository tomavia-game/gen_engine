/**
 * The runtime's vocabulary.
 *
 * Every id a model may write into a game spec is declared here, with the one-line
 * description that is shown to the model. The simulation must implement every id
 * marked `enabled`. A test in @gen/sim asserts that, so prompts cannot drift from
 * the engine. Adding a mechanic to the engine means: add it here, implement it in
 * the sim, and it becomes available to every future game.
 *
 * Tiers: wherever a field is described as a "tier", it is an integer 1..5 that the
 * sim maps to real numbers through the tables in tuning.ts, scaled by region
 * difficulty and by auto-balance. Models write intent (tiers); code owns numbers.
 */

export type View = "side" | "top";
export const VIEWS: readonly View[] = ["side", "top"];

export interface VocabEntry {
  /** Shown to the model. One line, concrete, mechanical. */
  desc: string;
  /** Views this entry works in. Omitted means both. */
  views?: readonly View[];
  /** False hides the entry from prompts until the sim implements it. */
  enabled?: boolean;
}

const v = <T extends Record<string, VocabEntry>>(t: T): { readonly [K in keyof T]: VocabEntry } => t;

/* ------------------------------------------------------------------ player */

export const ABILITIES = v({
  double_jump: { desc: "Second jump in mid-air.", views: ["side"] },
  dash: { desc: "Short burst of speed with brief invulnerability. Air dash in side view, dodge roll in top view." },
  wall_jump: { desc: "Slide down walls and jump off them.", views: ["side"] },
  glide: { desc: "Hold jump while falling to descend slowly.", views: ["side"] },
  ground_pound: { desc: "Slam straight down from the air, damaging enemies and breaking weak floors.", views: ["side"] },
  stomp: { desc: "Landing on an enemy's head damages it and bounces the player.", views: ["side"] },
  sprint: { desc: "Hold dash to run faster instead of dodging.", views: ["top"] },
  swim: { desc: "Can enter water tiles instead of being blocked by them." },
  shield_block: { desc: "Hold special to block frontal damage; a well-timed block reflects projectiles." },
  magnet: { desc: "Pickups fly to the player from a distance." },
  light: { desc: "Carries a light that reveals dark areas." },
});
export type AbilityId = keyof typeof ABILITIES;

export const WEAPON_KINDS = v({
  melee_swing: { desc: "Arc swing in front of the player. Supports 1-3 hit combos." },
  melee_thrust: { desc: "Long narrow stab; more reach, less arc." },
  melee_spin: { desc: "360 degree spin hitting everything adjacent." },
  ranged_shot: { desc: "Fires projectiles in the aim direction. count/spread/pierce/bounce/homing tune it." },
  ranged_charge: { desc: "Hold to charge, release for a stronger, larger shot." },
  thrown_bomb: { desc: "Lobbed explosive that detonates in an area after a short fuse." },
  boomerang: { desc: "Flies out and returns, hitting on both passes." },
  orbit: { desc: "Passive blades or orbs circling the player that damage on contact." },
  aura: { desc: "Passive damaging zone around the player that pulses on a cooldown." },
  auto_shot: { desc: "Automatically fires at the nearest enemy on a cooldown." },
  heal_pulse: { desc: "Special: restores health on a long cooldown." },
  none: { desc: "No attack. For peaceful, stealth, puzzle or story games." },
});
export type WeaponKind = keyof typeof WEAPON_KINDS;

export const AIM_MODES = v({
  facing: { desc: "Attacks go where the player is moving or facing." },
  twin_stick: { desc: "Aim independently with mouse, right stick or a second touch stick.", views: ["top"] },
  auto: { desc: "Attacks target the nearest enemy automatically." },
});
export type AimMode = keyof typeof AIM_MODES;

export const ELEMENTS = v({
  none: { desc: "Plain damage." },
  fire: { desc: "Burn: damage over time for a few seconds." },
  ice: { desc: "Chill: slows the target." },
  poison: { desc: "Poison: slow damage over a longer time." },
  electric: { desc: "Shock: brief stun and chains to one nearby target." },
  arcane: { desc: "Arcane: ignores shields." },
});
export type ElementId = keyof typeof ELEMENTS;

/* ----------------------------------------------------------------- enemies */

export const ENEMY_ARCHETYPES = v({
  walker: { desc: "Patrols back and forth, turning at walls and ledges. Hurts on contact." },
  chaser: { desc: "Notices the player within aggro range and pursues. Hurts on contact." },
  charger: { desc: "Winds up with a visible tell, then dashes in a straight line. Briefly stunned if it hits a wall." },
  hopper: { desc: "Moves in jumps toward the player. In top view each landing is a small telegraphed shockwave." },
  flyer: { desc: "Hovers and drifts in a wave pattern, then swoops at the player." },
  shooter: { desc: "Keeps its distance and fires aimed projectiles after a short tell." },
  turret: { desc: "Stationary. Fires straight, burst or rotating patterns on a fixed rhythm." },
  lobber: { desc: "Lobs arcing bombs at the player's position. The landing spot is marked first." },
  exploder: { desc: "Runs at the player, flashes, then explodes in an area and dies." },
  shielded: { desc: "Blocks damage from the front. Vulnerable from behind or just after its own attack." },
  ambusher: { desc: "Hidden until the player is near, then lunges and retreats to hide again." },
  spawner: { desc: "A nest that periodically spawns its minion enemy until destroyed." },
  splitter: { desc: "Splits into smaller copies of its minion enemy when killed." },
  brute: { desc: "Slow and heavy. Long telegraphed slam with a shockwave. Resists knockback." },
  sniper: { desc: "Long range. Shows a laser sight tell, then fires one fast high-damage shot. Backs away when approached." },
  teleporter: { desc: "Blinks next to the player, attacks, then blinks away." },
  swarm: { desc: "Tiny weak units that move as a flock. Spawned in groups." },
  healer: { desc: "Avoids the player and heals nearby enemies. A priority target." },
  orbiter: { desc: "Circles the player at a fixed radius and fires inward on a rhythm." },
  guard: { desc: "Stands at a post until the player enters its zone, then fights with melee swings and returns when the player leaves." },
});
export type EnemyArchetype = keyof typeof ENEMY_ARCHETYPES;

export const BOSS_PATTERNS = v({
  charge: { desc: "Telegraphed dash across the arena in a line toward the player." },
  slam: { desc: "Rises, then slams down sending shockwaves outward. Jump or dash over them." },
  fan: { desc: "A fan of projectiles aimed at the player." },
  ring: { desc: "A radial burst of projectiles. Successive rings are offset so gaps move." },
  spiral: { desc: "Rotating streams of projectiles for a few seconds." },
  aimed_burst: { desc: "A quick volley of shots aimed at where the player is." },
  rain: { desc: "Marks spots on the ground, then projectiles fall on them." },
  summon: { desc: "Calls a few minion enemies. Capped so the arena never floods." },
  laser_sweep: { desc: "A telegraphed beam that sweeps across part of the arena." },
  leap: { desc: "Leaps to the player's position. A growing shadow shows where it will land." },
  teleport_strike: { desc: "Vanishes, reappears beside the player with a tell, then strikes." },
  wall: { desc: "A wall of projectiles crosses the arena with a gap to slip through." },
  spikes: { desc: "Lines or patches of ground erupt after a visible warning." },
  shield_phase: { desc: "Becomes invulnerable until the player destroys its pylons or minions." },
  bomb_lob: { desc: "Lobs bombs that leave lingering hazard pools." },
  sweep_melee: { desc: "A wide telegraphed melee cleave around the boss." },
  dash_combo: { desc: "Two to four short dashes in quick succession, each with a brief tell." },
  enrage: { desc: "Passive for a phase: faster movement and shorter cooldowns." },
});
export type BossPattern = keyof typeof BOSS_PATTERNS;

export const BOSS_MOVEMENT = v({
  stalk: { desc: "Walks slowly toward the player between attacks." },
  hover: { desc: "Floats, keeping a middle distance." },
  stationary: { desc: "Does not move; the arena is built around it." },
  orbit: { desc: "Circles the arena center." },
  flee: { desc: "Keeps away from the player and attacks at range." },
  patrol: { desc: "Moves between fixed points of the arena." },
});
export type BossMovement = keyof typeof BOSS_MOVEMENT;

/* ------------------------------------------------------------------- world */

export const BIOMES = v({
  forest: { desc: "Temperate woodland: oaks, pines, ferns, mossy rocks." },
  meadow: { desc: "Open grassland with flowers, hedges and low stone walls." },
  autumn_woods: { desc: "Red and gold trees, leaf piles, mist." },
  jungle: { desc: "Dense tropical growth, vines, giant leaves, ruins." },
  swamp: { desc: "Murky water, reeds, twisted trees, fog." },
  desert: { desc: "Dunes, cacti, sandstone, bones." },
  beach: { desc: "Sand, palms, shells, driftwood, tide pools." },
  snow: { desc: "Snowfields, frosted pines, ice." },
  mountain: { desc: "Cliffs, boulders, sparse pines, wind." },
  cave: { desc: "Rock, stalagmites, glowing mushrooms, darkness." },
  crystal_cave: { desc: "Caverns lit by large coloured crystals." },
  volcano: { desc: "Basalt, lava, embers, ash." },
  ruins: { desc: "Overgrown ancient stonework, broken pillars, statues." },
  temple: { desc: "Intact sacred architecture: altars, braziers, carved walls." },
  castle: { desc: "Stone halls, banners, armour stands, torches." },
  dungeon: { desc: "Brick cells, chains, barrels, grates." },
  crypt: { desc: "Tombs, coffins, candles, bones, cobwebs." },
  haunted: { desc: "Dead trees, crooked fences, gravestones, lanterns." },
  village: { desc: "Cottages, market stalls, wells, fences, carts." },
  city: { desc: "Streets, lamps, shopfronts, crates, signs." },
  sewer: { desc: "Pipes, grates, slime, brick tunnels." },
  factory: { desc: "Machines, conveyor belts, gears, steam." },
  lab: { desc: "Clean panels, tanks, consoles, cables." },
  space_station: { desc: "Metal corridors, viewports, cargo, airlocks." },
  alien: { desc: "Strange flora, bioluminescence, unfamiliar rock forms." },
  sky_islands: { desc: "Floating islands, clouds, windmills, bridges." },
  underwater: { desc: "Coral, kelp, bubbles, sunken wrecks." },
  candyland: { desc: "Sweets, frosting, lollipop trees, bright colours." },
  library: { desc: "Bookshelves, desks, candles, ladders, scrolls." },
  farm: { desc: "Fields, barns, hay, crops, scarecrows." },
});
export type BiomeId = keyof typeof BIOMES;

export const LAYOUTS = v({
  side_linear: { desc: "Left-to-right stage with checkpoints. The classic action platformer level.", views: ["side"] },
  side_vertical: { desc: "A climb: the goal is at the top (or a descent to the bottom).", views: ["side"] },
  side_hub: { desc: "Interconnected chambers with ability- and key-gated paths. Metroidvania-lite; rewards backtracking.", views: ["side"] },
  side_arena: { desc: "One contained arena for waves or a boss.", views: ["side"] },
  top_dungeon: { desc: "A graph of rooms joined by doors, some locked. Keys, puzzles, a boss room.", views: ["top"] },
  top_overworld: { desc: "An open outdoor region with landmarks, paths and obstacles. NPCs and exits to other regions.", views: ["top"] },
  top_arena: { desc: "A large open arena for wave survival.", views: ["top"] },
  top_chambers: { desc: "A chain of combat chambers with a reward or choice between each. Roguelite run structure.", views: ["top"] },
  top_town: { desc: "A safe settlement: buildings, NPCs, shops. No enemies by default.", views: ["top"] },
});
export type LayoutId = keyof typeof LAYOUTS;

export const BEATS = v({
  intro: { desc: "A safe opening stretch that lets the player move freely." },
  teach: { desc: "A low-risk spot built to teach one ability or mechanic (named in the beat's ref)." },
  platforming: { desc: "Jumps over gaps and between ledges, sized to the player's abilities.", views: ["side"] },
  vertical: { desc: "A climb or drop section.", views: ["side"] },
  moving_platforms: { desc: "Crossing on moving or falling platforms.", views: ["side"] },
  hazards: { desc: "Spikes, saws, flame jets or crushers to time and avoid." },
  gauntlet: { desc: "A run of enemies placed to pressure movement.", views: ["side"] },
  combat_room: { desc: "A room that locks until its enemies are defeated.", views: ["top"] },
  ambush: { desc: "Enemies appear when the player reaches the middle." },
  puzzle: { desc: "Switches, pressure plates and pushable blocks open the way." },
  maze: { desc: "A twisting section with dead ends and a hidden reward.", views: ["top"] },
  key_door: { desc: "A locked door. The key is placed elsewhere in the region behind a challenge." },
  treasure: { desc: "A chest with a guaranteed reward (the beat's ref names the item if it matters)." },
  secret: { desc: "An optional hidden nook with a bonus pickup." },
  rest: { desc: "A quiet spot with a checkpoint that heals." },
  npc: { desc: "A spot for an NPC (the beat's ref names which)." },
  shop: { desc: "A shopkeeper NPC selling items." },
  landmark: { desc: "A set piece (the beat's ref names which landmark)." },
  waves: { desc: "Timed enemy waves in an open space." },
  miniboss: { desc: "A single tough enemy in a closed space." },
  boss: { desc: "The region's boss arena." },
  choice: { desc: "A fork: two exits or rewards, pick one.", views: ["top"] },
  exit: { desc: "The way onward to a connected region." },
});
export type BeatId = keyof typeof BEATS;

export const LIGHTING = v({
  day: { desc: "Bright, soft shadows." },
  dusk: { desc: "Warm low light, long shadows." },
  night: { desc: "Dark blue ambience; lanterns and glowing things stand out." },
  dark: { desc: "Near black. The player and light sources reveal the surroundings." },
  interior: { desc: "Indoor light from torches, lamps and windows." },
  eerie: { desc: "Dim and tinted, with fog." },
});
export type LightingId = keyof typeof LIGHTING;

export const WEATHER = v({
  none: { desc: "Clear." },
  rain: { desc: "Rain streaks and splashes." },
  snow: { desc: "Falling snow." },
  embers: { desc: "Rising sparks and ash." },
  fireflies: { desc: "Drifting points of light." },
  leaves: { desc: "Falling leaves." },
  dust: { desc: "Floating dust motes." },
  fog: { desc: "Rolling ground fog." },
  spores: { desc: "Slow glowing spores." },
  bubbles: { desc: "Rising bubbles." },
  petals: { desc: "Drifting blossom petals." },
  storm: { desc: "Heavy rain with lightning flashes." },
});
export type WeatherId = keyof typeof WEATHER;

export const OBJECT_TYPES = v({
  chest: { desc: "Opens on interact and gives its item." },
  door: { desc: "Blocks the way until its gate condition is met." },
  switch: { desc: "A lever or button. Interacting toggles its flag." },
  pressure_plate: { desc: "Sets its flag while something stands on it." },
  push_block: { desc: "A block the player can push onto plates or to climb." },
  breakable: { desc: "A crate, pot or weak wall that breaks when hit and may drop items." },
  checkpoint: { desc: "Saves the respawn point and heals." },
  sign: { desc: "Shows its text on interact." },
  portal: { desc: "Moves the player to another region." },
  pickup: { desc: "An item lying in the world." },
  altar: { desc: "A place to deliver or use an item." },
  torch: { desc: "A light source. Can start unlit and be lit by interact or fire." },
  spikes: { desc: "Static hazard that damages on touch." },
  saw: { desc: "Moving blade hazard on a track." },
  flame_jet: { desc: "Hazard that fires on a rhythm." },
  crusher: { desc: "Hazard that slams on a rhythm.", views: ["side"] },
  laser_gate: { desc: "Beam hazard that switches on and off, or is disabled by a flag." },
  moving_platform: { desc: "Platform moving along a path.", views: ["side"] },
  falling_platform: { desc: "Platform that drops shortly after being stood on.", views: ["side"] },
  bounce_pad: { desc: "Launches the player upward (or away, in top view)." },
  ladder: { desc: "Climbable.", views: ["side"] },
  pylon: { desc: "A destructible object tied to a boss shield phase or a defend objective." },
  campfire: { desc: "A rest point: heals and may open a level-up or shop menu." },
});
export type ObjectType = keyof typeof OBJECT_TYPES;

/* ------------------------------------------------------------------- logic */

export const OBJECTIVES = v({
  reach: { desc: "Arrive at a region or landmark. ref = region or landmark id." },
  defeat: { desc: "Defeat n of an enemy (ref = enemy id) or a boss (ref = boss id)." },
  collect: { desc: "Hold n of an item. ref = item id." },
  talk: { desc: "Speak with an NPC. ref = npc id." },
  deliver: { desc: "Bring n of an item to an NPC or altar. ref = item id, to = npc or object id." },
  activate: { desc: "Use n switches, torches or altars. ref = object id (or a tag shared by several objects)." },
  survive: { desc: "Stay alive for n seconds (or n waves when the region has waves)." },
  choice: { desc: "A dialogue choice sets a flag. ref = flag id." },
  defend: { desc: "Keep an object alive for n seconds. ref = object id." },
  clear: { desc: "Defeat every enemy in a region. ref = region id." },
});
export type ObjectiveType = keyof typeof OBJECTIVES;

export const TRIGGERS = v({
  game_start: { desc: "Once when play begins." },
  enter_region: { desc: "The player enters a region. ref = region id." },
  enter_landmark: { desc: "The player reaches a landmark. ref = landmark id." },
  enemy_defeated: { desc: "An enemy of a kind dies. ref = enemy id (empty = any)." },
  boss_phase: { desc: "A boss enters a phase. ref = boss id, n = phase number (1-based)." },
  boss_defeated: { desc: "A boss dies. ref = boss id." },
  item_collected: { desc: "The player picks up an item. ref = item id." },
  flag_set: { desc: "A flag becomes true. ref = flag id." },
  quest_started: { desc: "A quest starts. ref = quest id." },
  quest_stage: { desc: "A quest stage completes. ref = quest id, n = stage number (1-based)." },
  quest_done: { desc: "A quest completes. ref = quest id." },
  interact: { desc: "The player uses an object. ref = object id." },
  timer: { desc: "Every n seconds of play." },
  at_time: { desc: "Once, n seconds into play." },
  player_hp_below: { desc: "Player health drops under n percent." },
  player_died: { desc: "The player dies." },
  wave_cleared: { desc: "A wave ends. n = wave number (0 = any)." },
  var_reached: { desc: "A variable reaches a value. ref = variable name, n = value." },
  dialogue_ended: { desc: "A conversation closes. ref = dialogue id." },
});
export type TriggerType = keyof typeof TRIGGERS;

export const CONDITIONS = v({
  flag: { desc: "Flag ref is set (op 'is') or not set (op 'not')." },
  var: { desc: "Variable ref compared to n with op." },
  has_item: { desc: "Count of item ref compared to n with op." },
  quest: { desc: "Quest ref is in state op: 'inactive', 'active' or 'done'." },
  in_region: { desc: "The player is in region ref." },
  hp_pct: { desc: "Player health percent compared to n with op." },
  has_ability: { desc: "The player has ability ref." },
  chance: { desc: "True n percent of the time." },
});
export type ConditionType = keyof typeof CONDITIONS;

export const ACTIONS = v({
  set_flag: { desc: "Set flag ref." },
  clear_flag: { desc: "Clear flag ref." },
  set_var: { desc: "Set variable ref to n." },
  add_var: { desc: "Add n to variable ref." },
  give_item: { desc: "Give n of item ref." },
  take_item: { desc: "Remove n of item ref." },
  heal: { desc: "Restore n percent of max health." },
  hurt: { desc: "Damage the player by n percent of max health." },
  spawn_enemy: { desc: "Spawn n of enemy ref near at (landmark or object id; empty = near the player, off screen)." },
  spawn_item: { desc: "Drop item ref at at (landmark or object id; empty = near the player)." },
  open: { desc: "Open door or object ref regardless of its gate." },
  close: { desc: "Close door ref." },
  reveal: { desc: "Make hidden object ref appear." },
  start_quest: { desc: "Start quest ref." },
  advance_quest: { desc: "Complete the current stage of quest ref." },
  start_dialogue: { desc: "Open dialogue ref." },
  toast: { desc: "Small message: text." },
  banner: { desc: "Large centred title: text." },
  hint: { desc: "Tutorial hint: text, shown until dismissed or acted on." },
  shake: { desc: "Camera shake of strength n (1-5)." },
  set_music: { desc: "Switch music to mood ref." },
  set_weather: { desc: "Switch weather to ref." },
  set_lighting: { desc: "Switch lighting to ref." },
  teleport: { desc: "Move the player to region ref (at = landmark id, optional)." },
  grant_ability: { desc: "Give the player ability ref." },
  grant_upgrade: { desc: "Apply upgrade ref." },
  set_checkpoint: { desc: "Save the respawn point here." },
  slow_time: { desc: "Slow motion for n seconds." },
  buff_enemies: { desc: "Enemies in the current region get n percent more speed until the region is left." },
  win: { desc: "End the game in victory. text = closing line." },
  lose: { desc: "End the game in defeat. text = closing line." },
});
export type ActionType = keyof typeof ACTIONS;

export const GATE_KINDS = v({
  key: { desc: "Needs item ref (consumed unless the item is marked reusable)." },
  ability: { desc: "Needs ability ref to physically pass (a gap, a high ledge, a breakable wall)." },
  flag: { desc: "Opens when flag ref is set." },
  quest: { desc: "Opens when quest ref is done." },
  boss: { desc: "Opens when boss ref is defeated." },
  items: { desc: "Needs n of item ref (not consumed)." },
  clear: { desc: "Opens when all enemies nearby are defeated." },
});
export type GateKind = keyof typeof GATE_KINDS;

export const ITEM_KINDS = v({
  key: { desc: "Opens gates that name it." },
  consumable: { desc: "Used from the quick slot. Effect applies once." },
  quest: { desc: "Exists for objectives and dialogue. No direct effect." },
  currency: { desc: "Coins, gems, souls. Spent in shops." },
  ability: { desc: "Grants an ability when picked up." },
  upgrade: { desc: "Applies a permanent stat upgrade when picked up." },
  weapon: { desc: "Equips a weapon when picked up." },
  collectible: { desc: "Counted toward a total shown in the HUD." },
  heal: { desc: "Restores health immediately on pickup." },
});
export type ItemKind = keyof typeof ITEM_KINDS;

export const UPGRADE_STATS = v({
  max_hp: { desc: "Maximum health." },
  damage: { desc: "All damage dealt." },
  move_speed: { desc: "Movement speed." },
  attack_speed: { desc: "Shorter attack cooldowns." },
  crit: { desc: "Chance for double damage." },
  dash_cooldown: { desc: "Shorter dash cooldown." },
  projectile_count: { desc: "Extra projectiles per shot." },
  pierce: { desc: "Projectiles pass through more enemies." },
  area: { desc: "Larger explosions, auras and swings." },
  pickup_range: { desc: "Pickups are drawn in from farther away." },
  regen: { desc: "Slow health regeneration." },
  armor: { desc: "Reduces damage taken." },
  lifesteal: { desc: "Heals a little for each enemy defeated." },
  xp_gain: { desc: "More experience from kills." },
  luck: { desc: "Better drops." },
});
export type UpgradeStat = keyof typeof UPGRADE_STATS;

/* ---------------------------------------------------------- look and sound */

export const TREATMENTS = v({
  painted: { desc: "The library's native hand-painted storybook look." },
  pixel: { desc: "Pixelated with a limited palette, like a 32-bit game." },
  silhouette: { desc: "Dark shapes against glowing backdrops and fog." },
  noir: { desc: "Near monochrome with one accent colour." },
  dream: { desc: "Soft bloom and pastel haze." },
  // Disabled: edge glow on painted art stays noisy and the player gets lost. Revisit with art made for it.
  neon: { desc: "Dark world with bright glowing edges.", enabled: false },
});
export type TreatmentId = keyof typeof TREATMENTS;

export const UI_THEMES = v({
  parchment: { desc: "Warm paper panels and ink text. Fantasy." },
  minimal: { desc: "Clean translucent panels and thin type." },
  neon: { desc: "Dark glass with bright edge glow. Sci-fi." },
  pixel: { desc: "Chunky bordered panels and bitmap-style type." },
  spooky: { desc: "Dark slate, bone-white type, purple accents." },
  cozy: { desc: "Rounded soft panels and friendly type." },
});
export type UiThemeId = keyof typeof UI_THEMES;

export const MUSIC_MOODS = v({
  adventurous: { desc: "Bright, forward, heroic." },
  mysterious: { desc: "Sparse, curious, minor key." },
  cozy: { desc: "Warm, slow, gentle." },
  tense: { desc: "Driving pulse, unresolved." },
  eerie: { desc: "Unsettling drones and bells." },
  playful: { desc: "Bouncy and light." },
  melancholy: { desc: "Slow, wistful." },
  epic: { desc: "Big, urgent, for bosses." },
  frantic: { desc: "Fast and relentless, for survival." },
  serene: { desc: "Open, calm, ambient." },
  triumphant: { desc: "Victory fanfare feel." },
  mechanical: { desc: "Rhythmic, industrial." },
});
export type MusicMood = keyof typeof MUSIC_MOODS;

export const SFX_KITS = v({
  soft: { desc: "Rounded, organic sounds." },
  crunchy: { desc: "Punchy, noisy impacts." },
  chiptune: { desc: "Retro square and noise waves." },
  eerie: { desc: "Hollow, reverberant sounds." },
});
export type SfxKit = keyof typeof SFX_KITS;

export const EMOTES = ["neutral", "happy", "sad", "angry", "surprised", "worried", "smug", "thinking"] as const;
export type Emote = (typeof EMOTES)[number];

/* ----------------------------------------------------------------- helpers */

export const ids = <T extends Record<string, unknown>>(t: T) => Object.keys(t) as (keyof T & string)[];

/** Entries usable in a view and not disabled. */
export function available<T extends Record<string, VocabEntry>>(table: T, view?: View): (keyof T & string)[] {
  return ids(table).filter((k) => {
    const e = table[k]!;
    return e.enabled !== false && (!view || !e.views || e.views.includes(view));
  });
}

/** Markdown-ish table of a vocabulary for prompts: "- id: description". */
export function describe<T extends Record<string, VocabEntry>>(table: T, view?: View): string {
  return available(table, view)
    .map((k) => `- ${k}: ${table[k]!.desc}`)
    .join("\n");
}
