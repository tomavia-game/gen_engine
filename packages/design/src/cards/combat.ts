/**
 * Combat readability and enemy design: how archetypes combine into encounters.
 */
import { card, type PatternCard } from "./card";

export const COMBAT_CARDS: readonly PatternCard[] = [
  card({
    id: "enemy_roles_triangle",
    title: "Mix a presser, a zoner and a disruptor",
    learnedFrom: ["Doom (2016)", "Hades", "Enter the Gungeon"],
    genres: ["top_down_adventure", "roguelite_chambers", "twin_stick_shooter", "dungeon_crawler", "action_platformer", "run_and_gun"],
    tags: ["combat", "enemies", "encounters", "core"],
    view: "any",
    principle:
      "Interesting fights come from enemies that ask different questions at the same time. One pushes you (close it down or dodge it), one holds space (approach it or avoid its lane), one breaks your plan (watch for it). Each alone is simple; together they create decisions about what to deal with first.",
    apply:
      "Build each combat region's mix from three roles. Pressers: `chaser`, `charger`, `hopper`, `brute`. Zoners: `shooter`, `lobber`, `turret`, `sniper`. Disruptors: `flyer`, `swarm`, `teleporter`, `ambusher`, `exploder`. Weight the presser highest (3), the zoner next (2), the disruptor lowest (1). Example top mix: `chaser` 3, `lobber` 2, `flyer` 1. Example side mix: `walker` 3, `shooter` 2, `flyer` 1. Swap one role per region so later regions feel new without throwing away what was learned.",
    avoid:
      "Three pressers (every enemy runs at you) or three zoners (a bullet curtain with nobody to fight). Also avoid more than four archetypes in one region.",
  }),
  card({
    id: "introduce_enemies_alone",
    title: "Meet every enemy alone before meeting it in a crowd",
    learnedFrom: ["Mega Man 2", "Hollow Knight", "The Legend of Zelda: A Link to the Past"],
    genres: ["action_platformer", "metroidvania_lite", "top_down_adventure", "dungeon_crawler", "run_and_gun"],
    tags: ["enemies", "onboarding", "pacing", "teach_test_twist"],
    view: "any",
    principle:
      "Players learn an enemy's tell best in isolation. Once learned, the same enemy in a mixed group becomes a satisfying test of something already known instead of an unfair surprise.",
    apply:
      "Each region should introduce at most one new archetype. Give the new enemy the highest weight in its first region so the generator places it in early beats, then lower its weight in the next region when a new type arrives. When a region introduces a dangerous type (`charger`, `sniper`, `exploder`, `teleporter`), put a `rest` or `npc` beat before the first `gauntlet` (side) or `combat_room` (top) and let an NPC or `sign` hint at its tell.",
    avoid:
      "A first region with five archetypes, or introducing a new enemy for the first time inside an `ambush`.",
  }),
  card({
    id: "shielded_teaches_positioning",
    title: "Shields teach the player to move, not mash",
    learnedFrom: ["The Legend of Zelda: A Link to the Past", "Dark Souls", "Hollow Knight"],
    genres: ["top_down_adventure", "dungeon_crawler", "action_platformer", "metroidvania_lite", "roguelite_chambers"],
    tags: ["enemies", "combat", "positioning"],
    view: "any",
    principle:
      "An enemy that blocks from the front changes the player's question from 'how fast can I hit' to 'where should I stand'. It makes the dodge and the flank meaningful and rewards patience after its own attack.",
    apply:
      "Use one `shielded` archetype per game, introduced after the player has `dash`. Pair it with a ranged support (`shooter` or `lobber`) so standing still behind it is dangerous. Give the player an answer besides flanking: a `boomerang` or `thrown_bomb` secondary, or a weapon with element `arcane`, which ignores shields. In side view, `stomp` or `ground_pound` also lands from above. A `miniboss` beat with a tough `shielded` enemy (toughness 4) makes a clean skill check.",
    avoid:
      "Several shielded enemies at once in a narrow corridor; the player cannot get behind any of them.",
  }),
  card({
    id: "priority_targets",
    title: "A priority target gives every fight a plan",
    learnedFrom: ["Doom (2016)", "Diablo II", "Hades"],
    genres: ["top_down_adventure", "roguelite_chambers", "twin_stick_shooter", "dungeon_crawler", "survivor_arena"],
    tags: ["enemies", "encounters", "combat"],
    view: "any",
    principle:
      "When one enemy in a group makes the others worse (healing them or producing more), the player gets an obvious, satisfying goal: cut through to it. The fight acquires a shape: break in, kill the key piece, mop up.",
    apply:
      "Add a `healer` (toughness 2, speed 3) or a `spawner` (toughness 3, its minion a `swarm` or `chaser`) to the mix of mid-game regions at weight 1, alongside two ordinary types. Place them in `combat_room` (top) or `gauntlet` (side) beats rather than open fields. Make the player's tools able to reach them: a `ranged_shot` with pierce 1, a `boomerang`, or a `dash`. Give the spawner a good drop (a heal item at chance 0.5) so destroying it feels rewarded.",
    avoid:
      "Two healers together, or a spawner whose minion is itself tough. The priority target must be reachable and the reinforcements weak.",
  }),
  card({
    id: "brute_and_swarm",
    title: "One heavy among many light",
    learnedFrom: ["Hades", "Vampire Survivors", "Dead Cells"],
    genres: ["roguelite_chambers", "survivor_arena", "top_down_adventure", "action_platformer", "dungeon_crawler", "twin_stick_shooter"],
    tags: ["enemies", "encounters", "combat"],
    view: "any",
    principle:
      "A slow heavy enemy and a cloud of weak ones pull the player's attention in two directions: the swarm is cleared with area or sweeping attacks, the brute is dodged and punished. Their contrast creates satisfying moments where one swing clears ten while the big one winds up.",
    apply:
      "Combine `brute` (toughness 4, speed 1 to 2, power 4) at weight 1 with `swarm` (toughness 1, power 1) at weight 4. Give the player at least one area tool: `melee_spin`, `aura`, `thrown_bomb`, or a `melee_swing` with range tier 4. In survivor arenas let the `area` upgrade grow it. Use this mix in `waves` and `combat_room` beats; in side view use it in a `side_arena` region or a wide `gauntlet`.",
    avoid:
      "Giving the player only a narrow `melee_thrust` or single `ranged_shot` against swarms; it turns into a slow grind.",
  }),
  card({
    id: "snipers_and_cover",
    title: "Long-range threats need cover and approach routes",
    learnedFrom: ["Enter the Gungeon", "Metal Gear Solid", "Hotline Miami"],
    genres: ["twin_stick_shooter", "top_down_adventure", "stealth_puzzle", "run_and_gun"],
    tags: ["enemies", "encounters", "level_design"],
    view: "any",
    principle:
      "A sniper's laser sight makes the space between you and it into the puzzle. It is exciting only when the level gives ways to break line of sight or close distance; otherwise it is just damage.",
    apply:
      "Use `sniper` only in beats that produce cover or twisting paths: `maze`, `combat_room` or `key_door` in top view, `vertical` or `platforming` in side view. Keep its aggression at 2 and weight at 1. Pair it with a presser such as `chaser` so the player must choose between advancing and handling the near threat. Give the player `dash` and a fast `ranged_shot` (speed 4) to answer it. Never put more than one sniper in a beat.",
    avoid:
      "Snipers in open `waves` arenas or at the top of long climbs, where there is nowhere to hide and a hit undoes progress.",
  }),
  card({
    id: "ambush_with_foreshadowing",
    title: "Ambushes are fun when the world warned you",
    learnedFrom: ["Resident Evil 4", "Hollow Knight", "Dark Souls"],
    genres: ["top_down_adventure", "story_adventure", "dungeon_crawler", "action_platformer", "stealth_puzzle"],
    tags: ["enemies", "tension", "atmosphere", "encounters"],
    view: "any",
    principle:
      "A surprise attack lands as a thrill rather than a cheap shot when the player had a chance to suspect it: a warning sign, rustling reeds, an empty room that is too quiet. Foreshadowing turns ambushes into tension the player owns.",
    apply:
      "Use the `ambusher` archetype in `swamp`, `jungle`, `haunted` or `cave` biomes with `night`, `dark` or `eerie` lighting. Put a `sign` object or an NPC line before the first `ambush` beat that hints at the danger ('Do not answer voices from the reeds'). Follow every `ambush` with a `rest` or `treasure` so the spike of tension resolves. Use at most one `ambush` beat per region.",
    avoid:
      "Ambushes in the first region before any warning, or back-to-back ambushes that make the player crawl.",
  }),
  card({
    id: "elements_with_meaning",
    title: "Elements that say something about the world",
    learnedFrom: ["The Legend of Zelda: Breath of the Wild", "Dead Cells", "Hades"],
    genres: ["top_down_adventure", "action_platformer", "metroidvania_lite", "roguelite_chambers", "dungeon_crawler"],
    tags: ["combat", "theme", "weapons", "atmosphere"],
    view: "any",
    principle:
      "Elemental damage is most satisfying when it ties to place and story: the frost region's foes chill you, your fire tool burns them. A single element choice can carry a region's identity and give the player a tactical answer at once.",
    apply:
      "Give each themed region one enemy element that matches its biome: `ice` in `snow` and `mountain`, `fire` in `volcano`, `poison` in `swamp` and `jungle`, `electric` in `factory`, `lab` and `space_station`, `arcane` in `temple` and `crypt`. Give the player a contrasting weapon element: `fire` against ice regions makes the hero feel like the answer. Use `ice` on player weapons for crowd control, `electric` for groups, `arcane` against `shielded` foes. Bosses can switch element per phase to signal escalation.",
    avoid:
      "Random elements on every enemy. Elements read as noise unless they cluster.",
  }),
  card({
    id: "flyers_own_the_air",
    title: "Side-view flyers make the jump arc dangerous",
    learnedFrom: ["Castlevania: Symphony of the Night", "Mega Man 2", "Hollow Knight"],
    genres: ["action_platformer", "metroidvania_lite", "precision_platformer", "run_and_gun"],
    tags: ["enemies", "platforming", "encounters"],
    view: "side",
    principle:
      "In side view, ground enemies threaten your feet and flying enemies threaten your arc. A wave-moving flyer over a gap turns a simple jump into a timing question that is exciting precisely because the player chose when to go.",
    apply:
      "Place `flyer` enemies (flying true, speed 2 to 3, power 1 to 2) in `platforming` and `vertical` beats at weight 1 to 2, never more than two on screen. Give the player an upward or forward-reaching answer: `ranged_shot`, a `melee_swing` with range tier 3, or `stomp` for bouncing off them. In later regions swap in a `swarm` of flying units for a bigger test, but only after a `rest`.",
    avoid:
      "Flyers combined with `falling_platform` objects and knockback; one hit then drops the player into a pit with no recourse.",
  }),
  card({
    id: "turret_rhythm_lanes",
    title: "Turrets and hazards as a rhythm to read",
    learnedFrom: ["Mega Man 2", "Celeste", "Cuphead"],
    genres: ["precision_platformer", "action_platformer", "run_and_gun", "stealth_puzzle"],
    tags: ["enemies", "hazards", "level_design", "rhythm"],
    view: "any",
    principle:
      "Stationary threats on a fixed rhythm are puzzles of timing rather than fights. They let the player watch, plan, and then execute, a satisfying loop that is different in kind from reacting to chasers.",
    apply:
      "Use `turret` enemies (aggression 2) with `hazards` beats that contain `flame_jet`, `laser_gate`, `saw` or `crusher` objects (`crusher` is side only). Build sequences of watch then go: `hazards` beat, `rest`, then a `hazards` beat combined with `moving_platforms` in side view or a `puzzle` beat in top view. Keep turrets out of combat-heavy beats so their rhythm stays readable.",
    avoid:
      "Turrets placed among chasers so the player cannot spare attention to read the pattern.",
  }),
  card({
    id: "late_game_disruptors",
    title: "Save the strange enemies for later",
    learnedFrom: ["Hollow Knight", "Enter the Gungeon", "Dead Cells"],
    genres: ["action_platformer", "metroidvania_lite", "top_down_adventure", "roguelite_chambers", "twin_stick_shooter", "dungeon_crawler"],
    tags: ["enemies", "difficulty", "progression"],
    view: "any",
    principle:
      "Enemies that break normal rules, appearing beside you or circling you, are thrilling once the player has mastered the basics and confusing before that. Holding them back gives late regions a sense of escalation that pure stat increases cannot.",
    apply:
      "Reserve `teleporter`, `orbiter` and `splitter` for the last third of the game. Introduce each one in a region whose difficulty is 6 or more, at weight 1, alongside two familiar archetypes. Use a `miniboss` beat with a tough `teleporter` as the reveal. Give the splitter a weak `swarm` minion so killing it causes a satisfying burst rather than a new problem.",
    avoid:
      "Teleporters in the first region; they teach the player that positioning does not matter.",
  }),
  card({
    id: "guard_posts",
    title: "Guards make territory, not chases",
    learnedFrom: ["Hyper Light Drifter", "The Legend of Zelda: Breath of the Wild", "Mark of the Ninja"],
    genres: ["top_down_adventure", "stealth_puzzle", "dungeon_crawler", "story_adventure"],
    tags: ["enemies", "encounters", "stealth", "exploration"],
    view: "any",
    principle:
      "An enemy that stays at its post and returns when you leave turns the map into territory: places you can choose to enter, avoid or approach from a better angle. The player feels in control of when a fight starts.",
    apply:
      "Use `guard` enemies near a `treasure`, `landmark` or `key_door` beat so they protect something worth taking. Give them toughness 3 and aggression 3. Combine with `night` lighting and the `light` ability for stealth-leaning games, or with a `shop` that sells a `thrown_bomb` weapon for an aggressive approach. Use the `clear` gate kind on a door behind them, or let players slip past to an optional reward.",
    avoid:
      "Guards on the only path with nothing to protect; they become generic enemies that do not chase.",
  }),
  card({
    id: "drops_feed_the_loop",
    title: "What enemies drop tells the player how to play",
    learnedFrom: ["Doom (2016)", "Diablo II", "Hades"],
    genres: ["top_down_adventure", "roguelite_chambers", "dungeon_crawler", "twin_stick_shooter", "action_platformer", "survivor_arena"],
    tags: ["economy", "combat", "rewards"],
    view: "any",
    principle:
      "Drops are a steering wheel. Health from aggressive kills encourages aggression; currency from risky enemies makes risk pay. The player reads the drop table through play and adjusts their style.",
    apply:
      "Give heal items to the enemies you want the player to engage: a `brute` dropping a `heal` item at chance 1, `chaser` enemies at chance 0.15. Give `currency` drops to zoners (`shooter`, `lobber`) at chance 0.5 so going after them pays. Spawners and healers deserve generous drops. Survivor games level up from kills (set progression xp true; experience is granted when an enemy is defeated, never picked up): give them heal drops, and with those, `magnet` and `pickup_range` make the pickups feel good. Give `currency` drops only when the game has a shop.",
    avoid:
      "No drops at all in a long combat game, or heals so common that damage stops mattering.",
  }),
];
