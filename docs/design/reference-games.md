# Reference games

These notes explain where the lessons in `packages/design` come from. For each reference game there is a short paragraph on what makes it a great experience, and the pattern cards that carry its lessons. After that, a section on the lessons that recur across all of them.

## Ground rules

- We study these games for **mechanics, structure and feel**: how a jump is tuned, how a dungeon loops, how a boss escalates, how a character is drawn in three lines. We never take names, characters, stories, settings, level layouts or visual identity.
- Cards are written as principles plus instructions in this engine's vocabulary. A card's prompt-facing fields (title, principle, apply, avoid) never name a game; `learnedFrom` is internal attribution and `cardForPrompt` leaves it out. Tests enforce both.
- When a player's prompt names an existing game, intake treats it as a mechanical reference: it maps the request to a genre recipe and cards, and the game's name never reaches generated text (`findProtectedNames` checks).

## How to extend the library

1. Play or recall the game and write down what you felt, then ask which mechanism produced the feeling. Only the mechanism goes on a card.
2. Check whether an existing card already teaches it. Prefer adding the game to that card's `learnedFrom` and sharpening its `apply` over adding a near-duplicate.
3. Write `apply` as instructions a model can follow with this engine: beats in order, archetypes with weights and tiers, boss patterns per phase, abilities, quests, rules. Wrap every vocabulary id in backticks; `ids` is derived from them and tests validate each one against the vocabulary and the card's view.
4. Add or update the game's section here, then run `pnpm tsx packages/design/scripts/sync-reference-doc.ts` to refresh the card lists. `pnpm test` fails if this document and the cards disagree.
5. Keep the library between seventy and a hundred and five cards (ninety before the open-world cards). If a new card is needed, merge two weaker ones.

## Platformers and action stages

### Super Mario Bros.
The first stage teaches nearly everything without a word: the first enemy walks slowly toward you, the first block rewards curiosity, the first pit is short. Running and jumping have momentum and a variable height that make the hero feel physical. Its lesson for us is onboarding by design and an opening that gets to the core verb within seconds.
Cards: `jumps_inside_the_envelope`, `bounce_chains`, `level_one_teaches_silently`, `first_sixty_seconds`

### Super Mario Bros. 3
Every world has a strong identity of theme and mechanic, and stages are short and dense so ideas never overstay. It shows how much variety comes from contrast between places, and how a beat list should fit the size of a stage.
Cards: `region_identity`, `beats_per_region_size`

### Super Mario 3D World
Each stage is built around one gimmick that is introduced, developed, twisted and retired within a few minutes. It is the clearest modern example of the teach, test, twist shape, and of how a game can feel endlessly inventive by using each idea fully and briefly.
Cards: `one_idea_per_stage`, `teach_test_twist`

### Super Mario 64
A hub castle with doors into themed worlds, opened by a count of stars rather than a single key, gives the player choice over which challenges to tackle. Collectibles are the progression. It taught us soft gates and hub-and-spoke structure.
Cards: `hub_and_spokes`, `collect_n_to_open`, `collectible_sets`, `breadcrumb_trails`

### Banjo-Kazooie
Its stages are dense playgrounds where almost every corner hides something, with trails of small pickups that guide the eye and a counted set that opens new worlds. The feeling of constant small discovery is what our collectathon recipe aims for.
Cards: `collect_n_to_open`, `collectible_sets`, `breadcrumb_trails`

### Spyro the Dragon
Gliding makes falling a choice, and open stages with gems strewn along routes reward exploration without punishing it. We took the glide as a pace-changer and breadcrumb trails as gentle guidance.
Cards: `glide_and_wide_skies`, `breadcrumb_trails`

### Donkey Kong Country
Lines of collectibles trace the intended route through the air, teaching jump arcs and rewarding rhythm. It is a good model for guiding the player with pickups instead of signs.
Cards: `breadcrumb_trails`

### Rayman Legends
Stages are tightly themed around one movement or rhythm idea and finish before they wear out, with a playful, generous feel. It reinforces the one-idea-per-stage card.
Cards: `one_idea_per_stage`

### Celeste
Movement is precise and forgiving at once: coyote time, jump buffering and a short dash make every death feel like the player's own fault, and instant respawns make dozens of deaths tolerable. Each chapter explores one mechanic, optional collectibles sit just beyond the critical path, and the climb to the summit carries a story about anxiety and self-acceptance in very few words. It informs our movement, checkpoint, collectible, vertical-payoff and ending cards.
Cards: `jumps_inside_the_envelope`, `one_idea_per_stage`, `dash_as_the_core_verb`, `wall_jump_climbs`, `level_one_teaches_silently`, `checkpoints_respect_time`, `turret_rhythm_lanes`, `final_boss_callbacks`, `teach_test_twist`, `secrets_reward_curiosity`, `vertical_payoff`, `collect_n_to_open`, `voice_in_few_words`, `mercy_or_fight`, `collectible_sets`, `ending_world_reacts`, `bookend_opening_and_ending`, `summit_as_the_goal`

### Super Meat Boy
Instant restarts and very short rooms turn brutal difficulty into a flow state. Wall jumping makes vertical shafts playful. Its lesson is that hard games must make failure cost seconds.
Cards: `wall_jump_climbs`, `checkpoints_respect_time`

### Shovel Knight
A downward strike that bounces off enemies turns combat into traversal, and the game wraps classic stage design in modern generosity: breakable walls with treasure, checkpoints you can choose to destroy for gold, and signs that speak in the world's voice. It informs our bounce, secrets and economy cards.
Cards: `bounce_chains`, `hints_in_the_world_voice`, `side_boss_asks_jump_questions`, `secrets_reward_curiosity`, `currency_with_purpose`

### Downwell
A vertical fall where shooting downward also slows your descent: one verb serves movement and combat, and stomping enemies refills your ammunition. It is a compact lesson in verbs that overlap.
Cards: `bounce_chains`

### Mega Man 2
Each stage introduces its enemies one at a time before mixing them, and bosses test the skills their stage practised. Disappearing blocks and turrets on fixed rhythms make hazards into readable timing puzzles. It informs our enemy introduction, sawtooth difficulty and boss-as-exam cards.
Cards: `sawtooth_difficulty`, `introduce_enemies_alone`, `flyers_own_the_air`, `turret_rhythm_lanes`, `boss_exams_the_region`, `side_boss_asks_jump_questions`

### Mega Man X
The opening stage teaches wall jumping and dashing by putting the player where using them is the obvious thing to try, and a defeat early on motivates growth. Bosses have committed attacks with clear openings. It informs onboarding and punish-window cards.
Cards: `wall_jump_climbs`, `level_one_teaches_silently`, `commit_and_punish_windows`, `miniboss_preview`

### Cuphead
Its boss fights are pure readability: every attack has a distinct windup, phases change the fight's rhythm, and dying is quick so learning is fast. Side-view bosses ask jump, dash and positioning questions in turn. It informs our boss phase, arena and boss-rush cards.
Cards: `fairness_is_readability`, `turret_rhythm_lanes`, `boss_three_act_phases`, `movement_shapes_the_arena`, `shield_phase_breather`, `side_boss_asks_jump_questions`, `boss_rush_variety`, `run_and_gun_forward_pressure`

### Contra
Relentless forward momentum, enemies entering on a beat, and weapon pickups that suddenly change how the stage plays. Its lesson is that run-and-gun pacing is rhythm and power spikes, not mazes.
Cards: `run_and_gun_forward_pressure`

### Metal Slug
Big set pieces, satisfying weapon pickups and enemies that react with personality keep the forward push joyful. Together with the previous game it shapes the run-and-gun recipe.
Cards: `run_and_gun_forward_pressure`

## Exploration and connected worlds

### Super Metroid
The world is full of obstacles you can see but not yet pass; each new ability reframes places you have already been. Secrets reward players who suspect walls. It is the root of our gating and backtracking cards.
Cards: `swim_opens_the_map`, `secrets_reward_curiosity`, `see_the_gate_before_the_key`, `ability_is_also_a_weapon`

### Castlevania: Symphony of the Night
A sprawling connected castle with flying threats that make every jump arc a question, and abilities that open the map gradually. It reinforces gating and side-view flyer design.
Cards: `flyers_own_the_air`, `see_the_gate_before_the_key`

### Hollow Knight
A connected world where every area has a distinct colour, sound and enemy set; abilities double as combat tools; shortcuts loop back to rest points; characters move through the world and remember you. Its combat is built on readable telegraphs and committed attacks, its bosses escalate through phases, and its difficulty rises in steps with rests between. It informs more cards than any other single game, across feel, combat, bosses, gating, atmosphere and dialogue.
Cards: `weapon_weight_identity`, `hints_in_the_world_voice`, `sawtooth_difficulty`, `checkpoints_respect_time`, `fairness_is_readability`, `introduce_enemies_alone`, `shielded_teaches_positioning`, `ambush_with_foreshadowing`, `flyers_own_the_air`, `late_game_disruptors`, `boss_three_act_phases`, `boss_exams_the_region`, `commit_and_punish_windows`, `miniboss_preview`, `final_boss_callbacks`, `tension_and_release`, `region_identity`, `beats_per_region_size`, `see_the_gate_before_the_key`, `hub_and_spokes`, `shortcuts_unlock_backwards`, `ability_is_also_a_weapon`, `npcs_change_with_progress`, `quest_chain_that_turns`, `side_quests_feed_the_main`, `dialogue_carries_the_hint`, `palette_story_arc`, `music_mood_plan`

### Ori and the Blind Forest
Fluid movement where each new ability is both traversal and a combat answer, set in regions with a strong colour script that tracks the story's emotion. It informs our region identity, palette arc and ending cards.
Cards: `glide_and_wide_skies`, `region_identity`, `ability_is_also_a_weapon`, `palette_story_arc`, `ending_world_reacts`

### Dead Cells
Weapons with clearly different weights and speeds, a run structure through biomes that each change the enemy question, and elements that tie into combat tactics. It informs weapon identity, run variety and brute-and-swarm cards.
Cards: `weapon_weight_identity`, `brute_and_swarm`, `elements_with_meaning`, `late_game_disruptors`, `chamber_run_rhythm`, `run_variety_from_mix`

## Top-down adventures

### The Legend of Zelda: A Link to the Past
The template for the top-down dungeon: locks and keys arranged in loops, a treasure found midway that solves the dungeon's puzzles and its boss, and a final boss that calls on everything learned. Enemies with shields teach positioning, and lamps make dark rooms a mechanic. It informs our dungeon, gating, boss and quest-turn cards.
Cards: `swim_opens_the_map`, `introduce_enemies_alone`, `shielded_teaches_positioning`, `boss_exams_the_region`, `final_boss_callbacks`, `dungeon_lock_and_key_loop`, `dungeon_treasure_is_the_answer`, `room_variety_menu`, `light_in_the_dark`, `quest_chain_that_turns`

### The Legend of Zelda: Link's Awakening
Compact dungeons dense with small puzzles built from a few objects, a village full of characters who each want something, and errands that reveal people as they move you across the map. It informs our puzzle, town, shop and errand cards.
Cards: `shield_phase_breather`, `shortcuts_unlock_backwards`, `dungeon_lock_and_key_loop`, `dungeon_treasure_is_the_answer`, `puzzle_room_grammar`, `town_with_a_heartbeat`, `shop_where_need_is_felt`, `errand_with_a_story`, `currency_with_purpose`, `puzzle_under_pressure`

### The Legend of Zelda: Majora's Mask
Characters live on their own schedules and visibly change in response to what you have done, which makes a small world feel deeply responsive. It informs the card on dialogue that changes with progress.
Cards: `npcs_change_with_progress`

### The Legend of Zelda: Breath of the Wild
Landmarks seen from far away become self-set goals; the world is dense with small discoveries; enemy camps are territory you choose how to approach; and elements tie combat to the environment. It informs landmark, overworld density, guard and element cards.
Cards: `elements_with_meaning`, `guard_posts`, `landmarks_pull_the_player`, `overworld_density`, `side_quests_feed_the_main`, `districts_with_identity`

### Tunic
A world that rewards curiosity at every turn, with hints delivered as in-world artefacts rather than tutorials, and a dungeon structure built on shortcuts and keys. It informs our hint voice, secrets and dungeon cards.
Cards: `hints_in_the_world_voice`, `secrets_reward_curiosity`, `dungeon_lock_and_key_loop`, `overworld_density`, `dialogue_carries_the_hint`

### Death's Door
Tight dodge-roll combat with clear enemy windups, and dungeons whose new tool opens both puzzles and the boss. It reinforces the roll rhythm and dungeon-treasure cards.
Cards: `top_down_roll_rhythm`, `dungeon_treasure_is_the_answer`

### Hyper Light Drifter
A short dash as the heart of combat, enemies that hold territory, and bosses whose movement defines their arena. Wordless storytelling through place. It informs dash, roll rhythm, guard and arena cards.
Cards: `dash_as_the_core_verb`, `top_down_roll_rhythm`, `guard_posts`, `movement_shapes_the_arena`

## Challenge and atmosphere

### Dark Souls
Every enemy attack is readable and committed, so learning is possible and deaths feel fair. Bonfires create tension and release; shortcuts loop back to them with a jolt of recognition; landmarks orient you; characters give terse, useful warnings. It informs fairness, punish windows, tension and shortcut cards.
Cards: `sawtooth_difficulty`, `fairness_is_readability`, `shielded_teaches_positioning`, `ambush_with_foreshadowing`, `commit_and_punish_windows`, `miniboss_preview`, `tension_and_release`, `landmarks_pull_the_player`, `hub_and_spokes`, `shortcuts_unlock_backwards`, `dialogue_carries_the_hint`

### Diablo II
Packs that include a summoner or healer give every fight a priority target, and drops steer how the player engages. It informs the priority target and drop cards.
Cards: `priority_targets`, `drops_feed_the_loop`

### Darkest Dungeon
Light is a resource, and the darkness raises both danger and reward. It reinforces the light-in-the-dark card.
Cards: `light_in_the_dark`

### Resident Evil 4
Safe rooms and a merchant placed where the player feels the need create strong tension and release; ambushes are foreshadowed by quiet and setting. It informs tension, ambush and shop placement cards.
Cards: `ambush_with_foreshadowing`, `tension_and_release`, `shop_where_need_is_felt`

### Doom (2016)
Encounters mix enemy roles so the player must keep moving and prioritising; aggressive play is rewarded with health and ammunition drops; and the game starts with action within seconds. It informs enemy roles, priority targets, drops and opening cards.
Cards: `first_sixty_seconds`, `enemy_roles_triangle`, `priority_targets`, `drops_feed_the_loop`, `guns_with_personality`

## Roguelites, arenas and shooters

### Hades
A run is a rhythm of chambers, rewards and door choices; upgrades come from families that combine into builds; the dash is defence and movement at once; and every character speaks in a distinct voice in a line or two, with bosses who comment on your progress. Health is the run's real currency. It informs run structure, drafting, combat rhythm, economy and voice cards.
Cards: `dash_as_the_core_verb`, `top_down_roll_rhythm`, `weapon_weight_identity`, `first_sixty_seconds`, `enemy_roles_triangle`, `priority_targets`, `brute_and_swarm`, `elements_with_meaning`, `drops_feed_the_loop`, `boss_three_act_phases`, `shield_phase_breather`, `boss_voice_in_three_lines`, `risky_shortcut_choice`, `shop_where_need_is_felt`, `chamber_run_rhythm`, `draft_for_synergy`, `run_variety_from_mix`, `heal_economy_in_runs`, `voice_in_few_words`, `currency_with_purpose`

### The Binding of Isaac
Room types (fight, treasure, shop, secret, boss) make every door a small moment of anticipation, and runs are short enough that permadeath stays exciting. It informs room variety and run rhythm cards.
Cards: `room_variety_menu`, `chamber_run_rhythm`, `heal_economy_in_runs`, `twin_stick_spacing`

### Enter the Gungeon
Every gun changes how you move, enemies hold different ranges, the dodge roll passes through bullets, and bosses paint the floor with readable patterns. It informs twin-stick spacing, gun personality, bullet boss and enemy role cards.
Cards: `top_down_roll_rhythm`, `enemy_roles_triangle`, `snipers_and_cover`, `late_game_disruptors`, `movement_shapes_the_arena`, `bullet_bosses_top_down`, `room_variety_menu`, `run_variety_from_mix`, `twin_stick_spacing`, `guns_with_personality`

### Nuclear Throne
Fast, punchy twin-stick combat where pickups pull you into danger and weapon behaviour drives play style. It reinforces twin-stick and greed cards.
Cards: `bullet_bosses_top_down`, `greed_and_pickup_pull`, `twin_stick_spacing`, `guns_with_personality`

### Spelunky
Short, dense levels with risk-and-reward detours, and runs where every decision carries weight. It informs region size and risky fork cards.
Cards: `beats_per_region_size`, `risky_shortcut_choice`

### Slay the Spire
Drafting from three options builds toward synergies, and a visible map of risky and safe routes makes pacing a decision. It informs drafting, forks and healing scarcity.
Cards: `risky_shortcut_choice`, `draft_for_synergy`, `heal_economy_in_runs`

### Risk of Rain
Escalation over time and stacking items that combine into absurd builds. It informs drafts and wave escalation cards.
Cards: `draft_for_synergy`, `wave_escalation_script`, `survivor_elite_interrupts`

### Vampire Survivors
A power fantasy on a timer: automatic weapons, constant level-up choices, scripted escalation, pickups you must walk into, and elites that interrupt the horde. It is the basis of the survivor arena recipe.
Cards: `brute_and_swarm`, `draft_for_synergy`, `survivor_power_curve`, `wave_escalation_script`, `greed_and_pickup_pull`, `survivor_elite_interrupts`

### Brotato
Short waves with shopping and drafting between them, and clear build identities. It reinforces survivor pacing cards.
Cards: `survivor_power_curve`, `wave_escalation_script`, `survivor_elite_interrupts`

### 20 Minutes Till Dawn
A compact survivor loop with a strong upgrade curve over a short session. It reinforces the survivor power curve card.
Cards: `survivor_power_curve`

### Geometry Wars
Twin-stick movement and aiming at their purest, with pickups that draw the player into the swarm. It informs twin-stick spacing and greed cards.
Cards: `greed_and_pickup_pull`, `twin_stick_spacing`

### Hotline Miami
Every encounter is a fast tactical puzzle about sight lines and approach, with instant retries. It informs the snipers-and-cover card.
Cards: `snipers_and_cover`

## Boss games

### Furi
A game that is only boss duels, each with a distinct identity and rhythm. It informs the boss rush recipe's insistence that every boss ask a different question.
Cards: `boss_rush_variety`

### Titan Souls
Single-hit boss encounters where reading the pattern is everything; each boss is a distinct puzzle. It reinforces the boss rush variety card.
Cards: `boss_rush_variety`

### Shadow of the Colossus
Bosses with presence and melancholy; defeating them changes the world and the player's feelings about the act. It informs boss voice, mercy and ending cards.
Cards: `boss_voice_in_three_lines`, `mercy_or_fight`, `ending_world_reacts`

## Story and cosy games

### Undertale
Characters defined by a few lines and a strong verbal style; bosses with personalities; the possibility of mercy; and a world that remembers every choice. Bullet patterns double as characterisation. It informs voice, choice, mercy and boss character cards.
Cards: `boss_voice_in_three_lines`, `bullet_bosses_top_down`, `npcs_change_with_progress`, `quest_chain_that_turns`, `voice_in_few_words`, `choice_with_visible_consequence`, `mercy_or_fight`, `music_mood_plan`

### Oxenfree
Dialogue choices that feel natural and echo later, with a small cast whose relationships change. It informs the visible consequence card.
Cards: `choice_with_visible_consequence`

### Chrono Trigger
Choices and side events that change which ending you see, making a short decision feel weighty. It informs the visible consequence card.
Cards: `choice_with_visible_consequence`

### Night in the Woods
Characters with distinctive, funny, sad voices drawn in a few lines; a hometown that is both start and end of the story. It informs voice and bookend cards.
Cards: `voice_in_few_words`, `bookend_opening_and_ending`

### Journey
A distant mountain as the only goal; colour and music that follow the emotional arc; an ending that transforms the world. It informs landmark, palette, music and ending cards.
Cards: `landmarks_pull_the_player`, `vertical_payoff`, `palette_story_arc`, `music_mood_plan`, `ending_world_reacts`, `bookend_opening_and_ending`, `summit_as_the_goal`

### A Short Hike
A visible summit, gentle traversal, small favours for characters, and collectibles that improve your climbing. No real fail state, yet constant texture. It informs the cosy recipe and errand cards.
Cards: `glide_and_wide_skies`, `relaxed_games_still_have_texture`, `vertical_payoff`, `overworld_density`, `errand_with_a_story`, `collectible_sets`, `summit_as_the_goal`

### Stardew Valley
A town where residents have wants and routines, errands that reveal them, and side activities that feed the main progress. It informs town, errand and side quest cards.
Cards: `relaxed_games_still_have_texture`, `town_with_a_heartbeat`, `errand_with_a_story`, `side_quests_feed_the_main`

### Animal Crossing: New Horizons
Low pressure with constant small goals, and neighbours whose conversations make the place feel inhabited. It informs relaxed texture and town cards.
Cards: `relaxed_games_still_have_texture`, `town_with_a_heartbeat`

### Phoenix Wright: Ace Attorney
Testimony is a statement the player can hold an item against: present the right evidence at the right line and the witness breaks. The satisfaction is the player connecting two things they already hold, and the game only confirms it. Its lesson for us is that a clue should change what a person says.
Cards: `show_the_clue`

### Return of the Obra Dinn
Every deduction is the player's own: the game supplies scenes and clues, and checks a guess only when enough of it is right. Its lesson is that the final decision should be the player's, made from what they found, with wrong answers that cost something.
Cards: `show_the_clue`

### L.A. Noire
Interviews turn on catching a lie with evidence the player found at the scene, and a confrontation without proof goes badly. It shows how questioning becomes play when the suspect's answer depends on what the player brings.
Cards: `show_the_clue`

## Stealth and puzzle

### Mark of the Ninja
Stealth made readable: guards' sight and sound are shown, plans are possible, and being seen is exciting rather than fatal. It informs guard and stealth cards.
Cards: `guard_posts`, `shadows_and_patrols`

### Metal Gear Solid
Patrol routes and sight lines as puzzles, and long-range threats that make cover meaningful. It informs stealth and sniper cards.
Cards: `snipers_and_cover`, `shadows_and_patrols`

### Monaco
Top-down heists where routes around guards and through locked rooms are the play. It reinforces the stealth card.
Cards: `shadows_and_patrols`

### Portal
Puzzles built from very few objects with clear rules, introduced one at a time and then combined, and the same ideas later revisited under pressure. It informs the teach-test-twist, puzzle grammar and pressure cards.
Cards: `teach_test_twist`, `puzzle_room_grammar`, `puzzle_under_pressure`

### Baba Is You
A small set of rules recombined into surprising solutions. It reinforces the puzzle grammar card.
Cards: `puzzle_room_grammar`

### Limbo
Darkness and silhouette carry atmosphere and dread with almost no words. It informs light, dark and atmosphere choices.
Cards: `light_in_the_dark`

### Inside
Puzzles woven into continuous movement, with tension rising as ideas are reused under threat. It reinforces the puzzle-under-pressure card.
Cards: `puzzle_under_pressure`

## Open worlds

These lessons feed the open-world genres (city sandbox, survival sandbox, open adventure; docs/OPENWORLD.md). As everywhere, we take structure and mechanics only: never a city, map, mission, character or look.

### Grand Theft Auto III
A whole city opens one district at a time through a chain of jobs from givers on the map; the first job is a short drive from where you start. A wanted level escalates with every star and is always escapable, rival gangs change who shoots at you, and the finale asks for everything you learned. It is the model for our city sandbox's mission chain, heat and factions.
Cards: `first_mission_next_door`, `story_mission_opens_a_place`, `heat_with_a_way_out`, `vehicles_match_distance`, `rival_gangs_as_a_choice`, `finale_uses_every_system`, `districts_with_identity`

### Red Dead Redemption
Story missions alternate loud set pieces with quiet rides and conversations, each one opening a new part of the map, and the horse makes distance part of the experience. It informs our pacing between chases and our mounts.
Cards: `first_mission_next_door`, `story_mission_opens_a_place`, `rest_between_chases`, `vehicles_match_distance`, `districts_with_identity`

### Sleeping Dogs
Side activities (races, fights, favours) are short, repeatable and pay into things you want to buy, and the police chase gives way to a clear escape. It informs our activities and our wanted level.
Cards: `heat_with_a_way_out`, `activities_pay_into_purchases`, `rival_gangs_as_a_choice`

### Saints Row 2
Activities are the city's playground between story missions, and gang turf makes the choice of ally visible on the map.
Cards: `activities_pay_into_purchases`, `rival_gangs_as_a_choice`

### Mafia
A story told through missions that breathe: a drive across town between two gunfights lets the plot land. It reinforces the quiet-mission card.
Cards: `rest_between_chases`

### Crazy Taxi
Timed fares across a dense city make knowing the streets the skill, and each run pays out at once. It informs timed delivery activities and vehicles that fit the distances.
Cards: `vehicles_match_distance`, `activities_pay_into_purchases`

### Minecraft
Each tool tier mines the next material, the first night teaches shelter and light, and home is wherever you put your bed. It is the root of our survival ladder, home and night cards.
Cards: `first_mission_next_door`, `tool_tier_is_the_key`, `home_is_the_anchor`, `night_pressure_light_answer`

### Terraria
Crafting stations and ore tiers form a ladder whose rungs are also keys to new areas and bosses; each boss is an exam of the gear you built.
Cards: `story_mission_opens_a_place`, `tool_tier_is_the_key`, `finale_uses_every_system`

### Valheim
Biomes are sealed by the tier of your tools, the home base is the anchor of every expedition, and each boss needs what the previous biome gave you.
Cards: `rest_between_chases`, `tool_tier_is_the_key`, `home_is_the_anchor`, `night_pressure_light_answer`, `finale_uses_every_system`

### Don't Starve
Night is a clock you must answer with light, and the base you build is what lets you survive the next day's expedition.
Cards: `home_is_the_anchor`, `night_pressure_light_answer`

## Cross-cutting lessons

**Movement is the first thing a player judges.** Every beloved action game we studied tunes the core verb first and builds levels around it. Our engine owns the tuning (coyote time, buffering, apex hang, dash invulnerability); designs should spend that generosity on interesting challenges, not take it away. Generated games go wrong most often by making the hero slower or the jumps tighter in the name of difficulty.

**Teach, test, twist, retire.** The same four-step shape appears in stage design, enemy introduction, boss phases and puzzles. One idea at a time, isolated before it is combined, used fully and then left behind. Pacing beats exist so that a model can express this order directly.

**Contrast creates memory.** Places differ in palette, lighting, weather, music and mechanic; enemies differ in role; weapons differ in weight; boss phases differ in rhythm. A generated game that feels generic is almost always one where everything is a medium version of the same thing.

**Readable danger, generous recovery.** The hardest games we admire are fair because every attack shows itself, committed attacks leave openings, and failure costs seconds. Density of threats, not raw damage, is the honest difficulty lever. The engine enforces telegraph floors; designs should avoid stacking threats until warnings overlap.

**Tension needs release.** Rest points, towns, shops and quiet rooms before bosses make danger feel dangerous. Every recipe alternates pressure and release beats.

**Rewards should change how you play.** Abilities that open paths and also answer enemies, guns that change how you move, drafts that build toward a style, shops placed where need is felt. A reward that is only a number is the weakest kind.

**Show the goal early.** A locked door seen before its key, a ledge seen before the double jump, a summit visible from the start, a boss door glimpsed at the dungeon entrance. Players love making the connection themselves.

**Characters in few words.** The writing we admire is short: a verbal habit, a want, a surprising detail. Dialogue that changes with progress, and one choice that echoes three times (in a character, in play, in the ending), make a small game feel responsive.

**Endings are felt in the world.** Light returns, weather clears, music swells, a character from the opening reacts. The final line answers the first.

**Mechanics, never content.** Everything above is about how games are built. None of it requires, or permits, reusing another game's names, characters, stories, levels or look.
