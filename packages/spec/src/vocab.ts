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
  // Open world (docs/OPENWORLD.md). Disabled until the work package named in the comment enables it.
  /** S2 vehicles. */
  hotwire: { desc: "Can take parked or moving vehicles that belong to others; without it only vehicles the player owns can be driven.", views: ["top"] },
  // Fleshing out open worlds (docs/FLESHOUT.md). Disabled until the work package named in the comment enables it.
  /** X1 exploration. */
  vault: { desc: "Jump with the jump button: hop low walls, fences and one-tile gaps, and leap between rooftops that are close together.", views: ["top"], enabled: false },
  /** X1 exploration. */
  climb: { desc: "Climb ladders, drainpipes and vines to rooftops and ledges, ride zip lines, and drop back down.", views: ["top"], enabled: false },
  /** M1 missions: stealth. */
  sneak: { desc: "Hold the sneak button to move quietly: guards, the law and animals notice the player only from close by.", views: ["top"], enabled: false },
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
  /** S3 arsenal. */
  ranged_auto: { desc: "Fires continuously while the attack button is held: machine pistols, rifles, hoses. Uses ammo from its magazine and reloads when empty.", views: ["top"] },
  /** S3 arsenal. */
  ranged_spray: { desc: "Short cone of fire, water or gas that hits everything in it while held. Uses ammo.", views: ["top"] },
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
  // Open world art (docs/OPENWORLD-ASSETS.md). Enabled by A1 when the library has their sets.
  downtown: { desc: "Modern city centre: towers, glass shopfronts, traffic lights, billboards." },
  suburbs: { desc: "Modern residential streets: houses with yards, fences, mailboxes, parked cars." },
  harbor: { desc: "Docks and industrial waterfront: cranes, containers, warehouses, piers." },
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
  /** W1 world generation. Every top_open region of a game is one district of a single seamless world. */
  top_open: { desc: "A district of the open world. All top_open regions join into one seamless map with roads or paths; landmarks become points of interest; gated connections seal the district behind water, walls or cliffs with one crossing.", views: ["top"] },
  /** W1 world generation. */
  top_interior: { desc: "A small indoor space (house, shop, warehouse, bunker) entered through a door from a district of the open world.", views: ["top"] },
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
  /** S1 open core. */
  safehouse: { desc: "Saves the game, heals, and becomes the respawn point. Open worlds place one at every safehouse or home point of interest.", views: ["top"] },
  /** S4 survival. */
  bed: { desc: "Sleep through the night when no enemy is near; sets the respawn point and saves.", views: ["top"] },
  /** S4 survival. */
  storage: { desc: "A box that keeps items the player puts in and takes out on interact.", views: ["top"] },
  /** S3 economy and crime. */
  garage: { desc: "Repairs the vehicle driven into it and clears the wanted level, for a price in the game's currency.", views: ["top"] },
  /** S5 missions: generated by race objectives, rarely authored. */
  race_gate: { desc: "A race checkpoint ring; passing through it in order advances a race objective.", views: ["top"] },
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
  // Open world objectives (S5 missions unless noted). Every one has an engine-written instruction and a target.
  escape: { desc: "Lose the pursuit: get the wanted level below n stars (n = 1 means cleared); with ref a faction id, get out of sight of every hostile member of it instead. Breaking line of sight and leaving the search circle does it.", views: ["top"] },
  chase: { desc: "Catch the fleeing target before it gets away: defeat enemy ref or wreck vehicle ref, which this stage's begin actions spawn and which flees toward landmark to.", views: ["top"] },
  race: { desc: "Drive through n checkpoints along the roads from landmark ref to landmark to, in order. Pair with a stage timer or rival racers.", views: ["top"] },
  escort: { desc: "Bring NPC ref safely to landmark to; they follow on foot or ride along. Fails if they die.", views: ["top"] },
  steal: { desc: "Take vehicle ref (spawned by begin actions, or the nearest of that kind) and drive it to landmark to.", views: ["top"] },
  destroy: { desc: "Destroy n objects or vehicles: ref = an object id, a vehicle id, or a prefix shared by several object ids (relay_box matches relay_box_a and relay_box_b).", views: ["top"] },
  /** S4 survival counts these. */
  gather: { desc: "Mine or harvest n of item ref from the world during this stage (counts what is gathered, not what is held).", views: ["top"] },
  /** S4 survival. */
  craft: { desc: "Craft n of item ref at the right station.", views: ["top"] },
  /** S4 survival. */
  build: { desc: "Place n blocks of block ref (or any built block when ref is empty) within the home area, or at landmark to.", views: ["top"] },
  drive: { desc: "Arrive at landmark to while driving or riding a vehicle of kind ref (empty = any vehicle).", views: ["top"] },
  // Fleshing out open worlds (docs/FLESHOUT.md). Disabled until the named work package enables it.
  /** M1 missions. */
  tail: { desc: "Follow NPC ref (on foot, or in the vehicle this stage's begin actions give them) to landmark to without being noticed and without losing them: stay behind, not too close and not too far.", views: ["top"], enabled: false },
  /** X1 exploration. */
  discover: { desc: "Find n places: ref = a point of interest kind (tower, ruin, cave), 'secret' for hidden stashes, or empty for any place not yet on the map.", views: ["top"], enabled: false },
  /** V1 survival depth. */
  tame: { desc: "Tame n of creature ref by feeding it the food it likes.", views: ["top"], enabled: false },
  /** C1 city depth. */
  job: { desc: "Finish n fares, deliveries or targets of side job ref.", views: ["top"], enabled: false },
  /** C1 city depth. */
  buy: { desc: "Buy property ref.", views: ["top"], enabled: false },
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
  // Open world triggers; the comment names the work package that fires each.
  /** S2 */ vehicle_entered: { desc: "The player gets into a vehicle. ref = vehicle id (empty = any).", views: ["top"] },
  /** S2 */ vehicle_wrecked: { desc: "A vehicle is destroyed. ref = vehicle id (empty = any).", views: ["top"] },
  /** S3 */ wanted_changed: { desc: "The wanted level reaches n stars (0 = cleared).", views: ["top"] },
  /** S3 */ crime: { desc: "The player commits a crime the law sees. ref = crime kind: assault, theft, vandalism, murder, vehicle (empty = any).", views: ["top"] },
  /** S1 */ time_of_day: { desc: "The clock reaches hour n (0-23). Fires every day.", views: ["top"] },
  /** S1 */ night_began: { desc: "Night falls (n = day number, 0 = any).", views: ["top"] },
  /** S1 */ day_began: { desc: "Morning comes (n = day number, 0 = any).", views: ["top"] },
  /** S4 */ crafted: { desc: "The player crafts item ref (empty = anything).", views: ["top"] },
  /** S4 */ block_mined: { desc: "The player mines or harvests block ref (empty = any).", views: ["top"] },
  /** S4 */ block_placed: { desc: "The player places block ref (empty = any).", views: ["top"] },
  /** S5 */ mission_failed: { desc: "A quest's stage fails. ref = quest id (empty = any).", views: ["top"] },
  /** S3 */ rep_reached: { desc: "Reputation with faction ref reaches n (-100..100) from either side.", views: ["top"] },
  // Fleshing out open worlds (docs/FLESHOUT.md). Disabled until the named work package fires it.
  /** X1 */ discovered: { desc: "The player finds a place for the first time. ref = landmark id, a point of interest kind, or 'secret' (empty = any).", views: ["top"], enabled: false },
  /** X1 */ entered_building: { desc: "The player goes inside a building. ref = landmark id (empty = any building).", views: ["top"], enabled: false },
  /** M1 */ act_began: { desc: "Story act n begins (1-based).", views: ["top"], enabled: false },
  /** V1 */ tamed: { desc: "The player tames creature ref (empty = any).", views: ["top"], enabled: false },
  /** C1 */ job_done: { desc: "The player finishes a fare, delivery or target of side job ref (empty = any).", views: ["top"], enabled: false },
  /** C1 */ property_bought: { desc: "The player buys property ref (empty = any).", views: ["top"], enabled: false },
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
  /** S3 */ wanted: { desc: "The wanted level (0-5 stars) compared to n with op.", views: ["top"] },
  /** S2 */ in_vehicle: { desc: "The player is driving or riding: ref = vehicle id or vehicle kind (empty = any vehicle); op 'not' for on foot.", views: ["top"] },
  /** S1 */ hour: { desc: "The clock hour (0-23) compared to n with op.", views: ["top"] },
  /** S1 */ night: { desc: "It is night (op 'is') or day (op 'not').", views: ["top"] },
  /** S3 */ rep: { desc: "Reputation with faction ref (-100..100) compared to n with op.", views: ["top"] },
  /** S4 */ knows_recipe: { desc: "The player knows recipe ref.", views: ["top"] },
  // Fleshing out open worlds (docs/FLESHOUT.md). Disabled until the named work package implements it.
  /** M1 */ act: { desc: "The story act (1-based) compared to n with op.", views: ["top"], enabled: false },
  /** L1 */ has_companion: { desc: "NPC ref is following the player (empty = anyone is).", views: ["top"], enabled: false },
  /** C1 */ owns: { desc: "The player owns property ref.", views: ["top"], enabled: false },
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
  /** S3 */ add_wanted: { desc: "Raise the wanted level by n stars (negative lowers it).", views: ["top"] },
  /** S3 */ clear_wanted: { desc: "Clear the wanted level.", views: ["top"] },
  /** S3 */ add_rep: { desc: "Change reputation with faction ref by n tiers (-3..3; tuning turns tiers into points).", views: ["top"] },
  /** S3 */ give_money: { desc: "Give money of reward tier n (1-5) in the game's currency (negative takes it).", views: ["top"] },
  /** S2 */ give_vehicle: { desc: "Park vehicle ref, owned by the player, at at (landmark id; empty = beside the player). In a stage's begin actions it is the mission's vehicle and is replaced, not duplicated, on retry.", views: ["top"] },
  /** S2 */ spawn_vehicle: { desc: "Spawn n of vehicle ref at at (landmark id), driven by enemy text (an enemy id) when given; the crew is hostile. Spawns from a stage's begin actions are removed on retry and abandon.", views: ["top"] },
  /** S1 */ set_time: { desc: "Set the clock to hour n (0-23).", views: ["top"] },
  /** S4 */ unlock_recipe: { desc: "Teach the player recipe ref.", views: ["top"] },
  /** S5 */ fail_quest: { desc: "Fail the current stage of quest ref (the player may retry it). text = why.", views: ["top"] },
  /** S1 */ mark: { desc: "Put a map marker on at (landmark or object id) labelled text, until unmark.", views: ["top"] },
  /** S1 */ unmark: { desc: "Remove the map marker on at.", views: ["top"] },
  // Fleshing out open worlds (docs/FLESHOUT.md). Disabled until the named work package implements it.
  /** M1 */ call: { desc: "A phone or radio call from NPC ref: their name and text show for a few seconds without stopping play. For mission chatter, warnings, taunts and what to do next.", views: ["top"], enabled: false },
  /** M1 */ set_ending: { desc: "Choose the ending shown when the game is won. ref = ending id.", views: ["top"], enabled: false },
  /** L1 */ recruit: { desc: "NPC ref joins the player as a companion and follows them until dismissed.", views: ["top"], enabled: false },
  /** L1 */ dismiss: { desc: "Companion ref goes back to their post (empty = every companion).", views: ["top"], enabled: false },
  /** L1 */ world_event: { desc: "Start street event ref near the player now.", views: ["top"], enabled: false },
  /** C1 */ give_property: { desc: "The player now owns property ref without paying.", views: ["top"], enabled: false },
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
  /** S4: the survival ladder's gate. W1 builds it as a wall of blocks that only that tier can mine. */
  tool: { desc: "Needs a tool of kind ref (pick, axe, shovel) of at least tier n to mine through.", views: ["top"] },
  /** S3 */
  rep: { desc: "Opens when reputation with faction ref is at least n (-100..100).", views: ["top"] },
  /** S2: a district reached only by boat, mount or hover vehicle. */
  vehicle: { desc: "Needs a vehicle of kind ref (boat, mount, hover) to cross.", views: ["top"] },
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
  /** S4 */ tool: { desc: "A tool. ref = tool kind (axe, pick, shovel), n = tier 1-5. The best tool held is used automatically when mining.", views: ["top"] },
  /** S4 */ block: { desc: "A placeable block. ref = block id. Placing one uses it up; mining the block gives its drops.", views: ["top"] },
  /** S4 */ material: { desc: "A crafting material (wood, ore, cloth). No direct effect.", views: ["top"] },
  /** S3 */ ammo: { desc: "Ammunition. ref = weapon id it loads (empty = every weapon that uses this item), n = rounds per pickup as a tier 1-5.", views: ["top"] },
  /** S2 */ vehicle: { desc: "Ownership of vehicle ref: picking it up parks that vehicle, owned by the player, at the nearest road.", views: ["top"] },
  /** S4 */ blueprint: { desc: "Teaches recipe ref when picked up.", views: ["top"] },
  // Fleshing out open worlds (docs/FLESHOUT.md). Disabled until the named work package implements it.
  /** V1 */ food: { desc: "Eaten from the quick slot or the inventory: fills hunger by tier n (1-5) and heals a little.", views: ["top"], enabled: false },
  /** V1 */ seed: { desc: "Planted on open ground to grow crop block ref, harvested when grown.", views: ["top"], enabled: false },
  /** C1 */ armor: { desc: "Worn as soon as it is picked up or bought: absorbs damage of tier n (1-5) until it is used up.", views: ["top"], enabled: false },
  /** X1 */ note: { desc: "A note, tape or journal page found while exploring: reading it shows its desc; ref = a flag it sets (optional).", views: ["top"], enabled: false },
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

/* -------------------------------------------------------------- open world */
// Tables used only by open-world games (spec.open set). See docs/OPENWORLD.md.
// Each id starts disabled; the work package named on the table enables what it ships,
// and packages/sim/src/open/impls.ts holds the implementation table the coverage test checks.

/** The two sandbox families and the shared core. Not a model-facing table on its own; used by spec.open.family. */
export const OPEN_FAMILIES = v({
  city: { desc: "City sandbox: vehicles and traffic, pedestrians, a wanted level with escalating enforcers, factions, guns and ammo, money and shops, missions from givers on the map." },
  survival: { desc: "Survival sandbox: resource blocks and tool tiers, crafting stations and recipes, placing and mining blocks, dangerous nights, a gather-craft-build ladder that opens the way to a final boss." },
  both: { desc: "Both families in one world: a frontier with roads and law as well as wilds to mine and build in." },
  core: { desc: "The open-world core only: one seamless world, districts, points of interest, missions, day and night, travel by foot or mount. Any theme." },
});
export type OpenFamily = keyof typeof OPEN_FAMILIES;

/** S2 vehicles. How each kind moves and what it collides with is in VEHICLE in tuning.ts. */
export const VEHICLE_KINDS = v({
  car: { desc: "Four wheels on roads and open ground. The everyday ride: steady and quick.", views: ["top"] },
  fast_car: { desc: "A car built for speed: the fastest on roads, slides in turns, fragile.", views: ["top"] },
  heavy: { desc: "Truck, van, bus or armoured carrier: slow to turn, very tough, shoves cars aside.", views: ["top"] },
  bike: { desc: "Motorbike or scooter: nimble, fits through narrow gaps, the rider is thrown off in a hard crash.", views: ["top"] },
  mount: { desc: "A riding animal (horse, lizard, giant bird): goes anywhere on land, hops low fences and hedges, never runs anyone over.", views: ["top"] },
  cart: { desc: "A slow wagon or rickshaw that carries cargo for delivery missions.", views: ["top"] },
  boat: { desc: "Moves only on water: rivers, lakes, harbours and the sea.", views: ["top"] },
  hover: { desc: "Hover-bike or skimmer: crosses land and water alike, fragile.", views: ["top"] },
});
export type VehicleKind = keyof typeof VEHICLE_KINDS;

/** S3 crime and factions. */
export const FACTION_KINDS = v({
  law: { desc: "Police, guards or patrols. Ignore the player until a crime raises the wanted level, then pursue with ranks that escalate per star.", views: ["top"] },
  gang: { desc: "A crew that holds turf districts. Neutral until provoked or until reputation falls; rival gangs fight each other.", views: ["top"] },
  crew: { desc: "The player's allies. Never hostile; their members may join missions.", views: ["top"] },
  raiders: { desc: "Always hostile wanderers: bandits, pirates, marauders. Roam the wilds in groups.", views: ["top"] },
  guild: { desc: "A trade or civic group: shops and mission givers. Hostile only if attacked.", views: ["top"] },
});
export type FactionKind = keyof typeof FACTION_KINDS;

/** W1 world generation and the HUD map. Landmarks with a poi kind become points of interest with a map icon. */
export const POI_KINDS = v({
  safehouse: { desc: "The player's hideout: saves, heals, respawn point. A safehouse object inside.", views: ["top"] },
  home: { desc: "The survival home base: a safe clearing with a bed; building near it counts for build objectives.", views: ["top"] },
  shop: { desc: "A store run by the NPC standing at it.", views: ["top"] },
  armory: { desc: "Weapons and ammunition for sale.", views: ["top"] },
  garage: { desc: "Repair, respray (clears the wanted level) and vehicle sales.", views: ["top"] },
  clinic: { desc: "Where the player wakes up after falling, for a fee.", views: ["top"] },
  station: { desc: "The law's base: enforcers start from here.", views: ["top"] },
  hangout: { desc: "A bar, diner or club where mission givers wait.", views: ["top"] },
  race_start: { desc: "The start line of a race activity.", views: ["top"] },
  camp: { desc: "A camp in the wilds: raiders' or travellers'.", views: ["top"] },
  cave: { desc: "A cave mouth leading to an underground region.", views: ["top"] },
  ruin: { desc: "Ruins with something to find.", views: ["top"] },
  tower: { desc: "A tall structure: lookout, spire, office tower. Reveals the map around it when reached.", views: ["top"] },
  dock: { desc: "A pier where boats are moored.", views: ["top"] },
  workshop: { desc: "A public crafting station anyone may use.", views: ["top"] },
  lair: { desc: "Where the final boss waits.", views: ["top"] },
  landmark: { desc: "A named sight with no service: a statue, a fountain, a great tree.", views: ["top"] },
  // Fleshing out open worlds (docs/FLESHOUT.md). Disabled until the named work package places and implements it.
  /** X1 */ rooftop: { desc: "A place on a roof reached by climbing: a lookout, a stash, a pigeon loft.", views: ["top"], enabled: false },
  /** C1 */ property: { desc: "A place the player can buy: it becomes a safehouse and may pay income every day.", views: ["top"], enabled: false },
  /** C1 */ job: { desc: "Where a side job starts: a taxi rank, a courier depot, a bounty board.", views: ["top"], enabled: false },
  /** V1 */ fishing: { desc: "A good fishing spot at the water's edge.", views: ["top"], enabled: false },
});
export type PoiKind = keyof typeof POI_KINDS;

/** W1 world generation: how a top_open district is laid out. */
export const DISTRICT_STYLES = v({
  downtown: { desc: "Dense grid of streets and tall blocks, plazas, heavy traffic.", views: ["top"] },
  residential: { desc: "Curving streets of houses and yards, light traffic.", views: ["top"] },
  industrial: { desc: "Wide roads, warehouses, yards and fences, trucks.", views: ["top"] },
  harbor: { desc: "Piers, containers and open water along one edge.", views: ["top"] },
  oldtown: { desc: "Narrow winding lanes, small squares, markets. Also fits fantasy towns.", views: ["top"] },
  park: { desc: "Lawns, trees, ponds and paths inside the city.", views: ["top"] },
  village: { desc: "A few buildings around a green or crossroads, fields around.", views: ["top"] },
  farmland: { desc: "Fields and fences cut by dirt roads, scattered farms.", views: ["top"] },
  wilds: { desc: "Natural land: forest, grass, rocks, streams, few paths. The usual survival biome district.", views: ["top"] },
  highlands: { desc: "Hills and cliffs with passes between them, ore in the rock.", views: ["top"] },
  wasteland: { desc: "Open barren ground, scattered wrecks or bones, long sight lines.", views: ["top"] },
  shore: { desc: "Beach and shallows along open water, islands offshore.", views: ["top"] },
});
export type DistrictStyle = keyof typeof DISTRICT_STYLES;

/** S4 survival: what a block is and how the renderers draw it. */
export const BLOCK_KINDS = v({
  tree: { desc: "A tree or giant stalk: chopped with an axe, drops wood. Drawn as an upright sprite.", views: ["top"] },
  plant: { desc: "A bush, crop or flower: harvested by hand, drops fibre, food or seeds. Not solid.", views: ["top"] },
  rock: { desc: "Stone and boulders: mined with a pick.", views: ["top"] },
  ore: { desc: "Rock with ore or gems in it: mined with a pick of at least the block's tier.", views: ["top"] },
  soil: { desc: "Dirt, sand, snow or clay: dug with a shovel or by hand. Not solid when natural ground; solid when piled.", views: ["top"] },
  built: { desc: "A building block the player crafts and places: planks, bricks, glass, fences, doors.", views: ["top"] },
  station: { desc: "A crafting station block (workbench, furnace, anvil). Recipes name the station they need.", views: ["top"] },
  light: { desc: "A placeable light: torch, lamp, brazier. Keeps night creatures from spawning nearby.", views: ["top"] },
  seal: { desc: "Ancient or reinforced wall that guards a place; only a tool of the block's tier breaks it.", views: ["top"] },
  /** V1 survival depth (docs/FLESHOUT.md). */
  crop: { desc: "A planted crop: grows in stages once its seed is planted; harvested by hand when grown for food and more seeds. Not solid.", views: ["top"], enabled: false },
});
export type BlockKind = keyof typeof BLOCK_KINDS;

/** S4 survival. */
export const TOOL_KINDS = v({
  hand: { desc: "Bare hands: plants, soil and tier 0 blocks only.", views: ["top"] },
  axe: { desc: "Chops trees and wooden built blocks.", views: ["top"] },
  pick: { desc: "Mines rock, ore, seals, stone and metal built blocks.", views: ["top"] },
  shovel: { desc: "Digs soil quickly.", views: ["top"] },
  /** V1 survival depth (docs/FLESHOUT.md). */
  rod: { desc: "A fishing rod: use it at the water's edge to catch fish.", views: ["top"], enabled: false },
});
export type ToolKind = keyof typeof TOOL_KINDS;

/** S5 missions: what can fail a mission stage. Dying always fails an active timed or escort stage. */
export const MISSION_FAILS = v({
  time_out: { desc: "The stage timer runs out.", views: ["top"] },
  npc_dies: { desc: "NPC ref dies (escorts, allies, witnesses).", views: ["top"] },
  target_escapes: { desc: "The chased target ref gets far enough away or reaches its destination.", views: ["top"] },
  vehicle_wrecked: { desc: "Vehicle ref is destroyed (empty = the mission's vehicle).", views: ["top"] },
  object_destroyed: { desc: "Object ref is destroyed.", views: ["top"] },
  spotted: { desc: "A member of faction ref sees the player (stealth stages).", views: ["top"] },
  wanted: { desc: "The wanted level reaches n stars.", views: ["top"] },
  left_vehicle: { desc: "The player gets out of the mission's vehicle for longer than a short grace.", views: ["top"] },
  left_area: { desc: "The player leaves region ref.", views: ["top"] },
});
export type MissionFail = keyof typeof MISSION_FAILS;

/* ------------------------------------------------ fleshing out open worlds */
// Tables added by docs/FLESHOUT.md. Each id starts disabled; the work package named on the
// table enables what it ships. Sim-implemented tables have an implementation table in
// packages/sim/src/open/impls.ts that coverage.test.ts checks.

/**
 * F1 first person (runtime). How the 3D camera frames play. spec.meta.camera names the
 * one a game starts in; the player can switch in the pause menu. Only 3D open worlds use it.
 */
export const CAMERA_MODES = v({
  overhead: { desc: "A raised camera looking down at the player and the streets around: the widest view, best for driving and building.", views: ["top"] },
  chase: { desc: "A third-person camera behind the player's shoulder that the mouse or right stick turns: the view of a city crime game.", views: ["top"], enabled: false },
  first: { desc: "First person through the player's eyes: the mouse or right stick looks around. Best for exploring, shooting and block worlds.", views: ["top"], enabled: false },
});
export type CameraMode = keyof typeof CAMERA_MODES;

/** L1 life: things that happen in the street without a mission. Never needed for progress. */
export const WORLD_EVENTS = v({
  mugging: { desc: "A bystander is being robbed nearby: stop the thief and the victim pays or thanks the player.", views: ["top"], enabled: false },
  brawl: { desc: "Members of two factions fight in the street; the player can back a side or keep clear.", views: ["top"], enabled: false },
  pursuit: { desc: "The law chases a getaway driver past the player; stopping the driver earns the law's thanks.", views: ["top"], enabled: false },
  stranded: { desc: "Someone asks for a ride or an escort to a place nearby and pays on arrival.", views: ["top"], enabled: false },
  street_race: { desc: "A driver or rider challenges the player to a short race to a marked point for a stake.", views: ["top"], enabled: false },
  ambush: { desc: "Raiders or rivals close in on a quiet road. Announced before they arrive.", views: ["top"], enabled: false },
  trader: { desc: "A wandering trader stops for a while and sells goods not found in shops.", views: ["top"], enabled: false },
  supply_drop: { desc: "A crate lands or washes up nearby and is marked on the map; rivals head for it too.", views: ["top"], enabled: false },
  rare_beast: { desc: "A rare creature shows itself in the wilds for a while; bringing it down gives a rare drop.", views: ["top"], enabled: false },
});
export type WorldEvent = keyof typeof WORLD_EVENTS;

/** L1 life: what a companion does while following the player. */
export const COMPANION_ROLES = v({
  fighter: { desc: "Fights beside the player with their own weapon.", views: ["top"], enabled: false },
  medic: { desc: "Stays back and heals the player when the fighting stops.", views: ["top"], enabled: false },
  gunner: { desc: "Rides along and shoots from the passenger seat; fights on foot too.", views: ["top"], enabled: false },
});
export type CompanionRole = keyof typeof COMPANION_ROLES;

/** C1 city depth: repeatable paid work outside the missions. Never needed for progress. */
export const JOB_KINDS = v({
  taxi: { desc: "Pick up fares in the job's vehicle and drive each to where they ask before their patience runs out.", views: ["top"], enabled: false },
  courier: { desc: "Carry packages from the depot to marked doors against the clock.", views: ["top"], enabled: false },
  vigilante: { desc: "Hunt marked criminals for the law; each one stopped pays more than the last.", views: ["top"], enabled: false },
  bounty: { desc: "Take a named target from the board, find them and bring them down.", views: ["top"], enabled: false },
  rampage: { desc: "Defeat as many members of a hostile faction as possible on their turf before the time runs out.", views: ["top"], enabled: false },
  hunt: { desc: "Bring back what a marked animal drops.", views: ["top"], enabled: false },
  supply: { desc: "Bring a settler the materials they ask for today.", views: ["top"], enabled: false },
});
export type JobKind = keyof typeof JOB_KINDS;

/** V1 survival depth: animals. Hostile monsters stay enemies; these are the living world. */
export const CREATURE_KINDS = v({
  prey: { desc: "Shy game that runs from the player; drops meat and hide.", views: ["top"], enabled: false },
  herd: { desc: "Calm grazing animals; tame ones stay near home and give something every day (milk, wool, eggs).", views: ["top"], enabled: false },
  pet: { desc: "Can be tamed with the food it likes; then follows the player and fights beside them.", views: ["top"], enabled: false },
  steed: { desc: "Can be tamed with the food it likes; then it is the player's mount (a vehicle of kind mount).", views: ["top"], enabled: false },
  fish: { desc: "Lives in water and is caught with a rod at the water's edge.", views: ["top"], enabled: false },
});
export type CreatureKind = keyof typeof CREATURE_KINDS;

/**
 * Optional systems a creator can ask for on the design sheet (onboarding) and that the
 * compiler turns into spec.open settings. Design-level: @gen/design says which family each
 * suits and which are on by default; the pipeline test checks every enabled id maps to spec fields.
 */
export const OPEN_FEATURES = v({
  interiors: { desc: "Ordinary buildings can be entered and searched for loot.", views: ["top"], enabled: false },
  rooftops: { desc: "Climb ladders and pipes to the rooftops, jump between roofs and ride zip lines.", views: ["top"], enabled: false },
  secrets: { desc: "Hidden stashes and collectibles reward exploring off the roads.", views: ["top"], enabled: false },
  bystanders: { desc: "People in the street can be spoken to and react to what the player does.", views: ["top"], enabled: false },
  street_events: { desc: "Things happen without a mission: muggings, brawls, races, ambushes, traders.", views: ["top"], enabled: false },
  companions: { desc: "Allies who follow the player and fight beside them.", views: ["top"], enabled: false },
  stealth: { desc: "Sneak past guards, tail targets and stay out of sight.", views: ["top"], enabled: false },
  side_jobs: { desc: "Repeatable paid work: fares, deliveries, bounties.", views: ["top"], enabled: false },
  property: { desc: "Buy places that become safehouses and pay income.", views: ["top"], enabled: false },
  hunger: { desc: "Hunger and food: hunt, cook and eat to stay strong.", views: ["top"], enabled: false },
  farming: { desc: "Plant seeds and harvest crops.", views: ["top"], enabled: false },
  animals: { desc: "Wild animals to hunt and tame, pets and steeds.", views: ["top"], enabled: false },
  fishing: { desc: "Catch fish with a rod.", views: ["top"], enabled: false },
});
export type OpenFeature = keyof typeof OPEN_FEATURES;

/** Kinds of mission, for the map icon, the mission card and pacing. */
export const MISSION_KINDS = ["story", "side", "activity", "finale"] as const;
export type MissionKind = (typeof MISSION_KINDS)[number];

/** Crimes the law reacts to (S3), the ref of the `crime` trigger. */
export const CRIMES = ["assault", "theft", "vandalism", "murder", "vehicle", "trespass"] as const;
export type Crime = (typeof CRIMES)[number];

/**
 * Themes that make a game mature. Intake detects them; when the creator confirms they
 * are 18 or older, prompts write them straight. See "Mature content" in docs/OPENWORLD.md.
 */
export const MATURE_THEMES = ["violence", "guns", "crime", "police", "drugs", "gore", "language"] as const;
export type MatureTheme = (typeof MATURE_THEMES)[number];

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
