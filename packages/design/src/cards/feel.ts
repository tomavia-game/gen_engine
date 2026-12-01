/**
 * Movement, game feel, onboarding and difficulty.
 */
import { card, type PatternCard } from "./card";

export const FEEL_CARDS: readonly PatternCard[] = [
  card({
    id: "jumps_inside_the_envelope",
    title: "Required jumps sit comfortably inside what the player can do",
    learnedFrom: ["Celeste", "Super Mario Bros."],
    genres: ["action_platformer", "precision_platformer", "metroidvania_lite", "collectathon"],
    tags: ["movement", "game_feel", "platforming", "difficulty"],
    view: "side",
    principle:
      "Platforming feels generous when the path you must take uses most, but not all, of your jump, and the very edge of your ability is saved for optional rewards. The engine already forgives late jumps and early presses; design should add to that, not spend it. Players remember a game as 'tight' when they rarely die to a jump they believed they made.",
    apply:
      "Pick the jump tier for the fantasy (3 for most games, 4 for a nimble hero, 2 only for a deliberately heavy one) and do not lower it to make a stage harder. Put `platforming` beats early with low region difficulty (2 to 3) so the generator sizes gaps generously, and reserve the stretch jumps for a `secret` beat right after. When an ability such as `double_jump` or `dash` arrives, follow it with `teach` (ref the ability) then `platforming`, so new gaps are sized to the new envelope. Precision games can raise difficulty in later regions, but keep a `rest` beat every three or four hard beats.",
    avoid:
      "Lowering speed or jump tiers to create challenge; that makes the hero feel sluggish rather than the level feel hard. Also avoid chaining three hard platforming beats with no checkpoint.",
  }),
  card({
    id: "one_idea_per_stage",
    title: "One mechanic per stage, explored to exhaustion",
    learnedFrom: ["Super Mario 3D World", "Celeste", "Rayman Legends"],
    genres: ["action_platformer", "precision_platformer", "collectathon"],
    tags: ["pacing", "level_design", "teach_test_twist", "core"],
    view: "any",
    principle:
      "Great stages are built around a single idea that is introduced safely, tested, then twisted and finally combined with something familiar. A short game with five clear ideas feels richer than a long one with fifteen half-used ones, because players feel themselves getting better at each.",
    apply:
      "Give each region one headline mechanic and make every beat serve it. Side example for falling platforms: `intro` then `teach` (ref `dash` if dashing is the idea, or leave empty for an object idea) then `moving_platforms` then `hazards` then `rest` then `moving_platforms` again at the next difficulty step then `secret` then `exit`. Name the idea in the region's intro banner indirectly ('The Shifting Bridges'). Top example built around pushing blocks: `intro`, `puzzle`, `combat_room`, `puzzle`, `treasure`, `exit`. Write a checklist item for each headline mechanic so it cannot be lost during repair.",
    avoid:
      "Filling every region with the same mixed beat list (platforming, gauntlet, hazards, secret) so no region has a personality. Also avoid introducing a mechanic in the final region where there is no room to explore it.",
  }),
  card({
    id: "dash_as_the_core_verb",
    title: "A dash that is movement, defence and rhythm at once",
    learnedFrom: ["Celeste", "Hades", "Hyper Light Drifter"],
    genres: ["action_platformer", "precision_platformer", "top_down_adventure", "roguelite_chambers", "twin_stick_shooter"],
    tags: ["movement", "game_feel", "combat", "abilities"],
    view: "any",
    principle:
      "A short dash with brief invulnerability turns every threat into a timing question instead of a damage race. When the same button crosses gaps, slips through attacks and repositions, the player builds one strong habit and feels skilful quickly.",
    apply:
      "Give `dash` at the start for combat-first games (roguelite, twin-stick, top-down action). For platformers, grant it mid-game through an `ability` item placed in a `treasure` beat, then `teach` (ref `dash`). Design enemies whose attacks are dodged by dashing through them: `charger`, `brute`, `exploder`, and bosses with `charge`, `dash_combo`, `sweep_melee` and `wall`. In side view gate the next region with an ability gate on `dash` so the reward is also the key. Add `dash_cooldown` to the upgrade list so the draft can deepen the verb.",
    avoid:
      "Giving dash and then filling the game with slow projectiles that can simply be walked around, so the dash never matters. Also avoid making dash the only answer to everything; pair it with at least one attack that must be jumped or blocked.",
  }),
  card({
    id: "wall_jump_climbs",
    title: "Wall jumping turns shafts into playgrounds",
    learnedFrom: ["Mega Man X", "Celeste", "Super Meat Boy"],
    genres: ["action_platformer", "precision_platformer", "metroidvania_lite"],
    tags: ["movement", "vertical", "platforming", "abilities"],
    view: "side",
    principle:
      "Wall jumping makes vertical space readable: any two facing walls become a ladder the player builds with rhythm. Climbs feel fast and expressive, and the same skill lets a designer hide secrets high up in rooms that looked finished.",
    apply:
      "Give `wall_jump` from the start (players expect it in modern platformers) and use a `side_vertical` region as the showcase: `intro`, `vertical`, `hazards`, `rest`, `vertical`, `moving_platforms`, `secret`, `exit`. Put `flyer` enemies in the climb at low weight so they threaten but do not knock the player down every jump. In `side_hub` games, withhold `wall_jump` and use it as the second ability gate after `dash`, so earlier shafts become reachable.",
    avoid:
      "Placing `shooter` or `sniper` enemies at the top of long climbs where a hit knocks the player back to the bottom. Keep the punishing enemies on landings, not mid-climb.",
  }),
  card({
    id: "bounce_chains",
    title: "Stomp and bounce chains reward aggression with mobility",
    learnedFrom: ["Super Mario Bros.", "Shovel Knight", "Downwell"],
    genres: ["action_platformer", "collectathon", "precision_platformer"],
    tags: ["movement", "combat", "game_feel", "platforming"],
    view: "side",
    principle:
      "When hitting an enemy from above bounces you higher, enemies stop being only obstacles and become platforms. Players invent chains across gaps, and a single verb serves both combat and traversal, which is the most satisfying kind of overlap.",
    apply:
      "Give `stomp` at the start. Populate with enemies that are good to land on: `walker`, `hopper` and slow `flyer` enemies at speed tier 1 to 2. Use `gauntlet` beats over gaps and `platforming` beats with flyers placed over pits so stomping is the clever route. Make `shielded` enemies the exception that teaches 'not this one'. Pair with a `melee_swing` or `ranged_shot` so ground fights still have options. A `secret` reachable only by bouncing off a flyer is the perfect reward for learning the trick.",
    avoid:
      "Giving `stomp` and then using mostly `shooter`, `turret` and `brute` enemies that cannot be bounced on. The verb then has nothing to do.",
  }),
  card({
    id: "glide_and_wide_skies",
    title: "Glide turns falling into a decision",
    learnedFrom: ["Ori and the Blind Forest", "A Short Hike", "Spyro the Dragon"],
    genres: ["action_platformer", "cozy_exploration", "collectathon", "metroidvania_lite"],
    tags: ["movement", "exploration", "abilities", "atmosphere"],
    view: "side",
    principle:
      "Gliding slows the most anxious moment of platforming, the fall, and gives the player time to look and choose. It suits relaxed and exploratory games and makes wide open spaces feel like freedom rather than danger.",
    apply:
      "Use `sky_islands`, `mountain` or `forest` biomes with `side_linear` or `side_vertical` layouts and include `bounce_pad` objects to launch the player high before a glide. Grant `glide` through an `ability` item in a `treasure` beat, then `teach` (ref `glide`), then a `platforming` beat with long gaps. Put collectibles along descending arcs in `secret` beats so the glide is steered, not just held. Weather `leaves` or `petals` makes the motion visible.",
    avoid:
      "Combining glide with many `flyer` and `shooter` enemies; a slow fall becomes a sitting target. Glide games want few airborne threats.",
  }),
  card({
    id: "top_down_roll_rhythm",
    title: "Roll, strike, roll: the top-down combat heartbeat",
    learnedFrom: ["Hades", "Enter the Gungeon", "Hyper Light Drifter", "Death's Door"],
    genres: ["top_down_adventure", "roguelite_chambers", "twin_stick_shooter", "dungeon_crawler", "boss_rush"],
    tags: ["combat", "game_feel", "movement"],
    view: "top",
    principle:
      "Top-down action feels best when every fight alternates commitment and escape: a short attack string, then a dodge, then a counter. Enemies with clear windups give the beat; the dodge roll keeps it fair.",
    apply:
      "Give `dash` (dodge roll) at the start, a `melee_swing` primary with count 2 or 3 and speed tier 3 to 4, and a `ranged_shot` or `thrown_bomb` secondary at damage tier 2 for safe chip damage. Mix enemies with windups (`charger`, `brute`, `hopper`) and one ranged type (`shooter` or `lobber`). Use `combat_room` beats separated by `treasure` or `rest` so fights stay distinct. For bosses, favour patterns with a clear dodge moment: `charge`, `leap`, `dash_combo`, `sweep_melee`.",
    avoid:
      "Using `swarm` and `chaser` enemies alone; they create pressure with no rhythm and the roll becomes panic rather than timing.",
  }),
  card({
    id: "weapon_weight_identity",
    title: "Each weapon has a weight you can feel",
    learnedFrom: ["Dead Cells", "Hollow Knight", "Hades"],
    genres: ["action_platformer", "metroidvania_lite", "top_down_adventure", "roguelite_chambers", "dungeon_crawler"],
    tags: ["combat", "game_feel", "weapons"],
    view: "any",
    principle:
      "Weapons feel distinct when their tiers pull in opposite directions: fast and light versus slow and crushing, close versus far. Contrast is what makes a new weapon exciting; a weapon that is simply bigger numbers is forgettable.",
    apply:
      "Define the primary and any later weapons as contrasts. Light: `melee_swing` damage 2, speed 5, range 2, count 3. Heavy: `melee_thrust` or `melee_spin` damage 4 to 5, speed 2, knockback 4 to 5. Ranged poke: `ranged_shot` damage 2, speed 3. Charged: `ranged_charge` damage 4, speed 2. Give elements by role: `fire` for damage over time on bosses, `ice` for crowd control, `electric` for groups, `arcane` against `shielded` enemies. Hand out a second weapon through a `weapon` item in a `treasure` beat or a shop so the change is an event.",
    avoid:
      "Giving every weapon tier 3 in everything. Also avoid more than three weapons in a short game; each needs room to be learned.",
  }),
  card({
    id: "swim_opens_the_map",
    title: "Water as a wall that later becomes a road",
    learnedFrom: ["Super Metroid", "The Legend of Zelda: A Link to the Past"],
    genres: ["top_down_adventure", "metroidvania_lite", "cozy_exploration", "collectathon"],
    tags: ["gating", "abilities", "exploration", "backtracking"],
    view: "any",
    principle:
      "Water is a gate everyone understands at a glance, and gaining the right to cross it changes the meaning of the whole map at once. One ability that reveals many small rewards everywhere is a classic backtracking delight.",
    apply:
      "Use `beach`, `swamp` or `underwater` biomes and connect regions with an ability gate on `swim`. Place the `swim` ability item behind a `miniboss` or at the end of a quest, not in the first region. After granting, add a rule on `item_collected` that shows a `toast` reminding the player that the lakes are open, and put `secret` and `treasure` beats on the far shores of earlier regions.",
    avoid:
      "Granting `swim` and then having nothing new across the water. The ability is only as good as what it opens.",
  }),
  card({
    id: "level_one_teaches_silently",
    title: "The first stretch teaches without a single word",
    learnedFrom: ["Super Mario Bros.", "Mega Man X", "Celeste"],
    genres: ["action_platformer", "precision_platformer", "metroidvania_lite", "run_and_gun", "top_down_adventure"],
    tags: ["onboarding", "pacing", "core"],
    view: "any",
    principle:
      "The best first levels are built so the safe thing to try is also the lesson: the first enemy walks slowly toward you, the first gap is over solid ground, the first locked door has its key in sight. Players feel clever instead of instructed.",
    apply:
      "Start region one at difficulty 1 or 2 with `intro` then `teach` (ref the first ability or leave empty) before any danger. The first enemy should be a `walker` or `hopper` at toughness 1, speed 1 to 2, aggression 1, with weight 3 or more in the mix; add the second archetype only after a `rest`. Put a `treasure` early so the player learns chests are good. The engine shows the control hints; keep other text out of the way until the player has moved and attacked.",
    avoid:
      "An intro wall of four hint popups before the player has moved, or a first region whose first enemy is a `shooter` or `charger`.",
  }),
  card({
    id: "hints_in_the_world_voice",
    title: "Signs and advice that say exactly what to do",
    learnedFrom: ["Hollow Knight", "Tunic", "Shovel Knight"],
    genres: ["action_platformer", "top_down_adventure", "story_adventure", "metroidvania_lite", "cozy_exploration", "dungeon_crawler"],
    tags: ["onboarding", "writing", "dialogue"],
    view: "any",
    principle:
      "Players accept advice from a character or a sign readily, as long as it is specific: which enemy, what it does, what to do about it, where to go. A sign or a line of advice that names the thing and the action teaches and keeps the world alive at once.",
    apply:
      "Put one `sign` object before a mechanic's first test with a plain direction or rule ('Spikes ahead. Dash over them.'). Let an NPC's advice node teach the hardest enemy by name and say what to do ('Bone Boars charge in straight lines. Step aside, then hit them.') and set a flag that a rule can use. Use a `hint` action on `enter_region` only for a genuinely new mechanic, saying what it does. The engine writes the control hints.",
    avoid:
      "Advice so vague or poetic it teaches nothing ('the dark has teeth'), text that names buttons, and more than one hint on screen in the first thirty seconds.",
  }),
  card({
    id: "sawtooth_difficulty",
    title: "Difficulty rises in a sawtooth, not a ramp",
    learnedFrom: ["Mega Man 2", "Dark Souls", "Hollow Knight"],
    genres: ["action_platformer", "metroidvania_lite", "top_down_adventure", "dungeon_crawler", "precision_platformer", "run_and_gun"],
    tags: ["difficulty", "pacing", "core"],
    view: "any",
    principle:
      "Players need to feel their growth. A curve that rises, eases off for a fresh idea, then rises higher lets them notice they are better than before. A flat line bores; a steady ramp exhausts.",
    apply:
      "Set region difficulty so it climbs overall but dips at each new idea: for four regions, 2, 4, 3, 7 (the dip region introduces a new ability), and a finale at 8 or 9. Within a region, harden toward the end: open with `intro`, end with `miniboss` or `boss`, and place `rest` before the hardest beat. Enemy toughness should step with difficulty: tier 1 to 2 fodder early, tier 3 to 4 elites late. Choose meta difficulty 'standard' unless the prompt says otherwise.",
    avoid:
      "Every region at the same difficulty, or the first region at 5 or more. Also avoid a finale more than three steps harder than the previous region.",
  }),
  card({
    id: "checkpoints_respect_time",
    title: "Checkpoints respect the player's time",
    learnedFrom: ["Celeste", "Super Meat Boy", "Hollow Knight"],
    genres: ["precision_platformer", "action_platformer", "metroidvania_lite", "boss_rush"],
    tags: ["difficulty", "pacing", "onboarding"],
    view: "any",
    principle:
      "Hard games feel fair when failure costs seconds, not minutes. Short retry loops keep the player in a state of practice; long walks back turn challenge into resentment.",
    apply:
      "Put a `rest` beat (checkpoint that heals) after every two or three demanding beats and always immediately before a `boss` or `miniboss`. Keep lose.death on 'respawn' except in roguelite runs. Use a rule on `player_died` sparingly, for example a `toast` with an encouraging line after the first death. In precision games use size S or M regions and many short segments rather than one long one.",
    avoid:
      "A `boss` beat without a `rest` before it, or long hazard sections with no checkpoint.",
  }),
  card({
    id: "fairness_is_readability",
    title: "Every hit the player takes should be one they could have read",
    learnedFrom: ["Dark Souls", "Cuphead", "Hollow Knight"],
    genres: ["action_platformer", "boss_rush", "top_down_adventure", "roguelite_chambers", "run_and_gun", "dungeon_crawler"],
    tags: ["combat", "difficulty", "telegraph", "core"],
    view: "any",
    principle:
      "Difficulty is welcome; unreadable damage is not. When every attack has a visible windup, a clear shape and a recovery, the player blames themselves and tries again. The engine enforces minimum warning times; the design's job is to avoid stacking threats until warnings overlap.",
    apply:
      "Keep aggression tier at 2 to 3 for most enemies and 4 only for one elite type. Do not put more than two ranged archetypes (`shooter`, `sniper`, `turret`, `lobber`, `orbiter`) in one region's mix. Use `ambush` beats only in regions where the player has full health access (a `rest` nearby). For bosses, raise the speed tier of attacks one step per phase rather than all at once, and avoid putting more than four attacks in a phase. Anything that fires many projectiles (`turret`, `orbiter`, boss `spiral` and `ring`) should have power 1 to 2; save high power for single slow shots (`sniper`, boss `aimed_burst` at speed 2), so density, not damage, is the challenge.",
    avoid:
      "High aggression everywhere plus a dense ranged mix. Telegraphs stop meaning anything when five overlap.",
  }),
  card({
    id: "relaxed_games_still_have_texture",
    title: "Low pressure is not no texture",
    learnedFrom: ["A Short Hike", "Stardew Valley", "Animal Crossing: New Horizons"],
    genres: ["cozy_exploration", "story_adventure", "collectathon"],
    tags: ["difficulty", "cozy", "pacing"],
    view: "any",
    principle:
      "Gentle games keep players engaged through small surprises, collection, conversation and gentle traversal challenge rather than threat. Removing danger works only if something else fills the moment-to-moment loop.",
    apply:
      "Set meta difficulty 'relaxed', weapon kind `none` (or a harmless `melee_swing` for breaking pots), and no enemies or only slow `walker` critters at power tier 1. Fill regions with `npc`, `secret`, `treasure`, `landmark` and `puzzle` beats, plus `platforming` in side view. Use `collectible` items with a counted total, small errands and a `shop` that sells cosmetic-feeling upgrades like `move_speed` boots. Use music `cozy` and `serene`, weather `petals`, `fireflies` or `leaves`.",
    avoid:
      "Empty regions where the only activity is walking, or sudden hard combat in an otherwise gentle game.",
  }),
  card({
    id: "first_sixty_seconds",
    title: "Something happens in the first minute",
    learnedFrom: ["Doom (2016)", "Super Mario Bros.", "Hades"],
    genres: ["action_platformer", "run_and_gun", "twin_stick_shooter", "survivor_arena", "roguelite_chambers", "boss_rush", "top_down_adventure"],
    tags: ["onboarding", "pacing", "core"],
    view: "any",
    principle:
      "Players decide whether a game is fun almost immediately. The best openings put the core verb in the player's hands within seconds and give an early small win: an enemy beaten, a chest opened, a satisfying jump.",
    apply:
      "Keep the intro text to two or three short lines. The start region's beats should reach the core verb by beat two or three: `intro`, `teach` or a first easy fight, then a `treasure`. For combat games set the first region at difficulty 1 to 2 with a single easy archetype at weight 3. For story games, place the first `npc` beat immediately after `intro` and make their first line the first instruction, with the target and place named. A `game_start` rule can show a `banner` with the region name or a goal.",
    avoid:
      "Opening with a long NPC conversation, a shop, or a maze before the player has done the main thing the game is about.",
  }),
];
