/**
 * Boss design: phases, telegraph and recovery rhythm, arenas, character.
 */
import { card, type PatternCard } from "./card";

export const BOSS_CARDS: readonly PatternCard[] = [
  card({
    id: "boss_three_act_phases",
    title: "Phases that teach, remix and then demand",
    learnedFrom: ["Hollow Knight", "Cuphead", "Hades"],
    genres: ["action_platformer", "top_down_adventure", "boss_rush", "dungeon_crawler", "metroidvania_lite", "roguelite_chambers", "run_and_gun", "twin_stick_shooter"],
    tags: ["boss", "phases", "pacing", "core"],
    view: "any",
    principle:
      "A memorable boss is a short story in three acts. The first phase shows two or three attacks slowly enough to learn. The second keeps one of them, adds new ones and changes the rhythm. The last phase combines everything at a higher tempo. The player feels mastery because the final exam only uses material they were taught.",
    apply:
      "Phase 1 (until 66): two or three attacks at speed tier 2, one close (`sweep_melee`, `charge` or `slam`) and one ranged (`fan` or `aimed_burst`). Phase 2 (until 33): keep one phase 1 attack at speed 3, add a space-control attack (`rain`, `ring`, `spikes` or `laser_sweep`) and an add wave (`summon` with a weak minion). Phase 3 (until 0): the two best-read attacks at speed 4 plus one new climax attack (`dash_combo`, `wall` or `spiral`) and optionally `enrage`. Give each phase a bark that shows the boss's mood shifting. Two-phase bosses compress acts one and two. Keep `enrage` for the final phase only and make that phase short (the last 25 to 33 percent of health); leave it out on relaxed difficulty. Use `summon` at most once per phase, with a minion of toughness 1 (`swarm`, `walker`, `flyer` or `chaser`), never a ranged minion alongside ranged boss attacks.",
    avoid:
      "Using six unrelated attacks in phase one, a final phase made of entirely new attacks the player has never seen, enrage stretched over half the fight, or tough adds that turn the duel into a crowd fight.",
  }),
  card({
    id: "boss_exams_the_region",
    title: "The boss is the final exam of its region",
    learnedFrom: ["The Legend of Zelda: A Link to the Past", "Mega Man 2", "Hollow Knight"],
    genres: ["top_down_adventure", "dungeon_crawler", "metroidvania_lite", "action_platformer"],
    tags: ["boss", "gating", "abilities", "teach_test_twist"],
    view: "any",
    principle:
      "Bosses feel designed, not arbitrary, when they test exactly what the region taught: the new ability, the hazard type, the enemy that came before. Winning then confirms the player learned the region rather than just survived it.",
    apply:
      "If the region granted `dash`, include `charge`, `dash_combo` or `wall` patterns that are dodged by dashing. If it granted `double_jump` or `wall_jump` (side), include `slam` shockwaves and `spikes` to jump over. If the region's hazard was flames or lasers, use `laser_sweep` and `rain`. If its signature enemy was a `spawner` or `healer`, use `summon` or `shield_phase` with that enemy as the minion. Put the boss's key ability or weapon in a `treasure` beat of the same region, so the exam and the lesson share a home.",
    avoid:
      "A boss whose patterns have nothing to do with the region, or one that requires an ability the player gets later.",
  }),
  card({
    id: "commit_and_punish_windows",
    title: "Big attacks leave big openings",
    learnedFrom: ["Dark Souls", "Hollow Knight", "Mega Man X"],
    genres: ["boss_rush", "action_platformer", "top_down_adventure", "dungeon_crawler", "metroidvania_lite"],
    tags: ["boss", "combat", "telegraph", "rhythm"],
    view: "any",
    principle:
      "The rhythm of a good boss alternates threat and opportunity. Heavy, committed attacks earn a long recovery that invites the player to strike, while quick attacks keep them alert. Pairing the two makes the fight feel like a conversation.",
    apply:
      "In every phase, include at least one high-commitment attack with a natural opening: `slam`, `leap`, `charge` or `sweep_melee` at power 3 to 4 and speed 2 to 3. Pair it with one pressure attack that has no opening but low power: `aimed_burst`, `fan` or `ring` at power 2. Use `stalk` or `patrol` movement so the boss comes into reach between attacks. Avoid `flee` movement with only ranged attacks; there is nothing to punish.",
    avoid:
      "A phase made only of quick ranged volleys; the player never gets a clear moment to attack and the fight drags.",
  }),
  card({
    id: "movement_shapes_the_arena",
    title: "Choose boss movement to suit its attacks",
    learnedFrom: ["Cuphead", "Enter the Gungeon", "Hyper Light Drifter"],
    genres: ["boss_rush", "top_down_adventure", "twin_stick_shooter", "action_platformer", "run_and_gun", "roguelite_chambers"],
    tags: ["boss", "arena", "level_design"],
    view: "any",
    principle:
      "How a boss moves decides how the arena feels. A stationary giant makes the space around it the puzzle; a stalker makes distance the resource; an orbiting boss makes the centre the safe zone. Matching movement to attacks produces a coherent fight instead of a pile of patterns.",
    apply:
      "`stationary`: pair with `spiral`, `ring`, `laser_sweep`, `rain` and `summon`; the arena is a bullet-dodging field. `stalk`: pair with `sweep_melee`, `slam`, `charge`, `aimed_burst`; a duel. `hover`: pair with `fan`, `rain`, `bomb_lob`, `leap`; good for flying bosses in side view. `orbit`: pair with `wall`, `charge`, `ring`; the player holds the middle. `patrol`: pair with `spikes`, `dash_combo`, `fan`. `flee`: pair with `aimed_burst`, `summon`, `bomb_lob`, and always include `shield_phase` or a `charge` to bring it back into reach.",
    avoid:
      "A `stationary` boss with only melee attacks, or a `flee` boss in a small arena with no way to corner it.",
  }),
  card({
    id: "shield_phase_breather",
    title: "A shield phase is an intermission with a job",
    learnedFrom: ["The Legend of Zelda: Link's Awakening", "Cuphead", "Hades"],
    genres: ["top_down_adventure", "dungeon_crawler", "boss_rush", "twin_stick_shooter", "action_platformer"],
    tags: ["boss", "phases", "pacing"],
    view: "any",
    principle:
      "A short phase where the boss is invulnerable and the player hunts pylons or minions changes the rhythm and gives a breather from pure dodging. It feels good because the task is clear and the payoff, the shield breaking, is dramatic.",
    apply:
      "Put `shield_phase` in the middle phase only, with a weak minion (toughness 1 to 2). Keep one low-pressure attack alongside it (`ring` at speed 2 or `rain` at power 2) so it is not a free pause. Use a `boss_phase` rule on the next phase to `shake` the camera (n 3) and show a `banner` so the shield breaking lands as an event.",
    avoid:
      "Shield phases in every phase, or a shield phase whose minions are tougher than the boss's normal attacks.",
  }),
  card({
    id: "boss_voice_in_three_lines",
    title: "A boss with a voice is a character, not a health bar",
    learnedFrom: ["Undertale", "Hades", "Shadow of the Colossus"],
    genres: ["story_adventure", "action_platformer", "top_down_adventure", "boss_rush", "dungeon_crawler", "metroidvania_lite"],
    tags: ["boss", "writing", "character", "story"],
    view: "any",
    principle:
      "An intro line, a bark per phase and a defeat line are enough to give a boss motive and change. If each line shifts the mood (confident, then rattled, then desperate or sorrowful) the fight tells a story the player remembers.",
    apply:
      "Write the boss title as an epithet that hints at its role. Intro: one line in the boss's voice, addressed to the hero. Phase barks: phase 1 confident, phase 2 cracking, phase 3 raw, and at least one bark that tells the player how to avoid an attack in plain words ('My hammer shakes the ground. Jump when I raise it!'). Defeat: a line that says what changed. Add a `boss_defeated` rule with `slow_time` (n 1.5), a `set_weather` or `set_lighting` change, and a `banner` or `toast` so the world reacts.",
    avoid:
      "Barks that are generic threats ('You will die!') or riddles, and a defeat line that says nothing new.",
  }),
  card({
    id: "miniboss_preview",
    title: "A miniboss previews the boss's language",
    learnedFrom: ["Hollow Knight", "Dark Souls", "Mega Man X"],
    genres: ["action_platformer", "metroidvania_lite", "top_down_adventure", "dungeon_crawler", "run_and_gun"],
    tags: ["boss", "pacing", "teach_test_twist"],
    view: "any",
    principle:
      "A tough single enemy midway through a region rehearses the skills the boss will demand. When the boss later uses a bigger version of the same tell, the player recognises it and feels prepared.",
    apply:
      "Place a `miniboss` beat in the middle of the region before the boss. Use the archetype whose tell matches the boss's key attack: a `charger` before a boss with `charge` or `dash_combo`, a `brute` before `slam`, a `lobber` before `rain` or `bomb_lob`, a `teleporter` before `teleport_strike`. Give the miniboss toughness 4 and a reward drop. Follow it with `rest`.",
    avoid:
      "A miniboss that teaches the opposite habit from the boss (for example, rewarding standing still when the boss punishes it).",
  }),
  card({
    id: "side_boss_asks_jump_questions",
    title: "Side-view bosses ask jump and dash questions",
    learnedFrom: ["Cuphead", "Mega Man 2", "Shovel Knight"],
    genres: ["action_platformer", "boss_rush", "run_and_gun", "metroidvania_lite", "precision_platformer"],
    tags: ["boss", "platforming", "telegraph"],
    view: "side",
    principle:
      "In a side-view arena the player's tools are jump, dash and position on a line. The best bosses use attacks whose answers are exactly those: jump the ground wave, dash through the charge, stand between the falling hazards.",
    apply:
      "Use a `side_arena` region with `rest` then `boss`. Answerable by jumping: `slam` (shockwaves), `spikes`, low `wall`. Answerable by dashing: `charge`, `dash_combo`, `sweep_melee`. Answerable by positioning: `rain`, `leap`, `laser_sweep`. Each phase should have one of each answer type. Give the player `double_jump` or `dash` before this fight. Flying bosses (`hover`) should still drop into reach with `leap` or `slam`.",
    avoid:
      "A side-view boss that mostly uses `spiral` and `ring`; dense radial patterns are hard to dodge on a single plane and feel unfair.",
  }),
  card({
    id: "bullet_bosses_top_down",
    title: "Top-down bosses paint the floor with patterns",
    learnedFrom: ["Enter the Gungeon", "Undertale", "Nuclear Throne"],
    genres: ["twin_stick_shooter", "top_down_adventure", "roguelite_chambers", "boss_rush", "dungeon_crawler"],
    tags: ["boss", "bullet_patterns", "twin_stick"],
    view: "top",
    principle:
      "Projectile patterns in top view become readable shapes: a ring with a moving gap, a wall with an opening, a spiral to orbit. The pleasure is finding the safe path through a beautiful pattern while still shooting back.",
    apply:
      "Use `hover` or `stationary` movement. Phase 1: `fan` and `aimed_burst` at speed 2. Phase 2: `ring` and `wall` at speed 3, plus `summon` of a `flyer`. Phase 3: `spiral` with `aimed_burst` at speed 3 to 4, optionally `laser_sweep`. Keep pattern power at 2 to 3; density, not damage, is the challenge. Give the player `twin_stick` aim and `dash`.",
    avoid:
      "Stacking `spiral`, `ring` and `wall` in the same phase at high speed; the gaps close and dodging becomes luck.",
  }),
  card({
    id: "boss_rush_variety",
    title: "Every boss in a rush asks a different question",
    learnedFrom: ["Cuphead", "Furi", "Titan Souls"],
    genres: ["boss_rush"],
    tags: ["boss", "structure", "variety", "core"],
    view: "any",
    principle:
      "A boss rush works when each fight has a distinct identity: a duelist, a bullet artist, a giant, a swarm commander. The player gets the joy of learning several entirely different dances in one short game.",
    apply:
      "Plan three to five bosses, each with a signature question. Duelist: `stalk` with `sweep_melee`, `dash_combo`, `teleport_strike`. Bullet artist: `stationary` or `hover` with `ring`, `spiral`, `wall`. Giant: `stationary` or `stalk` with `slam`, `spikes`, `rain`. Commander: `flee` or `patrol` with `summon`, `shield_phase`, `aimed_burst`. Finale: two phases that remix one signature attack from each earlier boss, then `enrage`. Use one arena region per boss (`side_arena` or `top_arena`) with `rest` then `boss`, connected with boss gates, and grant an upgrade after each win.",
    avoid:
      "Several bosses that all `stalk` and `sweep_melee`; the rush becomes one fight repeated.",
  }),
  card({
    id: "final_boss_callbacks",
    title: "The final boss calls back to the whole journey",
    learnedFrom: ["The Legend of Zelda: A Link to the Past", "Hollow Knight", "Celeste"],
    genres: ["action_platformer", "top_down_adventure", "metroidvania_lite", "story_adventure", "dungeon_crawler"],
    tags: ["boss", "endings", "structure"],
    view: "any",
    principle:
      "A finale that uses every ability and echoes every region feels like the culmination of the whole game. Players love realising they are now using all their tools together in one fight.",
    apply:
      "Give the final boss one attack per earlier region, matched to that region's lesson (its signature hazard, its signature enemy as a `summon` minion, the ability that region granted as the dodge). Order them so phase 1 recalls region one and the final phase blends everything. Change the final arena's lighting and weather to bookend the opening region. A rule on `boss_phase` for the last phase can `set_music` to `epic` or `triumphant` to mark the turn.",
    avoid:
      "A final boss that ignores the abilities the player spent the game collecting.",
  }),
];
