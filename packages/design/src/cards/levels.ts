/**
 * Level pacing, secrets, metroidvania gating, dungeon structure, overworlds
 * and towns.
 */
import { card, type PatternCard } from "./card";

export const LEVEL_CARDS: readonly PatternCard[] = [
  /* ---------------------------------------------------------------- pacing */
  card({
    id: "teach_test_twist",
    title: "Teach, test, twist, then let it go",
    learnedFrom: ["Super Mario 3D World", "Portal", "Celeste"],
    genres: ["action_platformer", "precision_platformer", "metroidvania_lite", "top_down_adventure", "dungeon_crawler", "stealth_puzzle", "collectathon"],
    tags: ["pacing", "level_design", "teach_test_twist", "core"],
    view: "any",
    principle:
      "Introduce an idea where failure is cheap, test it where failure matters, twist it by combining it with something else, and move on before it grows stale. This four-step shape is the backbone of most beloved level design, and it lets a player feel themselves learning.",
    apply:
      "Order beats within a region in that shape. Side example for `dash`: `intro`, `teach` (ref `dash`), `platforming`, `hazards`, `rest`, `gauntlet`, `secret`, `exit`. Top example for a push-block idea: `intro`, `puzzle`, `combat_room`, `puzzle` (harder), `treasure`, `key_door`, `exit`. The twist step should combine the new idea with an enemy or hazard introduced earlier. End the region before repeating the same beat a third time.",
    avoid:
      "Putting the hardest use of a mechanic first, or never twisting it so the third use plays exactly like the first.",
  }),
  card({
    id: "tension_and_release",
    title: "Tension needs release to be felt",
    learnedFrom: ["Resident Evil 4", "Dark Souls", "Hollow Knight"],
    genres: ["action_platformer", "top_down_adventure", "dungeon_crawler", "metroidvania_lite", "story_adventure", "stealth_puzzle"],
    tags: ["pacing", "tension", "rest", "atmosphere", "core"],
    view: "any",
    principle:
      "Danger only feels dangerous against a background of safety. Rest points, quiet rooms and friendly faces make the next fight hit harder, and give the player a moment to feel proud of what they just survived.",
    apply:
      "Alternate pressure and release beats. Pressure: `gauntlet`, `combat_room`, `ambush`, `hazards`, `waves`, `miniboss`. Release: `rest`, `npc`, `shop`, `treasure`, `landmark`, `secret`. Aim for a release after every two pressure beats, and always a `rest` before `boss`. Use a `campfire` object or a `checkpoint` as the release set piece, and on `enter_region` for a safe area switch music with `set_music` to `cozy` or `serene`. Before a boss, build a quiet antechamber: a `landmark` beat with an ominous tag ('great doors scored with claw marks'), then `rest`, then `boss`, with an `enter_landmark` rule that shows a short `banner` naming who waits ahead ('The Rime Warden waits beyond these doors.') and sets music to `eerie` or `mysterious`.",
    avoid:
      "A region that is all pressure (exhausting) or all release (aimless).",
  }),
  card({
    id: "secrets_reward_curiosity",
    title: "Secrets reward the player for looking",
    learnedFrom: ["Super Metroid", "Celeste", "Shovel Knight", "Tunic"],
    genres: ["action_platformer", "metroidvania_lite", "top_down_adventure", "collectathon", "precision_platformer", "cozy_exploration", "dungeon_crawler"],
    tags: ["secrets", "exploration", "rewards"],
    view: "any",
    principle:
      "A hidden nook says 'the designer expected you to be curious and was waiting for you'. Secrets make the world feel deeper than its critical path and reward the players who like to poke at walls.",
    apply:
      "Put one `secret` beat in every region of an exploration game and at least one in every other game. Fill secrets with things that matter: a `collectible` toward a counted total, a `heal` upgrade, currency, or a `breakable` hiding an `upgrade` item. In side view place secrets just after a skill moment (`platforming` or `vertical`) so the reward follows the challenge. In top view hide them in `maze` beats. Hide a `chest` with the hidden flag set and `reveal` it with a rule on a `switch` for a two-step secret.",
    avoid:
      "Secrets that contain nothing useful, or a critical item hidden in a secret so the player can miss the main path.",
  }),
  card({
    id: "landmarks_pull_the_player",
    title: "Landmarks visible from afar pull the player forward",
    learnedFrom: ["The Legend of Zelda: Breath of the Wild", "Journey", "Dark Souls"],
    genres: ["top_down_adventure", "cozy_exploration", "story_adventure", "collectathon", "metroidvania_lite"],
    tags: ["navigation", "exploration", "level_design", "atmosphere"],
    view: "any",
    principle:
      "A striking landmark is a goal the player sets for themselves. 'I want to go there' is the strongest motivation in exploration games, stronger than any quest marker, and it gives each region a memorable centrepiece.",
    apply:
      "Give every region one or two named landmarks with vivid tags ('ruined watchtower with a burning lamp'), and add a `landmark` beat for the main one near the end of the region. Make quests point at landmarks with `reach` objectives. Use an `enter_landmark` rule to reward arrival: a `banner`, a `set_weather` change, a `toast` with a line of lore, or a `reveal` of a hidden chest. In a game with several regions, give the final region's landmark a tag that can be described from the first region.",
    avoid:
      "Generic landmarks ('a rock', 'a tree') and landmarks that do nothing when reached.",
  }),
  card({
    id: "region_identity",
    title: "Every region has its own colour, sound and question",
    learnedFrom: ["Hollow Knight", "Ori and the Blind Forest", "Super Mario Bros. 3"],
    genres: ["action_platformer", "metroidvania_lite", "top_down_adventure", "dungeon_crawler", "story_adventure", "collectathon", "precision_platformer"],
    tags: ["atmosphere", "level_design", "variety", "core"],
    view: "any",
    principle:
      "Players remember places by contrast: the bright meadow, the dark cave, the burning tower. When biome, palette, lighting, weather, music and mechanic all shift together, a short game feels like a journey through several worlds.",
    apply:
      "Never repeat a biome or palette in consecutive regions. Contrast lighting from region to region (`day` then `dusk` then `dark` then `night`). Give each region a distinct weather (`leaves`, `snow`, `embers`, `spores`, `fog`). Pair each with a headline mechanic and enemy element. Example arc: `forest` with `day` and `leaves`, then `cave` with `dark` and `dust`, then `volcano` with `night` and `embers`. Use `enter_region` rules with `set_music` for regions whose mood differs from the default explore track.",
    avoid:
      "Three regions in similar biomes and lighting; the game blurs into one long level.",
  }),
  card({
    id: "beats_per_region_size",
    title: "Size the beat list to the region",
    learnedFrom: ["Super Mario Bros. 3", "Spelunky", "Hollow Knight"],
    genres: ["action_platformer", "top_down_adventure", "dungeon_crawler", "metroidvania_lite", "precision_platformer", "run_and_gun", "story_adventure"],
    tags: ["pacing", "level_design", "structure"],
    view: "any",
    principle:
      "Short regions should be dense and long regions should breathe. A beat list that matches the region's size and the game's intended length avoids both padded corridors and cramped piles of events.",
    apply:
      "Size S: four to six beats (an arena, a town, a boss summit). Size M: seven to ten beats. Size L: ten to fourteen beats with at least two `rest` and one `landmark`. Total minutes guide region count: up to 8 minutes, two or three regions; 10 to 15 minutes, three or four; 20 minutes or more, five to seven. Always start with `intro` and end with `exit`, `boss` or a final `landmark`.",
    avoid:
      "Sixteen beats in a size S region, or a size L region with five beats.",
  }),
  card({
    id: "risky_shortcut_choice",
    title: "Forks between safe and greedy",
    learnedFrom: ["Hades", "Spelunky", "Slay the Spire"],
    genres: ["roguelite_chambers", "top_down_adventure", "dungeon_crawler", "story_adventure"],
    tags: ["choices", "risk_reward", "pacing"],
    view: "top",
    principle:
      "A fork where one route is safer and one route is richer turns pacing into a decision the player owns. Even a small choice gives a sense of authorship over the run.",
    apply:
      "Use the `choice` beat in `top_chambers` and `top_dungeon` regions. Follow the fork with contrasting rewards: one branch a `treasure` with a healing item, the other a `miniboss` with an `upgrade` item drop. In dungeons, put one branch's reward behind a `key_door` so the choice is also about keys. A `chance` condition in a rule on `enemy_defeated` can add surprise loot on the risky side.",
    avoid:
      "Forks with identical rewards on both sides.",
  }),
  card({
    id: "vertical_payoff",
    title: "Climbs end with a view",
    learnedFrom: ["Celeste", "A Short Hike", "Journey"],
    genres: ["action_platformer", "precision_platformer", "cozy_exploration", "story_adventure", "collectathon"],
    tags: ["pacing", "atmosphere", "vertical", "endings"],
    view: "side",
    principle:
      "A vertical region tells a story of ascent: each screen is higher, harder and colder, and reaching the top is a reward in itself. The final view, with music swelling and weather changing, is one of the strongest emotional beats a platformer can deliver.",
    apply:
      "Use a `side_vertical` region with difficulty rising inside it: `intro`, `vertical`, `hazards`, `rest`, `vertical`, `moving_platforms`, `rest`, `landmark` (the summit). Use `mountain`, `snow` or `sky_islands` biomes, lighting `dusk` or `night`, weather `snow` that turns to `none` at the top via an `enter_landmark` rule using `set_weather`, and `set_music` to `triumphant` or `serene`.",
    avoid:
      "A climb that ends in a corridor; the summit should open up.",
  }),

  /* ---------------------------------------------------------------- gating */
  card({
    id: "see_the_gate_before_the_key",
    title: "Show the locked path long before opening it",
    learnedFrom: ["Super Metroid", "Hollow Knight", "Castlevania: Symphony of the Night"],
    genres: ["metroidvania_lite", "top_down_adventure", "dungeon_crawler", "collectathon"],
    tags: ["gating", "backtracking", "exploration", "abilities", "core"],
    view: "any",
    principle:
      "A ledge too high, a gap too wide, a wall that looks breakable: when the player sees an obstacle they cannot pass, they file it away. Returning with the right ability and finally passing it is one of the deepest pleasures in games, because the player made the connection themselves.",
    apply:
      "In `side_hub` or `top_overworld` regions, connect a side branch with an ability gate on an ability granted later (`double_jump`, `ground_pound`, `swim`, `light`). Place the ability in a different region's `treasure` or `miniboss` beat. After granting, use an `item_collected` rule with a `toast` that nudges memory ('Those high ledges by the old mill look reachable now.'). Put a `secret` with a strong reward (an `upgrade` item) behind the gate.",
    avoid:
      "Gates that the player only sees after getting the key, or gates with nothing worthwhile behind them.",
  }),
  card({
    id: "hub_and_spokes",
    title: "A hub that the world returns to",
    learnedFrom: ["Hollow Knight", "Dark Souls", "Super Mario 64"],
    genres: ["metroidvania_lite", "top_down_adventure", "collectathon", "story_adventure"],
    tags: ["structure", "gating", "backtracking", "navigation"],
    view: "any",
    principle:
      "A central hub with branches to themed areas gives the player a mental map and a sense of home. Each return to the hub shows progress: new doors open, characters change, and shortcuts make travel quicker.",
    apply:
      "Make the start region a hub (`side_hub` in side view, `top_town` or `top_overworld` in top view) with connections to three spokes. Gate spoke two with an ability from spoke one, spoke three with an ability from spoke two, and the finale with a `items` gate needing n of a quest item collected from each spoke. Give hub NPCs dialogue entry points conditioned on flags set in each spoke, so the hub reacts.",
    avoid:
      "A hub with all spokes open from the start and no gates; the structure gives no direction.",
  }),
  card({
    id: "shortcuts_unlock_backwards",
    title: "Shortcuts open from the far side",
    learnedFrom: ["Dark Souls", "Hollow Knight", "The Legend of Zelda: Link's Awakening"],
    genres: ["metroidvania_lite", "dungeon_crawler", "top_down_adventure", "action_platformer"],
    tags: ["backtracking", "level_design", "gating", "rewards"],
    view: "any",
    principle:
      "A door that can only be opened from the other side rewards the player for pushing deep: they emerge next to the hub or a rest point and realise the world loops. It saves backtracking time and produces a memorable 'oh, it is here' moment.",
    apply:
      "Place a `door` object near the region start with a flag gate. Late in the region, put a `switch` object (setting that flag) after the hardest beat. Add a rule on `flag_set` that does `open` on the door and shows a `toast`. Combine with a `rest` near the door so the loop ends somewhere safe. In side view, ladders (`ladder` objects) dropping back to the start serve the same purpose.",
    avoid:
      "Shortcuts that open before the hard part, or ones that lead to nowhere useful.",
  }),
  card({
    id: "ability_is_also_a_weapon",
    title: "Traversal abilities that also fight",
    learnedFrom: ["Hollow Knight", "Super Metroid", "Ori and the Blind Forest"],
    genres: ["metroidvania_lite", "action_platformer", "top_down_adventure", "dungeon_crawler"],
    tags: ["abilities", "combat", "progression"],
    view: "any",
    principle:
      "Abilities that open paths and also change combat double their value. The player is rewarded twice, and the moment they first use a traversal move to win a fight feels like a discovery.",
    apply:
      "Pair each gating ability with an enemy or boss attack it answers. `dash`: dodges `charger` and boss `charge`. `ground_pound`: hits `brute` and `shielded` from above (side). `stomp`: bounces on `walker` and `flyer`. `shield_block`: reflects `shooter` and `sniper` shots. `light`: reveals `ambusher` enemies in `dark` regions. Introduce the enemy in the region right after the ability is granted.",
    avoid:
      "Pure key abilities that have no use outside opening their one gate.",
  }),
  card({
    id: "collect_n_to_open",
    title: "Soft gates that count what you found",
    learnedFrom: ["Super Mario 64", "Banjo-Kazooie", "Celeste"],
    genres: ["collectathon", "metroidvania_lite", "cozy_exploration", "top_down_adventure"],
    tags: ["gating", "collectibles", "exploration", "progression"],
    view: "any",
    principle:
      "Requiring some, but not all, of the collectibles lets each player choose which challenges to do. The thorough player opens doors early; the focused player still progresses. Either way the collectible has purpose.",
    apply:
      "Use a `collectible` item counted in the HUD. Connect later regions with an `items` gate needing about 60 percent of the collectibles available up to that point. Spread collectibles across `secret`, `treasure`, `platforming` and quest rewards. Add a side quest with a `collect` objective for the full total whose reward is a `grant_upgrade` or an alternative ending flag.",
    avoid:
      "Requiring every collectible to finish, or making the count gate so low the collectibles do not matter.",
  }),

  /* ------------------------------------------------------------- dungeons */
  card({
    id: "dungeon_lock_and_key_loop",
    title: "A dungeon is a loop of locks and keys",
    learnedFrom: ["The Legend of Zelda: A Link to the Past", "The Legend of Zelda: Link's Awakening", "Tunic"],
    genres: ["dungeon_crawler", "top_down_adventure", "stealth_puzzle"],
    tags: ["dungeon", "gating", "structure", "keys", "core"],
    view: "top",
    principle:
      "A good dungeon is a small puzzle about its own layout: see a locked door, find a key behind a challenge, return, see another. The player's mental map is the real reward, and each key turns a dead end into a new path.",
    apply:
      "Use a `top_dungeon` region with this shape: `intro`, `combat_room`, `puzzle`, `treasure` (a key), `key_door`, `combat_room` or `maze`, `treasure` (the dungeon's ability or weapon item), `key_door`, `rest`, `boss`. Use two or three `key` items, each named for the dungeon ('Wax Key'). Put the boss door behind a key gate whose key is guarded by a `miniboss`. Add one `secret` off the main loop.",
    avoid:
      "A straight line of rooms with keys immediately before each door; there is nothing to map.",
  }),
  card({
    id: "dungeon_treasure_is_the_answer",
    title: "The dungeon's treasure is how you beat it",
    learnedFrom: ["The Legend of Zelda: A Link to the Past", "The Legend of Zelda: Link's Awakening", "Death's Door"],
    genres: ["dungeon_crawler", "top_down_adventure"],
    tags: ["dungeon", "abilities", "boss", "weapons"],
    view: "top",
    principle:
      "Finding a new tool halfway through a dungeon, then immediately using it on puzzles, enemies and the boss, makes the tool feel essential. It structures the dungeon around a moment of empowerment.",
    apply:
      "Place a `weapon` or `ability` item in a `treasure` beat at the dungeon's midpoint. Then use it three ways: a `puzzle` that needs it, enemies weak to it (a `boomerang` or `thrown_bomb` against `shielded`, `light` against `ambusher` in `dark` lighting), and a boss whose `shield_phase` minions or pylons are best reached with it. Add a hint keyed to the new item's ability id.",
    avoid:
      "A dungeon item that is never needed in its own dungeon.",
  }),
  card({
    id: "room_variety_menu",
    title: "Vary the room types so each door is a surprise",
    learnedFrom: ["The Binding of Isaac", "The Legend of Zelda: A Link to the Past", "Enter the Gungeon"],
    genres: ["dungeon_crawler", "roguelite_chambers", "top_down_adventure", "twin_stick_shooter"],
    tags: ["dungeon", "variety", "pacing"],
    view: "top",
    principle:
      "When every room is a fight, doors stop being exciting. A menu of room types (combat, puzzle, treasure, shop, rest, a secret, a miniboss) means opening a door is a small moment of anticipation.",
    apply:
      "Never put more than two `combat_room` beats in a row. Rotate through `puzzle`, `treasure`, `maze`, `shop`, `rest`, `secret`, `miniboss` and `npc` between fights. A good eight-beat dungeon: `intro`, `combat_room`, `puzzle`, `treasure`, `combat_room`, `npc`, `miniboss`, `boss`. Place `breakable` pots and crates in quiet rooms with small drops.",
    avoid:
      "Dungeons that are only `combat_room` beats with a `boss` at the end.",
  }),
  card({
    id: "light_in_the_dark",
    title: "Darkness as a mechanic, light as a tool",
    learnedFrom: ["The Legend of Zelda: A Link to the Past", "Limbo", "Darkest Dungeon"],
    genres: ["dungeon_crawler", "top_down_adventure", "stealth_puzzle", "story_adventure", "metroidvania_lite"],
    tags: ["atmosphere", "lighting", "abilities", "tension"],
    view: "any",
    principle:
      "Darkness raises tension instantly and makes light precious. A light source the player carries or kindles makes the world feel dangerous and the player feel brave, and torches to relight give a satisfying sense of reclaiming space.",
    apply:
      "Use lighting `dark` in a `cave`, `crypt`, `dungeon` or `sewer` region, and give the player the `light` ability (start or mid-game). Place unlit `torch` objects that set flags when lit; a rule on `flag_set` can `open` a door or `reveal` a chest once all are lit (`activate` objective with n equal to the torch count). Use `ambusher` enemies that hide in the dark. On boss defeat, a rule can `set_lighting` to `dusk` or `day` as a reward.",
    avoid:
      "Dark regions without the `light` ability or enough torches; the player cannot see and frustration replaces tension.",
  }),
  card({
    id: "puzzle_room_grammar",
    title: "Puzzles built from a few clear objects",
    learnedFrom: ["Portal", "The Legend of Zelda: Link's Awakening", "Baba Is You"],
    genres: ["stealth_puzzle", "dungeon_crawler", "top_down_adventure", "cozy_exploration"],
    tags: ["puzzle", "level_design", "teach_test_twist"],
    view: "any",
    principle:
      "Satisfying puzzles use a small set of objects with simple rules and then combine them in ways that surprise. The 'aha' comes from seeing a familiar object in a new role, not from obscure logic.",
    apply:
      "Use three object types at most per region: a `push_block`, a `pressure_plate` and a `switch` or `torch`. First `puzzle` beat: one plate, one block. Second: a plate that must stay held while a switch opens something else. Third: add a hazard such as a `laser_gate` disabled by a flag. Make each door's gate a flag gate on the plate or switch flag. Reward each puzzle with a `treasure` beat right after.",
    avoid:
      "Puzzles with many objects and no clear goal, or puzzles whose solution needs an action the player has never seen.",
  }),

  /* ------------------------------------------------------- overworld, town */
  card({
    id: "town_with_a_heartbeat",
    title: "A town where everyone wants something",
    learnedFrom: ["Stardew Valley", "The Legend of Zelda: Link's Awakening", "Animal Crossing: New Horizons"],
    genres: ["top_down_adventure", "story_adventure", "cozy_exploration", "dungeon_crawler"],
    tags: ["town", "npcs", "quests", "writing"],
    view: "top",
    principle:
      "A town feels alive when its few residents each want something specific and react to what you do. Three characters with clear desires beat ten who say 'Nice weather today'.",
    apply:
      "Use a `top_town` region of size S with difficulty 1, beats `intro`, `npc`, `npc`, `shop`, `rest`, `exit`. Write each NPC's bible with a distinct want tied to the main journey (one gives the main quest, one runs the `shop`, one has a side errand). Give each dialogue a 'later' entry conditioned on a flag or `quest` state so they comment on progress. Use lighting `dusk` and weather `fireflies` with music `cozy`.",
    avoid:
      "Towns full of NPCs with no wants and dialogue that never changes.",
  }),
  card({
    id: "overworld_density",
    title: "Something worth finding every few steps",
    learnedFrom: ["The Legend of Zelda: Breath of the Wild", "A Short Hike", "Tunic"],
    genres: ["top_down_adventure", "cozy_exploration", "story_adventure", "collectathon"],
    tags: ["exploration", "overworld", "pacing", "secrets"],
    view: "top",
    principle:
      "Open spaces stay interesting when the player is constantly drawn toward small discoveries: a chest on a ledge, a curious character, a ruin. The rhythm of 'I see something, I go there, I find something' carries an entire game.",
    apply:
      "Use `top_overworld` regions of size M or L with a mix like: `intro`, `npc`, `ambush`, `secret`, `landmark`, `treasure`, `rest`, `miniboss`, `landmark`, `exit`. Give the region two landmarks and connect to two other regions. Scatter `breakable` objects and `pickup` items, and hide one `chest` with a reward that helps the main quest.",
    avoid:
      "Overworlds that are pure travel between the town and the dungeon.",
  }),
  card({
    id: "npcs_change_with_progress",
    title: "Characters notice what you did",
    learnedFrom: ["The Legend of Zelda: Majora's Mask", "Hollow Knight", "Undertale"],
    genres: ["story_adventure", "top_down_adventure", "cozy_exploration", "metroidvania_lite", "action_platformer"],
    tags: ["dialogue", "npcs", "story", "consequences"],
    view: "any",
    principle:
      "When an NPC says something new after a boss falls or a choice is made, the world feels responsive. It costs a single line and gives the player the sense their actions matter.",
    apply:
      "For each important NPC, write dialogue entry points ordered from latest story state to earliest: one conditioned on a boss-defeated flag (set by a `boss_defeated` rule with `set_flag`), one on `quest` done or a choice flag, one on having met, and a default. Each later node needs just one line. Use emotes to show change (`happy` after a victory, `worried` before).",
    avoid:
      "Dialogue that repeats the opening line forever after the player has changed the world.",
  }),
  card({
    id: "shop_where_need_is_felt",
    title: "Put the shop where the player feels the need",
    learnedFrom: ["Resident Evil 4", "The Legend of Zelda: Link's Awakening", "Hades"],
    genres: ["top_down_adventure", "dungeon_crawler", "roguelite_chambers", "action_platformer", "story_adventure"],
    tags: ["economy", "shop", "pacing"],
    view: "any",
    principle:
      "A shop is exciting right after the player has felt underpowered and has money in their pocket. Placing it between a hard stretch and a harder one makes every purchase a plan.",
    apply:
      "Place a `shop` beat after the first `miniboss` or region, before the hardest region. Stock two to four items: a `heal` item cheap enough to buy on the first visit, a `weapon` or `upgrade` item that costs about one region's worth of currency, and optionally a luxury. Give enemies and `breakable` objects currency drops so the player arrives with roughly enough for one good item. Write the shopkeeper's dialogue with personality and a hint about the next region.",
    avoid:
      "A shop in the opening region with nothing affordable, or one selling items the player never needs.",
  }),
];
