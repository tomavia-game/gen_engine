/**
 * Run-based structures: roguelite chambers, survivor arenas, twin-stick
 * shooting and run-and-gun.
 */
import { card, type PatternCard } from "./card";

export const RUN_CARDS: readonly PatternCard[] = [
  /* ------------------------------------------------------------ roguelite */
  card({
    id: "chamber_run_rhythm",
    title: "Fight, choose, fight, rest, boss",
    learnedFrom: ["Hades", "The Binding of Isaac", "Dead Cells"],
    genres: ["roguelite_chambers"],
    tags: ["roguelite", "structure", "pacing", "core"],
    view: "top",
    principle:
      "A run is a string of short, intense rooms punctuated by a reward and a decision. The rhythm of 'clear the room, pick something, open the next door' is compulsive because every few minutes the player gets stronger and makes a choice.",
    apply:
      "Use `top_chambers` regions, one per biome, each of size M with beats like: `intro`, `combat_room`, `treasure`, `combat_room`, `choice`, `combat_room`, `shop`, `miniboss`, `rest`, `boss` (only in the last region; earlier regions end with `miniboss` then `exit`). Set progression xp true with a draft of six to ten upgrades, lose.death 'permadeath', meta minutes 10 to 20. Three regions with difficulties 2, 5, 8. Give `dash` at the start and one primary plus one special weapon.",
    avoid:
      "Long regions with many fights between rewards, or permadeath on a run longer than about fifteen minutes; losing everything should never cost more than a few minutes. For longer games keep 'respawn' and get tension from difficulty instead.",
  }),
  card({
    id: "draft_for_synergy",
    title: "Upgrade drafts that build toward a style",
    learnedFrom: ["Hades", "Slay the Spire", "Vampire Survivors", "Risk of Rain"],
    genres: ["roguelite_chambers", "survivor_arena", "twin_stick_shooter", "boss_rush"],
    tags: ["roguelite", "progression", "upgrades", "draft", "core"],
    view: "any",
    principle:
      "Choosing one of three upgrades is fun when choices combine: more projectiles makes pierce better, area makes auras better, attack speed makes lifesteal better. Players feel clever when a build comes together and the run gains an identity.",
    apply:
      "Write the upgrade list as two or three families that reward commitment. Projectile family: `projectile_count`, `pierce`, `attack_speed`. Brawler family: `damage`, `area`, `lifesteal`, `armor`. Mobility family: `move_speed`, `dash_cooldown`, `crit`. Add one or two generalists (`max_hp`, `regen`) and a greed option (`xp_gain`, `luck` or `pickup_range`). Give each upgrade a name and a one-line description that sounds like the world ('Ember Kindling: burns spread further'). Keep the amount per stack modest and maxStacks 3 to 5 so drafts stay interesting.",
    avoid:
      "Upgrades that are all flat stat bumps from one family, or a single upgrade so strong it is always the right pick.",
  }),
  card({
    id: "run_variety_from_mix",
    title: "Each biome of a run changes the enemy question",
    learnedFrom: ["Hades", "Enter the Gungeon", "Dead Cells"],
    genres: ["roguelite_chambers", "twin_stick_shooter", "survivor_arena"],
    tags: ["roguelite", "enemies", "variety"],
    view: "any",
    principle:
      "Runs stay fresh when each floor changes what the player must handle: first chasers, then zoners, then disruptors. The same build meets new problems, which tests and reveals its strengths and weaknesses.",
    apply:
      "Region one: two simple types such as `chaser` and `hopper`. Region two: keep one, add a zoner (`lobber` or `shooter`) and a priority target (`spawner` or `healer`). Region three: add a disruptor (`teleporter`, `orbiter` or `exploder`) and an elite (`brute` or `shielded`). Change biome, palette and element each region. Each region's `miniboss` should be a tough version of its new archetype.",
    avoid:
      "The same three enemies scaled up across every region.",
  }),
  card({
    id: "heal_economy_in_runs",
    title: "Health is the run's real currency",
    learnedFrom: ["Hades", "Slay the Spire", "The Binding of Isaac"],
    genres: ["roguelite_chambers", "twin_stick_shooter", "boss_rush", "dungeon_crawler"],
    tags: ["roguelite", "economy", "difficulty", "rewards"],
    view: "any",
    principle:
      "In a run, health carries over between rooms, so every hit has a long shadow and every heal is a decision. Making healing scarce but predictable creates the run's tension curve.",
    apply:
      "Put a `rest` beat (or a `campfire` object) once per region, right before its `miniboss` or `boss`. Offer a `heal` item as one side of a `choice` fork. Sell a `heal` consumable in the `shop` at a meaningful price. Include `lifesteal` or `regen` in the upgrade draft as the build-based answer. Avoid frequent heal drops from fodder enemies (chance 0.1 at most).",
    avoid:
      "Full heals after every room; damage stops mattering and the run loses tension.",
  }),

  /* ------------------------------------------------------- survivor arena */
  card({
    id: "survivor_power_curve",
    title: "From fragile to unstoppable in fifteen minutes",
    learnedFrom: ["Vampire Survivors", "Brotato", "20 Minutes Till Dawn"],
    genres: ["survivor_arena"],
    tags: ["survivor", "progression", "draft", "core"],
    view: "any",
    principle:
      "The survivor loop is a power fantasy on a timer: you start weak, enemies multiply, and every level-up makes you stronger in a visible way until the screen fills with your attacks. The joy is watching your build turn chaos into fireworks.",
    apply:
      "Player: weapon `auto_shot` or `orbit` primary with aim `auto`, a second automatic weapon (`aura` or `orbit`) unlocked via an upgrade or `weapon` item mid-run, `magnet` ability optional (only with heal drops: experience is not a pickup), hp tier 3. Progression xp true (experience from each defeated enemy) with a draft of eight to twelve upgrades (`projectile_count`, `area`, `attack_speed`, `damage`, `move_speed`, `max_hp`, `regen`, `lifesteal`, `xp_gain`, and `pickup_range` only with heal drops). Use a `top_arena` (or `side_arena`) region with beats `intro` then `waves`, waves count 10 to 20 at 30 to 60 seconds. Win kind 'survive'.",
    avoid:
      "Manual-aim weapons in a survivor game, or too few upgrades so the late game feels like the early game.",
  }),
  card({
    id: "wave_escalation_script",
    title: "Waves introduce new enemies on a script",
    learnedFrom: ["Vampire Survivors", "Brotato", "Risk of Rain"],
    genres: ["survivor_arena", "twin_stick_shooter", "boss_rush"],
    tags: ["survivor", "waves", "pacing", "enemies"],
    view: "any",
    principle:
      "Escalation in an arena should feel authored: every minute or so something new arrives, a different kind of threat, and roughly every third of the run there is a spike. The player senses a rhythm and anticipates the next surprise.",
    apply:
      "Give the region a base mix of `swarm` (weight 4) and `chaser` (weight 2). Use rules on `wave_cleared` with n set to specific wave numbers to `spawn_enemy` new types: wave 3 adds `exploder`, wave 6 adds `shooter` or `lobber`, wave 9 a `brute` elite, the last waves a `spawner`. Mark each with a `toast` or `banner` and use `buff_enemies` sparingly for the final stretch. Use music `frantic` for combat.",
    avoid:
      "A mix that never changes; after three minutes nothing new happens.",
  }),
  card({
    id: "greed_and_pickup_pull",
    title: "Pickups that pull you into danger",
    learnedFrom: ["Vampire Survivors", "Geometry Wars", "Nuclear Throne"],
    genres: ["survivor_arena", "twin_stick_shooter"],
    tags: ["survivor", "economy", "risk_reward", "game_feel"],
    view: "any",
    principle:
      "Drops that you must physically collect create a constant trade-off: stay safe, or dive into the crowd for the reward. Experience is not a pickup here: it is granted the moment an enemy is defeated. The pickups are heals, and currency only when the game has a shop to spend it in. Upgrades that widen pickup range turn that tension into relief, which feels great.",
    apply:
      "Give enemies `heal` drops at chance 0.2 to 0.4, and `currency` drops only when the game has a shop that sells something for it. Set progression xp true: experience comes from defeating enemies, never from an item. With heal drops, include `pickup_range` and `magnet` in the upgrade draft or as a mid-run `ability` item reward. Spawn tougher `brute` or `spawner` enemies with generous drops so the riskiest targets pay most. Keep player speed tier 3 to 4 so diving in and out feels possible.",
    avoid:
      "Granting `magnet` at the start; the greed decision disappears.",
  }),
  card({
    id: "survivor_elite_interrupts",
    title: "Elites and a final boss break the flow",
    learnedFrom: ["Vampire Survivors", "Brotato", "Risk of Rain"],
    genres: ["survivor_arena", "twin_stick_shooter", "roguelite_chambers"],
    tags: ["survivor", "boss", "pacing"],
    view: "any",
    principle:
      "Hordes test the build; elites test the player. A tough enemy or a boss at set points demands focus and gives a moment where positioning matters more than numbers.",
    apply:
      "At the midpoint wave, `spawn_enemy` a single `brute` or `charger` elite with toughness 4 via a `wave_cleared` rule, with a `banner` announcing it. End the run with a `boss` beat after `waves`, or a final `wave_cleared` rule that spawns the boss. Use boss patterns readable in crowds: `charge`, `ring`, `summon` of `swarm`, `slam`, `enrage` in the last phase.",
    avoid:
      "Elites with precise ranged patterns amid a crowd; the player cannot read them.",
  }),

  /* ----------------------------------------------------------- twin-stick */
  card({
    id: "twin_stick_spacing",
    title: "Shoot one way, move another",
    learnedFrom: ["Enter the Gungeon", "Nuclear Throne", "Geometry Wars", "The Binding of Isaac"],
    genres: ["twin_stick_shooter", "roguelite_chambers"],
    tags: ["twin_stick", "combat", "game_feel", "core"],
    view: "top",
    principle:
      "Separating aim from movement turns every fight into spacing: circle, kite, cut across. The best twin-stick encounters give enemies with different preferred ranges so the player constantly adjusts distance while firing.",
    apply:
      "Player aim `twin_stick`, primary `ranged_shot` (damage 2 to 3, speed 4), `dash` at the start. Use `top_arena` and `top_chambers` regions with `combat_room` and `waves` beats. Mix ranges: close (`chaser`, `exploder`, `charger`), mid (`hopper`, `orbiter`), far (`shooter`, `sniper`, `turret`). Give the player a secondary for crowds (`thrown_bomb` or `ranged_shot` with count 3 and spread 30).",
    avoid:
      "All-melee enemies (the game becomes backpedalling) or all-ranged ones (the game becomes cover-hugging).",
  }),
  card({
    id: "guns_with_personality",
    title: "Each gun changes how you move",
    learnedFrom: ["Enter the Gungeon", "Nuclear Throne", "Doom (2016)"],
    genres: ["twin_stick_shooter", "run_and_gun", "roguelite_chambers", "survivor_arena"],
    tags: ["weapons", "game_feel", "variety"],
    view: "any",
    principle:
      "A shotgun asks you to get close, a sniper rifle to keep away, a bouncing gun to use walls. When weapons differ in the behaviour they encourage, picking one up changes the whole game for a while.",
    apply:
      "Define weapons by behaviour. Spread: `ranged_shot` count 5, spread 50, range 2, damage 2. Piercer: `ranged_shot` pierce 3, speed 2, damage 4. Bouncer: `ranged_shot` bounce 2, count 2. Seeker: `ranged_shot` homing true, damage 2. Charge: `ranged_charge` damage 5. Lobber: `thrown_bomb` with element `fire`. Give the player one at the start and offer others in `treasure` and `shop` beats as `weapon` items.",
    avoid:
      "Weapons that differ only in damage or colour.",
  }),

  /* ---------------------------------------------------------- run and gun */
  card({
    id: "run_and_gun_forward_pressure",
    title: "Always moving forward, always shooting",
    learnedFrom: ["Contra", "Metal Slug", "Cuphead"],
    genres: ["run_and_gun"],
    tags: ["run_and_gun", "pacing", "combat", "core"],
    view: "side",
    principle:
      "Run-and-gun games are rhythm games disguised as shooters: enemies enter on a beat, you clear them while advancing, and the stage scrolls toward a spectacular boss. The pleasure is momentum; the player should rarely stop.",
    apply:
      "Use `side_linear` regions of size M, each ending in a `boss` or `miniboss`. Beats: `intro`, `gauntlet`, `hazards`, `gauntlet`, `ambush`, `rest`, `gauntlet`, `miniboss`, `exit`. Player primary `ranged_shot` with speed 4 and aim `facing`, secondary `thrown_bomb` or `ranged_charge`, abilities `dash` and `double_jump`. Enemies: `walker` and `chaser` fodder (weight 3), `flyer` (weight 2), `turret` and `lobber` emplacements (weight 1). Bosses: big `stationary` or `patrol` machines with `fan`, `rain`, `spikes`, `laser_sweep`.",
    avoid:
      "Puzzle beats, mazes or long NPC conversations; they stall the momentum.",
  }),
];
