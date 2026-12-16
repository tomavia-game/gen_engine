<!-- An independent reading (a separate reader, 2026-12-16) of the 60 certain hits listed in d-controls-mechanic-hits.md as it stood before the set-reward case and the gift and cook corrections. Line numbers are of that version of the file. -->
# Verdicts on the certain mechanic-promise hits

Source: docs/feedback/streams/d-controls-mechanic-hits.md, the 60 rows with certain = yes (line numbers in that file in the first column). Each claim checked against the stored spec. Engine facts used: XP only from kills (`logic/progression.ts`, `grantXp` has one caller, `onEnemyKilled`); currency pickups only add to inventory (`logic/items.ts`); cooking is only a recipe at a station (`open/wild/needs.ts`); a defended pylon that would fall is restored (`logic/defend.ts`); a neutral pylon outside a defend stage is still worn down by hostile bodies touching it and can break, with no other effect unless a rule reacts (`objects/index.ts` pylon.update); open-world armory POI `services` are map-legend text only, selling is NPC `shop` (plus the wandering trader event); a regional `treasure` beat is a chest (`worldgen/src/top/beats.ts`).

## 1. Rows

| # | game | detector | path | sentence (80 chars) | verdict | reason / spec fact |
|---|---|---|---|---|---|---|
| 41 | smoke/feedback-d-openworlds/make_minecraft | effect | items[42].desc | Cook it at a campfire to fill you more. | false | "it" is "Raw food" from the sentence before, not the recipe card; recipes cook_roast_hare, cook_roast_boar, cook_fried_egg, r_fish_stew are campfire recipes, so the line is true |
| 42 | smoke/feedback-l-m2/a_detective_mystery… | enemy | objects[10].text | Stay away from falling ice and Ice Gulls. | true, bad repair | ice_gull defined but every region has enemies [] and nothing spawns it; dropping the whole sentence also loses the hazard warning (Snowy Grounds has a `hazards` beat: spike rows and a flame jet); should cut "and Ice Gulls" |
| 43 | same | enemy | objects[13].text | Sentry Lamps sweep on a beat. | true, bad repair | sentry_lamp never placed; the drop leaves "Dash past between sweeps." with nothing that sweeps |
| 44 | same | enemy | regions[1].intro | The Night Porter guards the Staff Corridor. | true | night_porter never placed (guest_wing enemies []); "Guest Wing: Six rooms to search." stays |
| 45 | same | enemy | regions[2].intro | Ice Gulls swoop here. | true | snowy_grounds enemies []; instruction stays |
| 46 | same | enemy | regions[3].intro | Wine Cellar: Sentry Lamps sweep the dark. | true | false (wine_cellar enemies []); repair keeps it, loses nothing |
| 47 | same | enemy | rules[1].do[1].text | Avoid the Sentry Lamps. | true | false; "Find the Pearl Necklace in the Hidden Crate." stays |
| 48 | smoke/feedback-l-m2/a_survivor_arena… | effect | items[0].desc | Collect them to fill your level bar and draft a new upgrade. | true, bad repair | harvest_seed is kind currency, XP only from kills; the drop leaves "Experience dropped by pests.", which still says the seed is experience |
| 55 | smoke/flesh-c/a_frontier_valley… | effect | items[19].desc | Cook it into Coyote Stew for a bigger meal. | true | spec has 0 recipes; "Fills you a little." stays |
| 59 | smoke/flesh-c/make_gta | ability | quests[4].desc | Lena teaches you to sneak. | true | player.abilities includes sneak (game.ts copies it at start); rest of desc stays |
| 67 | smoke/open-b/an_open_world_crime_city… | buy | items[9].desc | Buy more from Pike at Pike's Armory. | true | Pike's shop: med_kit, pipe_bomb, submachine_gun, armor_vest, smg_rounds; no pistol_ammo |
| 68 | same | buy | items[10].desc | Buy it from Pike at Pike's Armory. | true | Pike sells smg_rounds, not smg_ammo (SMG Magazine is referenced nowhere) |
| 71 | smoke/open-d/an_open_world_city_at_war… | buy | items[2].desc | Buy it at Nine Lives Armory in Lantern Row. | true | only shop is Tilly (garage): first_aid_kit, pistol_ammo, fast_bike, body_armor, grenades; armory POI services sell nothing by themselves |
| 73 | smoke/open-d/an_open_world_fantasy_kingdom… | gift | dialogues[1].nodes[0].text | I will give you the Gallop Horseshoe. | true | horseshoe only in lamb_chest (ungated) in Meadowbrook; no quest or node of Wilma gives it or grants dash; instruction stays |
| 74 | same | enemy | dialogues[1].nodes[2].text | Bandit Archers shoot from ledges, so dash across to dodge arrows. | true | bandit_archer in no region mix, faction, mission or job; repair keeps it, loses nothing |
| 79 | smoke/open-f/an_open_world_frozen_island… | gift | dialogues[2].nodes[0].text | Take this Heat Lantern. | false | quest rescue_mira ends on "Talk to Mira at Station Two" and its rewards give_item heat_lantern + grant_ability light: talking to Mira hands it over; the drop would also take "It lights dark Whiteout Pass." |
| 84 | smoke/regional-check/a_metroidvania_lite… | buy | items[4].desc | Buy it from Pip for Brass Cogs. | true | the game has no NPCs at all; oil_flask drops from enemies; "Restores health." stays |
| 85 | same | buy | items[5].desc | Buy it from Pip for Brass Cogs. | true | no NPCs; bosses[0] The Regulator drops heart_plate at chance 1, so the replacement is right |
| 86 | smoke/regional-check/a_paper_boat… | gift | dialogues[1].nodes[3].text | Take this Paper Patch. | false | Hazel's "Scold her" choice does grant_upgrade paper_patch_up (the patch's ref) and sets chose_scold, which rule scold_hazel_reward turns into give_item paper_patch |
| 89 | smoke/regional-check/a_twin_stick_shooter… | effect | items[0].desc | Fills your level bar, and you spend it at Moth Mo's Stall. | true, bad repair | pollen is currency, no XP; but "you spend it at Moth Mo's Stall" is true (Moth Mo's shop is priced in pollen) and the drop loses it |
| 92 | smoke/reliability-a/a_cosy_story_adventure… | source | items[3].desc | Wick gives it to you. | true | glow_lantern is in Wick's Lantern Box (ungated) in Dripstone Grotto; Wick's nodes give nothing (her own line says "Take the Glow Lantern from the chest here") |
| 98 | smoke/reliability-a/a_paper_boat… | buy | items[5].desc | Buy it from Old Quill in Drowned Stacks. | true | no NPCs; tea_biscuit drops from enemies and boss |
| 99 | same | buy | items[6].desc | Buy it from Old Quill in Drowned Stacks. | true | no NPCs, no shop |
| 100 | smoke/reliability-a/a_small_ember_spirit… | source | items[2].desc | Captain Sleet gives it to you in Frost Keep. | true | frost_key is a treasure beat in frost_keep; Sleet's nodes only set a flag (and say "take the Frost Key from the Frozen Gate") |
| 102 | smoke/reliability-a/a_twin_stick_shooter… | guard | objects[1].text | Protect the Mother Bloom. | true | no defend stage, rules [], lose is respawn; the bloom (neutral pylon) can be worn down by bugs touching it but its loss changes nothing (the reason's "nothing attacks them" overstates) |
| 103 | same | guard | dialogues[0].nodes[0].text | Defend the Mother Bloom in Seedling Rows, little sprout. | true, bad repair | false as above; left: "…Blast every bug that comes near it. She is my husband's seed, so guard her well." — "it" now points at the Glass Dome, "She/her" at nothing, and the guard promise stays |
| 104 | same | guard | dialogues[0].nodes[3].text | Keep defending the Mother Bloom in Seedling Rows, little sprout. | true, bad repair | left: "Beat the waves and she will grow stronger." — dangling "she" |
| 107 | smoke/reliability-b/a_boss_rush… | gift | dialogues[0].nodes[4].text | Take this Heart Charm. | false | the node's own do is grant_upgrade extra_heart, the Heart Charm's ref, so she does give its effect (the node is unreachable from starts, but that is a different problem) |
| 118 | smoke/reliability-b/a_small_ember_spirit… | source | items[1].desc | Earned from the Ice Shell on Windy Cliffs. | true | updraft_charm is a treasure beat in windy_cliffs; ice_shell drops only warm_tea |
| 122 | smoke/reliability-b/a_twin_stick_shooter… | effect | items[0].desc | Collect them to fill your level bar and pick an upgrade. | true | seed is currency (Pip's shop); "Currency dropped by bugs." stays |
| 123 | smoke/reliability-c/a_cosy_story_adventure… | source | items[2].desc | Fen gives them to you for her Seed Letter. | true, bad repair | Fen's nodes give nothing, but Fen's Flipper Chest is gated on flag fen_thanked, set when the Seed Letter is delivered to Fen; "Find it in a chest in Glowpond Cavern." drops that condition (and "it" for plural flippers) |
| 129 | smoke/savant-a/a_dungeon_crawler… | buy | items[8].desc | Buy it from Pell. | true | no NPC Pell, no shops |
| 130 | same | buy | items[9].desc | Buy it from Pell. | true | same |
| 131 | smoke/text-after/a_dungeon_crawler… | kill | text.goal | Defeat Chest Warden in Coin Halls, then defeat Skimwick in Dragon's Hoard. | true | Skimwick is an NPC; only boss chest_warden; only region gem_vaults (no Dragon's Hoard); cut leaves "Defeat Chest Warden in Coin Halls." |
| 132 | same | kill | text.intro[0] | (same) | true | same |
| 139 | study-a/cannery-row | ability | quests[8].desc | You get the sneak skill and Tommy's thanks. | true | player starts with sneak; only "Tommy's thanks" flavour goes |
| 141 | study-a/drowned-archive | gift | dialogues[2].nodes[0].text | Take this Book Shield. | true | book_shield only a treasure beat in upper_stacks; Pell's node does set_flag/advance_quest only; the following "It blocks Ink Shots and opens the way down." also goes, but that effect is in the item desc and Pell's repeat line |
| 143 | study-a/drowned-archive | source | items[1].desc | Take it from the Archive Golem. | true | vault_key in Vault Key Chest (ungated) at golem_gate; golem drops nothing of it |
| 144 | same | source | items[5].desc | Pell gives it to you after you free him in the Upper Stacks. | true | treasure beat in upper_stacks; replacement right |
| 145 | same | source | items[6].desc | Ivo gives it to you at Ivo's Raft. | true | cork_vest treasure beat in drowned_stacks; Ivo's nodes give nothing |
| 150 | study-a/pumpkin-watch | guard | meta.synopsis | Guard the Lantern Pumpkins through nine waves of crows, rats and beetles, and pi | true, bad repair | no defend stage, no object_destroyed rule; but the drop also loses "through nine waves" (stages 1-2 are survive waves), the game's main activity; should cut the guard words only |
| 151 | same | guard | objects[3].text | Guard the 3 Lantern Pumpkins. | true | "Survive 9 waves, then face the …Stag." stays |
| 152 | same | guard | dialogues[0].nodes[0].text | Guard the 3 Lantern Pumpkins in the Pumpkin Field until dawn. | true | "They keep the dark away." goes with it; "Lad, survive until the end of the night." stays |
| 154 | same | guard | dialogues[0].nodes[4].text | Guard the Lantern Pumpkins in the Pumpkin Field until dawn, and grab Moon Seeds  | true | the Moon Seed clause is also false (no XP from pickups) |
| 156 | same | guard | lose.text | The Lantern Pumpkins went dark and the night closed in before dawn. | true | lose is respawn on death; becomes "You fell in Pumpkin Field. Stay near the pumpkins and dodge the Stag's charges…" |
| 157 | same | guard | text.goal | Defeat the Thiadoth Vetreir Stag in Pumpkin Field and keep the Lantern Pumpkins  | true | cut leaves "Defeat the Thiadoth Vetreir Stag in Pumpkin Field." |
| 159 | same | effect | items[0].desc | Fills your level bar when you collect it. | true | moon_seed is currency; rest stays |
| 162 | study-a/ringside-couriers | buy | items[10].desc | Buy it at Pim's Garage. | true | Pim's shop has no dart_ammo (it is in open.explore.loot); "Refills your Dart Pistol." stays |
| 164 | study-a/sky-shepherd | effect | items[12].desc | Cook it at a campfire to fill you more. | true | 0 recipes |
| 165 | same | effect | items[14].desc | Cook it at a campfire to fill you more. | true | 0 recipes |
| 166 | same | effect | items[16].desc | Cook it at a campfire to fill you more. | true | 0 recipes |
| 169 | study-b/drowned-archive | buy | dialogues[2].nodes[4].text | Buy Lantern Oil at Tolly's first, Librarian Wren. | true | Tolly sells tea_cake, inkpot_bomb; lantern_oil comes from a town chest and rule pell_home_stock (give_item on find_the_scribes stage 2, i.e. after talking to Pell, before this repeat node can show), so the player already has it |
| 170 | study-b/pumpkin-watch | effect | items[0].desc | Collect them to fill your level bar and pick an upgrade. | true | currency, no XP; "Currency dropped by enemies." stays |
| 176 | study-b/pumpkin-watch-v2 | effect | items[0].desc | (same) | true | same |
| 178 | study-b/pumpkin-watch-v3 | guard | quests[1].desc | If every pumpkin is smashed, the night is lost. | true | defend target garden_pumpkin_1 is restored on fall, no object_destroyed rule, lose is respawn; desc gets the stage summary lead |
| 179 | same | guard | text.intro[2] | If all the pumpkins are smashed, you lose. | true | same; "Each wave you survive lights a jack-o'-lantern." stays |
| 180 | same | effect | items[0].desc | Collect them to fill your level bar and pick an upgrade. | true | currency, no XP |
| 182 | study-c/dry-gulch-v2 | ability | quests[3].desc | You learn to sneak. | true | player.abilities includes sneak |
| 183 | study-c/dry-gulch | ability | quests[3].desc | You learn to sneak. | true | same |
| 184 | study-c/kitchen-titans | source | items[3].desc | Chef Gristle gives them to you after you beat the Dough Golem. | true | whisk_boots treasure beat in the_pantry_pit (before the boss beat); Gristle's nodes give nothing (replacement says "it" for "them": cosmetic) |

## 2. Per detector

| detector | certain | true | true, bad repair | false | cannot tell |
|---|---|---|---|---|---|
| gift | 5 | 2 | 0 | 3 | 0 |
| source | 8 | 7 | 1 | 0 | 0 |
| kill | 2 | 2 | 0 | 0 | 0 |
| ability | 4 | 4 | 0 | 0 | 0 |
| guard | 11 | 8 | 3 | 0 | 0 |
| enemy | 7 | 5 | 2 | 0 | 0 |
| effect | 12 | 9 | 2 | 1 | 0 |
| buy | 11 | 11 | 0 | 0 | 0 |
| all | 60 | 48 | 8 | 4 | 0 |

## 3. Recommendations

- **buy**: safe to switch on.
- **kill**: safe to switch on (only 2 hits, both from one game: thin evidence).
- **ability**: safe to switch on (all 4 are "learn to sneak" with sneak in player.abilities).
- **source**: not yet. When the chest the replacement points to has a `gate` (flag or item), the replacement has to say the condition (row 123: "Open Fen's Flipper Chest after you bring Fen the Seed Letter"), or keep the sentence. Match the pronoun to a plural item name (rows 123, 184).
- **gift**: not yet; 3 of 5 are false. The detector has to count as the NPC giving the item: (a) a quest reward give_item/grant of the item when a stage of that quest is "talk to" that NPC (row 79); (b) a choice's `do` in that dialogue, including a set_flag that a rule turns into give_item (row 86); (c) grant_upgrade / grant_ability of the item's `ref` in the node or its choices (rows 86, 107).
- **guard**: not yet. (1) When a dropped sentence named the thing, later sentences that point back at it with he/she/her/him (not only it/they/this/these) must go too or the hit kept (rows 103, 104). (2) A sentence that carries other true content (synopsis "through nine waves…") should be cut to the guard words, not dropped (row 150). (3) Reword the reason: neutral pylons are worn down by hostile contact outside defend stages; what is true is that their loss has no effect and cannot lose the game.
- **enemy**: not yet. Cut the enemy from a list ("falling ice and Ice Gulls" -> keep "Stay away from falling ice"), not the whole warning (row 42); and a following sentence that depends on the dropped one ("Dash past between sweeps.") must go with it or the hit kept (row 43).
- **effect**: not yet. (1) Cook detector: do not bind "it" to the item when an earlier sentence in the same text names another subject (row 41: "Raw food … Cook it"); a `note` item describing food in general is not a claim about itself. (2) XP claims: cut the false clause and keep a true conjunct ("you spend it at Moth Mo's Stall", row 89); and a leftover that calls the currency "Experience" (row 48) should be rewritten (e.g. "Currency dropped by pests.") or the hit kept.

## The second reading: the 12 hits of the new kind `set` (2026-12-16)

# Verdicts on the 12 `set` hits

Engine check (non-open code): a `collectible` item's gain is a no-op apart from inventory (`packages/sim/src/logic/items.ts`, `collectible: { gain: () => true }`). Nothing grants anything for owning N of one. The HUD counter shows `n/goal` only when a `collect` objective names the item (`collectibleGoal`, `ui/labels.ts`). The end card (`ui/screens/endStats.ts`) shows a generic "Secrets N" (secret objects opened), or else "Items N" (every pickup). That count is not tied to any one item or to finding all of them, so it is not a "bonus line at the end". The end text is `win.text`, or an `end` event's text.

None of the 12 specs has `open`, so all are regional games. In every spec the item id appears only in the item itself, in placement beats, chests and drops, and nowhere in any quest, condition, shop, rule or `take_item`.

| game | item | sentence | verdict | the fact checked |
|---|---|---|---|---|
| smoke/open-d/an_open_world_fantasy_kingdom… | royal_banner | Find 5 Royal Banners to earn a Heart Charm… | true | `heart_charm` (upgrade `banner_heart`) is never placed, given or sold. Its own desc "Earned by finding 5 Royal Banners" stays false. |
| smoke/regional-check/a_hard_precision_platformer… | ink_drop | Find all 5 for a shorter dash cooldown. | true | `wind_ribbon` / `wind_ribbon_up` is never given or placed. The first sentence ("hidden in secret spots") is kept. |
| smoke/regional-check/a_metroidvania_lite… | lost_gear | Find 5 hidden in secret spots to earn a Heart Plate. | true | `lost_gear` is not even placed (no beat, chest or drop). Heart Plate comes only from the boss drop and the shop, priced in `brass_cog`. |
| smoke/reliability-a/a_hard_precision_platformer… | lost_quill | Find all 4 for a bonus line at the end. | true | The item is not placed anywhere. `win.text` is fixed. The end card has no per-item line. |
| smoke/reliability-b/a_boss_rush… | sunseed | Bring 5 to Keeper Mira in Blossom Vale for an extra heart. | true | Node `mira_sunseeds` (grant_upgrade extra_heart) has no start and no `next` leading to it, so it is unreachable. The kept text is "Find these in each region." |
| smoke/reliability-c/a_metroidvania_lite… | pearl_cog | Find 5 Pearl Cogs to earn an extra heart. | true | `heart_plating` is referenced nowhere outside upgrades. "Some are hidden in side rooms." is kept. |
| smoke/text-after/a_small_ember_spirit… | sun_coal | Bring 5 to Grandma Tallow for more health. | true | The dialogue start `after_coal` has an empty `if` and no condition on `sun_coal`, and nothing in the dialogue gives an upgrade. Where to find them is kept. |
| smoke/text-check/a_small_ember_spirit… | ember_shard | Find 5 and bring them to Gran Hearth for an extra heart. | true | Start `shards_done` has an empty `if`, and no node grants anything. The where hint is in the dialogue ("hide near ledges"). The desc becomes generic. |
| study-a/hotel-heron | snow_globe | Find all 5 Snow Globes for a bonus line at the end. | true | Only 3 beats exist. `win.text` is fixed. The end card shows at most a generic Items/Secrets count. |
| study-c/kitchen-titans | recipe_card | …Odd trades the set for a heart. | true | No NPC named Odd exists. Only 1 card exists (pantry chest), and there are 2 regions, so the dropped "one per arena" was false too. |
| study-c/oasis-keepers | sun_shard | Collect all 5 Sun Shards to earn an extra heart from Tilla. | true | Tilla's extra heart comes from the "Plant melons" choice and from her shop, priced in `palm_wood`. Neither reads `sun_shard`. |
| study-c/tide-knight | tide_star | Find all 8… bring them to Granny Kelpie for a reward. | true | Kelpie's only reward is the free gift choice at the first talk. Pip's Heart Shell costs `sea_glass`. "Some hide behind shell paths." is kept. |

Safe to switch on. A side note that does not block switching it on: in 6 games the same false promise also lives in text this detector does not touch. These are the reward item's description (open-d, regional-check platformer, reliability-b) and the NPC dialogue (text-after, text-check, and reliability-b's dead node). Shipping these 12 repairs does not fix those.

## The third reading: the 16 certain hits of `dead` and `absent` (2026-12-16)

# Verdicts on the 16 certain `dead` / `absent` findings

Checked against each spec's whole JSON (every string), rules, dialogue conditions, barks, story endings, shops and drops.

| game | detector | sentence | verdict | spec fact checked |
|---|---|---|---|---|
| Whiteout Isle (flesh-c frozen island) | dead | Ask her to fight beside you (she heals you in the Vault) | true | `chose_fight_with_ilse` appears only at the set; rule `ilse_fights_beside_you` (heal 30 on entering frozen_vault) waits for `chose_fight_beside_you`, set nowhere; the choice's own `do` only sets the flag; no companion system or ending reads it (the default ending has no `if`) |
| Whiteout Isle | dead | Then I will heal you in the Vault. | true | same; after "Stay close, Rook." reads fine |
| Brassdeep (regional-check clockwork) | absent | Buy it from Pip for Brass Cogs. (Oil Flask) | true | no NPC, shop or anything named Pip (only `brief.checklist`, which the player never sees; "pipe" in a look tag); no shop anywhere. The flask drops from 4 enemies, so "Enemies drop it." would have been a better repair, but nothing true is lost |
| Brassdeep | absent | Buy it from Pip for Brass Cogs. (Heart Plate) | true | as above; `bosses[0].drops` holds heart_plate, so "The Regulator drops it." is true |
| The Last Lamp (rowing) | dead | Take Pip (she helps light torches) | true | `chose_take_pip` is read by nothing; `pip_joins_rule` (toast + Kelp Bun on entering the_grey_reach) waits for `chose_take_her`, set nowhere; torches are lit only by the player; Pip stays at Heron Camp |
| The Last Lamp | dead | Pip will meet you at the boat. | true | same; Pip has `region: reedwater_shallows, at: heron_camp` and no rule moves her |
| Paper Boat Rescue | absent | Opens the way to Map Tower. | true, bad repair | the only region is Rooftop Dome; no Map Tower anywhere. But the after text keeps "Use it to reach the high ledges in Map Tower.", so the same absent name still stands in the same description |
| Paper Boat Rescue | absent | Opens the way to Drowned Stacks. | true, bad repair | no Drowned Stacks anywhere; after text keeps "Use it in Drowned Stacks." |
| Paper Boat Rescue | absent | Buy it from Old Quill in Drowned Stacks. (Tea Biscuit) | true | no NPC (npcs is empty), no shop, no Old Quill or Drowned Stacks; tea_biscuit drops from 2 enemies and the boss |
| Paper Boat Rescue | absent | Buy it from Old Quill in Drowned Stacks. (Wax Coat) | true | as above; wax_coat is referenced nowhere but its own entry (cannot be had at all) |
| Quill and Coin (savant-a goblin) | absent | Buy it from Pell. (items[8]) | true | NPCs are Chief Clerk Moss and Pip, both with `shop: []`; Pell only in `brief.checklist`. ledger_page is referenced nowhere else (not obtainable) |
| Quill and Coin | absent | Buy it from Pell. (items[9]) | true | same; brass_nib referenced nowhere else |
| The Lantern Fox (savant-a fox) | absent | Talk to Moss at Moss's Lantern Post. | true | only NPC is Odile at The Moonlit Perch in the only region Owl King's Roost; no Moss, no Lantern Post, no Bramblewood Path region. The whole intro line goes, so the intro now has no first step; the real one (quest stage 1, "Talk to Odile") would have been the better replacement |
| Sunward Dunes (study-c oasis-keepers) | absent | Tub the camel will follow one anywhere. | true | "tub"/"camel" occur only in this desc (and "stubble" in a look tag); no creature, NPC or companion |
| Saltbound (sunken-library-v2) | dead | In the fight with the Great Blot, I will heal you once. | true (left as a warning) | `chose_forgive_corvin` read by nothing; `forgive_corvin_heal` (heal 50 at boss phase 3) waits for `chose_forgive`, set nowhere; text unchanged |
| Saltbound (sunken-library) | dead | same | true (left as a warning) | identical spec facts |

## Per detector

- **dead** (6/6 true): safe to switch on.
- **absent** (10/10 claims true, 2 bad repairs): when a text holds the flagged name in more than one sentence, every sentence that names it must go (or the whole text be rebuilt); now "Use it ... in Map Tower" / "Use it in Drowned Stacks" survive the repair. The detector also misses the possessive form: Paper Boat `items[4].desc` "Spend it at Old Quill's stall in Drowned Stacks" is not flagged. Fix both before switching on.

## False promises left standing in the "after" games, untouched by these detectors

- Whiteout Isle `dialogues[2].nodes[6].text`: "I can fight beside you and heal you in the Vault" (the question itself keeps the dead promise).
- The Last Lamp `nodes[3].text` "She can light torches, but you lose her Kelp Buns"; choice "Leave Pip (keep her Kelp Buns)" and the "left" reply: `chose_leave_pip` is read by nothing, and no Kelp Buns are lost or kept either way. "Two lights burn brighter than one." still implies Pip comes.
- Saltbound: `blame_corvin_leaf` fires when `chose_forgive` is unset, which is always, so a player who forgives still gets "You take Corvin's Gilt Leaf. Go to Blot Pool." and 10 Gilt Leaf (a blamer gets 20).
- Paper Boat Rescue: `items[2].desc` "Use it in Drowned Stacks" and `items[4].desc` "Old Quill's stall in Drowned Stacks"; Frog Tale, Bird Tale and Wax Coat are placed nowhere.
- Quill and Coin: Ledger Page and Brass Nib are described as upgrades but nothing gives or sells them.
- The Lantern Fox `text.intro[2]` "Every Lost Lantern you return lights more of the path." No rule does this (`rules` is empty).
- Brassdeep: Brass Cogs have no shop to be spent at.

## The fourth reading: `absent` after its second pass (2026-12-16)

# `absent`, second reading (Paper Boat Rescue in full, the rest for sense)

Paper Boat Rescue (`reliability-a/a_paper_boat_saves_the_books_of_a_library_that_i.json`, `ok: false`, the ladder cut it to the spine: "regions cut: map_tower, drowned_stacks"). What exists in `spec`:
one region `rooftop_dome` "Rooftop Dome" (side_arena, size S, lighting dusk, no connections, start region); landmarks "The Great Drain", "The Skylight"; boss "Burst Drain"; enemies Bookworm, Dust Moth, Ink Toad, Drip Spout, Glue Crab; `npcs: []`, `dialogues: []`, `objects: []`, no shop anywhere; upgrades `wax_heart` "Wax Coat", `book_reward` "Margery's Thanks"; player abilities swim, stomp only; one quest (defeat Burst Drain). "Map Tower", "Drowned Stacks" and "Old Quill" occur in no spec string except the six item descs (only elsewhere in `failure.ladder`, which is not game text). With `objects: []` and no quest rewards, the three ability books cannot even be picked up.

| text | flagged sentences | after | verdict | fact checked |
|---|---|---|---|---|
| items[0].desc | "Use it to reach the high ledges in Map Tower." "Opens the way to Map Tower." | "Lets you double jump." | true | No Map Tower; the only region is an S arena with no gates. "Double jump" already says what it does; "high ledges" adds nothing the player needs. |
| items[1].desc | "Use it in Drowned Stacks." "Opens the way to Drowned Stacks." | "Lets you glide over long gaps." | true | No Drowned Stacks, no gated connection. Nothing lost. |
| items[2].desc | "Use it in Drowned Stacks." | "Lights up dark places so you can see. Opens the way to Rooftop Dome." | true | "Lights up dark places" kept. Note (not `absent`'s job): "Opens the way to Rooftop Dome" is also false: Rooftop Dome is the start region and nothing gates it. |
| items[4].desc | "Spend it at Old Quill's stall in Drowned Stacks to buy healing and upgrades." | "Currency." | true | No NPC, no shop, no dialogue, no object in the game: Ink Drops cannot be spent anywhere. The dropped sentence was false; nothing true lost. "Currency." is thin but honest. |
| items[5].desc | "Buy it from Old Quill in Drowned Stacks." | "Restores one heart." | true | No seller. True source: Burst Drain drop (0.5), Ink Toad (0.15), Glue Crab (0.2); repair could have said "Enemies drop it", but nothing false remains. |
| items[6].desc | "Buy it from Old Quill in Drowned Stacks." | "Adds one extra heart to your health." | true | No seller and no other source of Wax Coat in this cut game; dropped sentence pointed nowhere. |

Read oddly / still absent: no after-text names Map Tower, Drowned Stacks or Old Quill (possessive "Old Quill's" now caught). Missed by the detector, same game: `items[3].desc` "bring them to Miss Margery" and `text.intro[1]` "Start in Reading Room. Talk to Miss Margery at Margery's Desk." and the win text's "the Reading Room is dry again": no Reading Room region, no Miss Margery NPC (only the upgrade name "Margery's Thanks", which probably masks her). These are misses, not false findings.

Other games, after-texts for sense:
- Brassdeep: items[4] "Restores health." fine; items[5] "Adds one heart of max health. The Regulator drops it." true (Regulator drops heart_plate at chance 1), reads well.
- Quill and Coin: items[8]/[9] "Upgrade. Thickens/Sharpens ..." read fine; NPCs are Chief Clerk Moss and Pip, no Pell.
- The Lantern Fox: intro[1] dropped; the after shown is the following line "Every Lost Lantern you return lights more of the path." It reads fine provided the line was removed and the list shifted, not overwritten into a duplicate of intro[2] (check the repaired list has two lines, not two identical ones). No Moss NPC (only Odile).
- Sunward Dunes: items[4] "Restores health when eaten." reads fine.

safe to switch on (all 6 Paper Boat texts `true`; nothing false deleted). Not blocking but worth a follow-up: "Miss Margery"/"Reading Room" missed in the same game, and the Lantern Fox intro list should be confirmed shifted rather than duplicated.
