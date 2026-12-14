/**
 * Quests, dialogue, choices, economy, atmosphere, endings, and the gentler
 * genres (cosy, collectathon, stealth and puzzle).
 */
import { card, type PatternCard } from "./card";

export const STORY_CARDS: readonly PatternCard[] = [
  /* ---------------------------------------------------------------- quests */
  card({
    id: "show_the_clue",
    title: "Catch a lie by showing what you found",
    learnedFrom: ["Phoenix Wright: Ace Attorney", "Return of the Obra Dinn", "L.A. Noire"],
    genres: ["story_adventure"],
    tags: ["dialogue", "npcs", "choices", "consequences", "story"],
    view: "any",
    principle:
      "A mystery is satisfying when the player catches someone out with their own find: a suspect says one thing, the player finds proof of another, and showing it changes what the suspect says. The click comes from the player connecting the two, not from a toast announcing it.",
    apply:
      "For each suspect: an opening line that states their claim plainly ('I stayed in all night.'); a clue item (`quest` kind) whose description says what it proves and who to show it to ('Shows Holt went out to the boathouse. Show it to Captain Holt.'); in that suspect's conversation, a start whose condition is `has_item` the clue and a `flag` the suspect is caught that is not yet set, leading to a node where they admit the lie and say what really happened, which runs `set_flag` caught. Read the caught flags where they matter: a `choice` stage for the accusation, a `flag` gate on the door the confession opens, or a rule that starts the next lead.",
    avoid:
      "Clues that are only handed over with a `deliver` stage and a toast while the suspect's lines never change, and clue text that says 'show it to' someone who has nothing to say about it.",
  }),
  card({
    id: "errand_with_a_story",
    title: "Errands that reveal people",
    learnedFrom: ["The Legend of Zelda: Link's Awakening", "Stardew Valley", "A Short Hike"],
    genres: ["story_adventure", "cozy_exploration", "top_down_adventure", "collectathon"],
    tags: ["quests", "delivery", "writing", "npcs", "core"],
    view: "any",
    principle:
      "A delivery is a chore when the item is just an item and the recipient just a target. It becomes a story when the thing carried means something to both people, each hand-off reveals a little about someone, and the route takes the player somewhere they have not been.",
    apply:
      "Shape: a `talk` stage with the giver, a `deliver` stage (ref the `quest` item, to the recipient NPC), and a final `talk` back or a reward. Give the item a plain name and a description that says who it is for and where they are, then the weight ('Letter for Fen. Bring it to her bakery in Lowmarsh. It is in her sister's handwriting.'). Place the recipient in a region the player has not visited, behind at least one `ambush`, `puzzle` or `platforming` beat. On delivery, run actions that change something: `give_item` of a key or currency, `set_flag` that alters another NPC's dialogue, or `start_quest` of the next errand. Write stage text as a concrete verb plus a name ('Deliver Fen's letter'), never 'Go to location'.",
    avoid:
      "Collect-ten-of-something errands with no person attached, and deliveries to NPCs standing next to the giver.",
  }),
  card({
    id: "quest_chain_that_turns",
    title: "Main quests that turn halfway",
    learnedFrom: ["The Legend of Zelda: A Link to the Past", "Undertale", "Hollow Knight"],
    genres: ["story_adventure", "top_down_adventure", "action_platformer", "metroidvania_lite", "dungeon_crawler"],
    tags: ["quests", "story", "structure"],
    view: "any",
    principle:
      "A main quest that is exactly what it says from beginning to end is a checklist. One turn in the middle, a discovery that reframes the goal, gives the journey a story shape with a before and after.",
    apply:
      "Write the main quest as four to six stages: `talk` (the ask), `reach` (the first place), a mid-quest discovery stage (`talk` to an unexpected character, `collect` a revealing `quest` item, or `choice`), then `defeat` or `activate` for the climax. Use the discovery stage's then-actions to `set_flag` and `start_quest` of a short side quest, and change the final region's intro or the boss's barks to reflect what was learned. Mirror the turn in the brief's twist field.",
    avoid:
      "Main quests whose stages are only 'reach' objectives, or a twist that changes nothing in play.",
  }),
  card({
    id: "side_quests_feed_the_main",
    title: "Side quests make the main path easier or richer",
    learnedFrom: ["Hollow Knight", "Stardew Valley", "The Legend of Zelda: Breath of the Wild"],
    genres: ["story_adventure", "top_down_adventure", "action_platformer", "metroidvania_lite", "cozy_exploration", "collectathon"],
    tags: ["quests", "rewards", "progression"],
    view: "any",
    principle:
      "Optional quests feel worth doing when their rewards matter where the player is going next: more health before the boss, a key to a shortcut, a line of dialogue that changes the ending.",
    apply:
      "Give each side quest one tangible reward among: `grant_upgrade` (`max_hp` or `damage`), `give_item` of a `weapon` or `consumable`, or a `set_flag` used by a rule that weakens the boss or unlocks an ending line. Start it from dialogue with `start_quest` rather than auto-start. Use `collect` objectives with collectibles placed in `secret` beats so the quest encourages exploration. Cap side quests at two or three in a short game.",
    avoid:
      "Side quests rewarding only currency in games with nothing to buy.",
  }),

  /* -------------------------------------------------------------- dialogue */
  card({
    id: "voice_in_few_words",
    title: "A useful character in three lines",
    learnedFrom: ["Hades", "Undertale", "Celeste", "Night in the Woods"],
    genres: ["story_adventure", "cozy_exploration", "top_down_adventure", "action_platformer", "metroidvania_lite", "dungeon_crawler"],
    tags: ["dialogue", "writing", "character", "npcs", "core"],
    view: "any",
    principle:
      "Players talk to characters to find out what to do. The best characters give that information first and plainly, then add one touch of personality: a verbal habit or a want, in a short clause at the end. Brevity respects the player's time; clarity respects their attention.",
    apply:
      "In each NPC bible, give the voice one concrete habit (a nickname for the hero, a favourite word, short or long sentences) and a want that the player can help or hinder, but never a habit that replaces information (no stammering, trailing off or a catchphrase as a whole line). The first line of every conversation says the ask, the place and the reason with the game's exact names; personality follows in one short clause. Keep nodes under about 140 characters, two to five nodes per conversation, and at most one choice per conversation. Use emotes to carry tone (`smug` for teasing, `worried` for warnings, `thinking` for advice). End a conversation by doing something: `give_item`, `start_quest` or `set_flag` on the last node. Use narrator lines only for physical action or reveal moments, and keep the intro text to three lines or fewer.",
    avoid:
      "Exposition dumps, riddles in place of instructions, characters who all sound alike, and lore that does not touch what the player is doing.",
  }),
  card({
    id: "dialogue_carries_the_hint",
    title: "Let characters carry the hints and the stakes",
    learnedFrom: ["Dark Souls", "Hollow Knight", "Tunic"],
    genres: ["story_adventure", "top_down_adventure", "action_platformer", "metroidvania_lite", "dungeon_crawler"],
    tags: ["dialogue", "onboarding", "writing"],
    view: "any",
    principle:
      "Advice from a character is information and characterisation at once. A tip about the next danger, delivered in someone's voice, makes the danger feel real and the character feel useful.",
    apply:
      "Give each NPC who is not giving a quest or selling something one piece of advice that names a specific enemy tell, a hidden path or a boss weakness and what to do about it, and set a flag on it (`set_flag`). A rule can use that flag later: a `toast` near the relevant spot, or a `boss_phase` rule that shows a `banner` reminding the player. Keep advice concrete ('the boars charge in straight lines').",
    avoid:
      "Vague advice ('be careful out there') that teaches nothing.",
  }),

  /* --------------------------------------------------------------- choices */
  card({
    id: "choice_with_visible_consequence",
    title: "One choice that visibly changes the ending",
    learnedFrom: ["Undertale", "Oxenfree", "Chrono Trigger"],
    genres: ["story_adventure", "top_down_adventure", "cozy_exploration", "action_platformer", "stealth_puzzle"],
    tags: ["choices", "consequences", "endings", "story"],
    view: "any",
    principle:
      "A single meaningful choice that the game remembers is worth more than ten that are forgotten. Players love seeing a decision echo: in another character's words, in the boss fight, in the final line.",
    apply:
      "Put one dialogue choice mid-game that sets one of two flags (`set_flag`). Make it echo three times: an NPC dialogue entry conditioned on the flag, a gameplay effect (a `boss_phase` rule that does `slow_time`, `heal`, or a weaker or extra `spawn_enemy`), and the ending (a rule on `boss_defeated` or `quest_done` with a `flag` condition that runs `win` with a different closing line). Gate a later dialogue choice with a `flag` condition so the earlier decision unlocks a new option.",
    avoid:
      "Choices whose two answers lead to the same next line with no flag, or flags that are set and never read.",
  }),
  card({
    id: "mercy_or_fight",
    title: "The option not to fight",
    learnedFrom: ["Undertale", "Shadow of the Colossus", "Celeste"],
    genres: ["story_adventure", "boss_rush", "cozy_exploration", "top_down_adventure"],
    tags: ["choices", "boss", "story", "endings"],
    view: "any",
    principle:
      "Offering mercy, understanding or a peaceful resolution to an apparent enemy reframes the whole conflict. Even if most players still fight, knowing they could have chosen otherwise gives the ending weight.",
    apply:
      "Before the final boss, add an NPC or the boss's own dialogue (opened with `start_dialogue` via an `enter_landmark` rule) with a choice: a gentle answer that requires a flag earned earlier (a `flag` condition on a quest or kindness), and a defiant one. The gentle path can run `set_flag` and an action chain that ends the game with `win` and a peaceful line, or weakens the boss through a `boss_phase` rule. The defiant path starts the fight as normal.",
    avoid:
      "A mercy option with no requirement and no cost; it makes the rest of the game feel pointless.",
  }),

  /* --------------------------------------------------------------- economy */
  card({
    id: "currency_with_purpose",
    title: "Money that always has somewhere to go",
    learnedFrom: ["The Legend of Zelda: Link's Awakening", "Shovel Knight", "Hades"],
    genres: ["top_down_adventure", "action_platformer", "dungeon_crawler", "roguelite_chambers", "story_adventure", "metroidvania_lite"],
    tags: ["economy", "shop", "rewards"],
    view: "any",
    principle:
      "Currency feels rewarding when the player always has a next purchase in mind. A short, well-priced shop list makes every coin a step toward something wanted.",
    apply:
      "Define one `currency` item and set it in progression. Stock two shops (or one shop that changes stock via a second NPC later) with three tiers: a cheap `heal` consumable, a mid-price `upgrade` item (`max_hp` or `damage`), and an expensive `weapon` item or `ability` item for an optional ability such as `magnet`. Price the mid item at about what the player earns in one region. Sources: enemy drops, `breakable` objects, `treasure` beats, quest rewards with `give_item`.",
    avoid:
      "Currency with no shop, or a shop so expensive the player never buys anything before the end.",
  }),
  card({
    id: "collectible_sets",
    title: "A set to complete, shown on screen",
    learnedFrom: ["Super Mario 64", "Banjo-Kazooie", "Celeste", "A Short Hike"],
    genres: ["collectathon", "cozy_exploration", "action_platformer", "metroidvania_lite", "precision_platformer"],
    tags: ["collectibles", "rewards", "exploration"],
    view: "any",
    principle:
      "A counted set gives exploration a scoreboard. Each find is a small win, and the visible total quietly invites one more look around.",
    apply:
      "Create one `collectible` item with a name tied to the world ('Ember Shard'). Place five to twelve of them: in `secret` beats, at the end of optional `platforming` routes, as `breakable` drops, and as quest rewards. Give a side quest with a `collect` objective for most of them, rewarding a `grant_upgrade` or a special ending line. Collectathons can gate later regions with an `items` gate.",
    avoid:
      "Dozens of collectibles with no reward for finding them, or so few that the counter feels pointless.",
  }),

  /* ------------------------------------------------------------ atmosphere */
  card({
    id: "palette_story_arc",
    title: "The colour script tells the story",
    learnedFrom: ["Journey", "Ori and the Blind Forest", "Hollow Knight"],
    genres: ["story_adventure", "action_platformer", "metroidvania_lite", "top_down_adventure", "cozy_exploration", "dungeon_crawler", "precision_platformer"],
    tags: ["atmosphere", "palette", "lighting", "story"],
    view: "any",
    principle:
      "Colour across a game can follow emotion: warm safety, cold isolation, burning climax, gentle resolution. Players feel this arc even if they never notice it, and it makes a short game feel like a complete story.",
    apply:
      "Pick region palettes as an arc. Hopeful start: verdant_dawn, sunny_meadow or golden_hour with lighting `day`. Mystery: misty_morning, deep_cave or crystal_glow with `dusk` or `dark`. Danger: ember_dusk, lava_core, haunted_violet or storm_teal with `night` or `eerie`. Resolution: after the final boss, a `boss_defeated` rule with `set_lighting` to `dusk` or `day` and `set_weather` to `petals`, `fireflies` or `none`. Choose one treatment for the whole game: `painted` by default, `pixel` for retro prompts, `silhouette` or `noir` for moody ones, `dream` for gentle ones, `neon` for sci-fi.",
    avoid:
      "Random palettes per region with no progression, or a dark palette in the tutorial region.",
  }),
  card({
    id: "music_mood_plan",
    title: "Music and weather as pacing tools",
    learnedFrom: ["Journey", "Hollow Knight", "Undertale"],
    genres: ["story_adventure", "action_platformer", "top_down_adventure", "metroidvania_lite", "dungeon_crawler", "cozy_exploration", "boss_rush"],
    tags: ["atmosphere", "music", "weather", "pacing"],
    view: "any",
    principle:
      "Changing music and weather at the right moment tells the player how to feel: a hush before danger, a swell at the summit, rain clearing after a victory. These changes cost nothing and land harder than any text.",
    apply:
      "Set the four music slots with contrast: title `melancholy`, `mysterious` or `cozy`; explore `adventurous`, `serene` or `playful`; combat `tense` or `frantic`; boss `epic`. Use `set_music` in `enter_region` rules for regions with a different mood (`eerie` in a crypt, `mechanical` in a factory, `cozy` in a town). Use weather as an event: `set_weather` to `storm` when a boss appears or a timer runs low, then to `none` or `petals` on victory. Tie weather to region identity (`snow` on mountains, `spores` in caves, `embers` near volcanoes).",
    avoid:
      "Epic music in exploration (it exhausts) or the same weather in every region.",
  }),

  /* ---------------------------------------------------------------- endings */
  card({
    id: "ending_world_reacts",
    title: "The world visibly changes when you win",
    learnedFrom: ["Celeste", "Shadow of the Colossus", "Journey", "Ori and the Blind Forest"],
    genres: ["story_adventure", "action_platformer", "top_down_adventure", "metroidvania_lite", "cozy_exploration", "dungeon_crawler", "collectathon"],
    tags: ["endings", "atmosphere", "story", "core"],
    view: "any",
    principle:
      "An ending lands when the player sees the result of their effort: the light comes back, the storm clears, characters celebrate. A one-line victory message after a boss is a missed opportunity.",
    apply:
      "On `boss_defeated`, run `slow_time` (n 1.5), `set_flag`, `set_weather` and `set_lighting` changes, and a `banner`. Then let the player walk to a final `landmark` beat and `activate` an `altar` or `torch` object, with an `interact` rule that runs `shake`, `set_music` to `triumphant` and `win` with a closing line that echoes the intro text. Update key NPC dialogues with an after-victory entry point. Win text should name what changed, not just 'You win'.",
    avoid:
      "The game ending the instant the boss dies with no reaction from the world.",
  }),
  card({
    id: "bookend_opening_and_ending",
    title: "End where you began, changed",
    learnedFrom: ["Journey", "Celeste", "Night in the Woods"],
    genres: ["story_adventure", "cozy_exploration", "top_down_adventure", "action_platformer"],
    tags: ["endings", "writing", "structure", "story"],
    view: "any",
    principle:
      "Returning to the opening place or line at the end lets the player measure the journey. The same village at dawn instead of dusk, the same character now smiling: bookends make a short game feel whole.",
    apply:
      "Write intro text that states the goal and the first step plainly, with one last line of stakes ('The beacon has stood dark for nine nights.'), and win text that names what the player changed. If the game starts in a `top_town` or hub, end the main quest with a `reach` or `talk` stage back there after the boss, with a `teleport` action on boss defeat if travel would be long. Give the starting NPC an after-victory dialogue entry with emote `happy`.",
    avoid:
      "An ending that never refers back to the opening premise.",
  }),

  /* ------------------------------------------------------ cosy, collectathon */
  card({
    id: "summit_as_the_goal",
    title: "A visible goal and freedom in how to reach it",
    learnedFrom: ["A Short Hike", "Journey", "Celeste"],
    genres: ["cozy_exploration", "story_adventure", "collectathon"],
    tags: ["cozy", "structure", "exploration", "navigation"],
    view: "any",
    principle:
      "A gentle game needs a simple pull: get to the top, reach the lighthouse, visit the far island. With the destination clear, everything else (helping people, collecting, wandering) becomes a pleasant detour the player chooses.",
    apply:
      "Make the win a `reach` or `activate` at a final `landmark`. Gate the final region with an `items` gate on a `collectible` (for example feathers that improve climbing) collected from quests and `secret` beats. In side view grant `glide` or `double_jump` as upgrades along the way; in top view grant `swim` or `sprint`. Use regions with `npc`, `secret`, `treasure`, `landmark` and gentle `platforming` or `puzzle` beats, music `serene` or `cozy`, weapon kind `none`, meta difficulty 'relaxed'.",
    avoid:
      "A cosy game with no destination, where the player is unsure what to do next.",
  }),
  card({
    id: "breadcrumb_trails",
    title: "Trails of pickups that teach the route",
    learnedFrom: ["Super Mario 64", "Banjo-Kazooie", "Spyro the Dragon", "Donkey Kong Country"],
    genres: ["collectathon", "action_platformer", "cozy_exploration", "precision_platformer"],
    tags: ["collectibles", "navigation", "onboarding", "game_feel"],
    view: "any",
    principle:
      "A line of small pickups is a whispered suggestion: go this way, jump here. It guides without words and turns traversal into a pleasant pecking rhythm, and a trail that leads off the main path invites a detour.",
    apply:
      "Use a low-value `currency` or `collectible` item as trail pickups, with the `magnet` ability or `pickup_range` upgrade available later for satisfying sweeps. Lead trails along `platforming` arcs, up `vertical` sections (side), and toward `secret` beats. End each optional trail with a `treasure`. Choose sfx kit `soft` or `chiptune` and music `playful`.",
    avoid:
      "Trails that lead into hazards without warning, or so many pickups the screen is cluttered.",
  }),

  /* --------------------------------------------------------- stealth, puzzle */
  card({
    id: "shadows_and_patrols",
    title: "Sneaking past is its own victory",
    learnedFrom: ["Mark of the Ninja", "Metal Gear Solid", "Monaco"],
    genres: ["stealth_puzzle", "story_adventure", "top_down_adventure"],
    tags: ["stealth", "tension", "lighting", "level_design"],
    view: "any",
    principle:
      "Stealth is about information: the player sees the guard's zone, plans a path and executes it. Success feels clever because it was a plan, and being spotted is exciting because there is still a way out.",
    apply:
      "Use weapon kind `none` or a weak `melee_swing`, with `dash` (and `sprint` in top view) to escape. Populate with `guard` enemies (which hold a post and return), `turret` and `laser_gate` objects as rhythmic sentries, and `sniper` with a visible laser sight as a long watcher. Use lighting `night` or `dark`, the `light` ability as a double-edged tool, and `maze` (top) or `vertical` (side) beats for routes around guards. Objectives favour `collect` and `reach` over `defeat`. A `player_hp_below` rule can trigger a `hint` about hiding.",
    avoid:
      "Calling it stealth while requiring the player to defeat every guard, or guards that chase across the whole map.",
  }),
  card({
    id: "puzzle_under_pressure",
    title: "Puzzles with a heartbeat",
    learnedFrom: ["Portal", "The Legend of Zelda: Link's Awakening", "Inside"],
    genres: ["stealth_puzzle", "dungeon_crawler", "top_down_adventure", "action_platformer"],
    tags: ["puzzle", "tension", "pacing"],
    view: "any",
    principle:
      "A puzzle solved calmly, then the same idea under a little pressure, gives the satisfaction of thinking and the thrill of acting. The pressure must arrive only after the idea is understood.",
    apply:
      "Pair a calm `puzzle` beat with a later one that adds pressure: a `defend` objective while plates are held, a `laser_gate` cycling nearby, a few `walker` enemies, or a `timer` rule that does `spawn_enemy` every n seconds until the door opens. Use flag gates on doors so solutions are reliable. Follow with `rest` and a `treasure`.",
    avoid:
      "Adding enemies or timers to a puzzle the player sees for the first time.",
  }),
];
