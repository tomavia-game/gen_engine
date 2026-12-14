/**
 * Every issue code @gen/verify can emit, with its usual severity.
 *
 * Codes are a stable contract: the pipeline's repair prompts and dashboards key
 * on them. Add new codes freely; never rename or repurpose an existing one.
 * A code whose fix is applied by code is reported with `fixed: true`, usually
 * as a warning so the repair stage can see what changed.
 */
import type { Severity } from "@gen/spec";

export const CODES = {
  /* ids and references */
  "id.duplicate": { severity: "warn", desc: "Two entries in one table share an id; the later one was renamed." },
  "id.ambiguous": { severity: "warn", desc: "An id is used in two tables that one reference field can point at." },
  "ref.missing": { severity: "error", desc: "A reference does not resolve (fixed when the reference was optional)." },
  "ref.wrong_kind": { severity: "error", desc: "A reference resolves to something of the wrong kind." },
  "ref.npc_elsewhere": { severity: "warn", desc: "A beat names an NPC who is placed in another region." },
  "vocab.disabled": { severity: "error", desc: "A vocabulary id that the engine has disabled." },

  /* view compatibility */
  "view.ability": { severity: "warn", desc: "An ability that does not exist in this view." },
  "view.layout": { severity: "error", desc: "A region layout that does not exist in this view." },
  "view.beat": { severity: "warn", desc: "A beat that does not exist in this view." },
  "view.object": { severity: "warn", desc: "An object type that does not exist in this view." },
  "view.aim": { severity: "warn", desc: "An aim mode that does not exist in this view." },
  "view.render": { severity: "warn", desc: "3D rendering is only available for the top view." },

  /* structure */
  "region.disconnected": { severity: "error", desc: "No chain of connections leads from start to this region." },
  "region.no_beats": { severity: "error", desc: "A region has no beats left." },
  "region.layout_beats": { severity: "warn", desc: "A region has no beat that suits its layout, or a beat that clashes with it." },
  "region.boss_beat_missing": { severity: "warn", desc: "A region names a boss but has no boss beat (added by code)." },
  "region.boss_beat_orphan": { severity: "error", desc: "A boss beat in a region that names no boss." },
  "region.multiple_boss_beats": { severity: "error", desc: "More than one boss beat in a region." },
  "region.waves_missing": { severity: "error", desc: "A waves beat without waves settings." },
  "boss.multiple_regions": { severity: "warn", desc: "The same boss is placed in more than one region." },
  "boss.unplaced": { severity: "warn", desc: "A boss that no region places." },
  "enemy.unused": { severity: "warn", desc: "An enemy that never appears." },
  "cleanup.empty": { severity: "info", desc: "An empty optional structure was removed." },
  "tier.clamped": { severity: "warn", desc: "A tier or difficulty was out of range and was clamped." },

  /* lock and key, win and lose */
  "progress.region_unreachable": { severity: "error", desc: "The region can never be entered." },
  "progress.circular": { severity: "error", desc: "A requirement chain loops back on itself." },
  "progress.gate_unsatisfiable": { severity: "error", desc: "A gate that can never be opened." },
  "progress.softlock": { severity: "error", desc: "Some order of play leaves the game unwinnable." },
  "progress.search_truncated": { severity: "info", desc: "The state search hit its cap; results are partial." },
  "progress.teach_order": { severity: "warn", desc: "A teach beat comes before the player can have the ability." },
  "progress.difficulty_curve": { severity: "warn", desc: "Difficulty drops sharply along the critical path." },
  "progress.difficulty_step": { severity: "warn", desc: "A region was more than RAMP.maxStep harder than the hardest region before it on the way in; its difficulty was lowered to that step (fixed)." },
  "item.unobtainable": { severity: "warn", desc: "An item that nothing gives the player." },
  "object.chest_empty": { severity: "error", desc: "A chest with no item gives nothing: an error with neither item nor flag, a warning when it only sets a flag." },
  "item.no_use": { severity: "warn", desc: "A currency, or a quest item whose text asks for a use, that nothing reads (no shop, gate, objective, condition, take_item, rule or recipe): picking it up does nothing." },
  "item.key_unused": { severity: "warn", desc: "A key that no gate uses." },
  "win.unreachable": { severity: "error", desc: "The win condition can never be met." },
  "win.bypass": { severity: "warn", desc: "A win action can fire before the win condition is met." },
  "win.not_main": { severity: "error", desc: "The win quest is not a main quest." },
  "win.survive_time": { severity: "error", desc: "A survive win with a time that is not sensible." },
  "lose.time_limit": { severity: "error", desc: "The time limit conflicts with the win condition or game length." },
  "lose.permadeath_long": { severity: "warn", desc: "Permadeath in a long game." },
  "fair.wave_outrange": { severity: "warn", desc: "Wave 1 fields a ranged enemy that attacks from beyond the starting weapon's reach." },

  /* quests */
  "quest.never_started": { severity: "error", desc: "A non-auto quest that nothing starts." },
  "quest.main_chain": { severity: "error", desc: "Main quests do not form exactly one chain ending at the win quest." },
  "quest.next_cycle": { severity: "error", desc: "Quest next links form a loop." },
  "quest.enemy_absent": { severity: "error", desc: "A defeat objective names an enemy that never appears." },
  "quest.item_unobtainable": { severity: "error", desc: "A collect or deliver objective needs more of an item than can be had." },
  "quest.npc_unplaced": { severity: "error", desc: "An objective names an NPC in an unreachable region." },
  "quest.activate_invalid": { severity: "error", desc: "An activate or defend objective names nothing usable." },
  "quest.clear_no_enemies": { severity: "error", desc: "A clear objective names a region with no enemies." },
  "quest.choice_flag_unset": { severity: "error", desc: "A choice objective names a flag no dialogue choice sets." },
  "quest.survive_time": { severity: "warn", desc: "A survive objective with a time that is not sensible." },
  "quest.survive_waves": { severity: "warn", desc: "Survive stages ask for more waves than the game's regions run." },
  "quest.boss_before_waves": { severity: "warn", desc: "A defeat stage follows survive stages in the boss's region, but the boss is in the fight from the start (issue #68)." },
  "item.wave_and_chest": { severity: "warn", desc: "An item a wave_cleared rule gives is also in a treasure beat or chest, so the wave's reward can be had at once (issue #109)." },
  "quest.unguarded": { severity: "warn", desc: "The game's goal says to guard or defend something and pylons exist, but no defend stage names one: nothing can be lost (issue #69)." },
  "quest.defend_unthreatened": { severity: "error", desc: "A defend stage whose target nothing can attack, so it cannot be lost." },
  "pace.short": { severity: "warn", desc: "The mid bot's play time, scaled for a person (PACE), is well under the length the game asks for (meta.minutes)." },
  "text.shield_source": { severity: "warn", desc: "A line ties a boss's shield to an authored object or landmark; the shield falls only to the pylons the fight raises or the minions it calls." },
  "ability.unneeded": { severity: "warn", desc: "A top-view game grants swim or dash with no gate that asks for it, so the generator lays nothing to use it on." },
  "item.show_unbuilt": { severity: "warn", desc: "An item's text says to show it to someone whose conversation has no line for holding it." },
  "object.story_door_ungated": { severity: "warn", desc: "A door a rule, stage or conversation opens has no gate, so the player opens it by hand before the story does." },
  "quest.action_spent": { severity: "warn", desc: "A greeting's advance_quest on a quest whose talk stage names that person, where every other stage passes by itself: talking already passes that stage and the engine ignores the action there. An advance that could be the way a stage passes is kept and not reported." },
  "quest.stage_unreachable": { severity: "error", desc: "A quest stage can never be completed." },

  /* dialogue */
  "dialogue.unreachable_node": { severity: "warn", desc: "A node no start or link reaches." },
  "dialogue.last_start_conditional": { severity: "warn", desc: "The last start had conditions (removed by code)." },
  "dialogue.start_shadowed": { severity: "warn", desc: "A start after an unconditional start can never be used." },
  "dialogue.dead_end": { severity: "error", desc: "A node from which the conversation can never reach end." },
  "dialogue.choices_may_all_fail": { severity: "warn", desc: "Every choice of a node is conditional; all may be disabled." },
  "dialogue.too_many_nodes": { severity: "warn", desc: "A dialogue or the whole game has more nodes than is sensible." },
  "dialogue.unused": { severity: "warn", desc: "A dialogue no NPC or action opens." },
  "flag.never_set": { severity: "warn", desc: "A flag is read but nothing sets it." },
  "flag.unused": { severity: "warn", desc: "A flag is set but nothing reads it." },
  "choice.decides_nothing": { severity: "error", desc: "A choice stage of the winning quest whose options set different outcome flags that nothing reads and all lead to the same result: every option wins (issue #36)." },
  "choice.label_spoils": { severity: "warn", desc: "An option of a choice that matters states its consequence in brackets, giving the answer away." },

  /* rules */
  "rule.trigger_impossible": { severity: "error", desc: "A rule's trigger can never fire." },
  "rule.never_fires": { severity: "warn", desc: "The state search never fired this rule." },
  "rule.win_at_start": { severity: "error", desc: "A rule ends the game at game start." },
  "rule.loop": { severity: "error", desc: "Repeating rules re-trigger each other forever." },
  "rule.empty": { severity: "warn", desc: "A rule lost all its actions to fixes and was removed." },
  "rule.contradiction": { severity: "warn", desc: "A rule's conditions contradict each other." },

  /* fairness and balance */
  "boss.phase_order": { severity: "warn", desc: "Boss phase thresholds were not strictly descending to 0 (normalised by code)." },
  "boss.phase_passive": { severity: "error", desc: "A boss phase with no real attack." },
  "boss.minion_missing": { severity: "error", desc: "summon or shield_phase without a valid minion." },
  "boss.too_tough": { severity: "warn", desc: "A boss takes an absurd number of hits." },
  "enemy.too_tough": { severity: "warn", desc: "An enemy takes an absurd number of hits." },
  "enemy.minion_missing": { severity: "error", desc: "A spawner or splitter without a valid minion." },
  "enemy.minion_loop": { severity: "warn", desc: "A spawner or splitter whose minion chain loops." },
  "player.cannot_damage": { severity: "error", desc: "The player has no way to damage enemies they must defeat." },
  "fair.tell_floor": { severity: "error", desc: "A tell time below the fairness floor." },

  /* text */
  "text.empty": { severity: "error", desc: "A required string is empty." },
  "text.too_long": { severity: "error", desc: "A string exceeds its length limit." },
  "text.duplicate_name": { severity: "warn", desc: "Two entries of one table share a display name." },
  "text.protected_name": { severity: "error", desc: "Text contains a protected name of an existing work." },
  "text.hint_about": { severity: "warn", desc: "A hint is about something the game does not have." },
  "text.goal_missing": { severity: "warn", desc: "The game has no goal sentence." },
  "text.goal_vague": { severity: "warn", desc: "The goal sentence does not name what the win condition requires." },
  "text.quest_giver_vague": { severity: "warn", desc: "A conversation gives a quest step without naming its target and place." },
  "text.shop_vague": { severity: "warn", desc: "A shopkeeper never names anything they sell." },
  "text.filler_line": { severity: "warn", desc: "A spoken line is only an interjection or a tic, trails off, stammers, or repeats." },
  "text.no_verb": { severity: "warn", desc: "A quest title or tracker line is not an instruction naming its target." },
  "text.region_intro": { severity: "warn", desc: "A region banner does not start with the region's name." },
  "text.wordy": { severity: "warn", desc: "Text read during play is over its soft length limit." },
  "text.small_talk": { severity: "warn", desc: "A bark or bystander line gives an instruction; small talk is never where a step is told." },
  "text.no_such_move": { severity: "warn", desc: "Boss, hint, sign or dialogue text tells the player to jump in a top-view game that has no jump (the dodge is a roll)." },
  "text.sign_repeats_banner": { severity: "warn", desc: "A sign says a sentence of its region's entry banner again, word for word." },
  "text.double_toast": { severity: "warn", desc: "A rule toasts on a stage's completion while the stage's own then-actions toast too: two toasts for one event." },
  "text.self_named": { severity: "warn", desc: "A character speaks of themselves as someone else (\"That is me\", \"<own name> waits here\", \"Talk to <own name>\")." },
  "text.foe_directions": { severity: "warn", desc: "A rival, boss in person or hostile character gives the player directions (\"Head on to ... next\")." },
  "text.unknown_place": { severity: "warn", desc: "An intro line, banner, dialogue line or sign names a place (\"at the Accuse Altar\") that matches no region, landmark, object, person or item of the game." },
  "text.xp_promise": { severity: "warn", desc: "An item description, the synopsis, the tagline or an intro line says picking up an item gives experience, fills a level bar or levels the player up; experience comes only from defeating enemies." },
  "text.cut_off": { severity: "warn", desc: "A goal, intro line, quest title, win or lose text, dialogue line or choice ends mid-phrase (on an article, preposition, conjunction or title): a clip or a dropped sentence broke it." },
  "text.wave_count": { severity: "warn", desc: "Text states a number of waves (or a wave's number) the game does not have." },
  "text.stale_name": { severity: "error", desc: "Text names a region, boss, NPC, item or landmark the game no longer has (repair removed or renamed it)." },
  "text.promise_unkept": { severity: "warn", desc: "Text promises an ability, key, quest item or upgrade the player can never get, or a mechanic the game lacks (#50: a gift nobody gives, a wrong giver or place for an item, a fight with someone nobody fights, an ability the player starts with or never needs, an object to guard that cannot be lost, an enemy never placed, an item effect its kind cannot have, a buy for something free or not sold)." },
  "text.condition_unkept": { severity: "warn", desc: "Mission text sets a condition (stay unseen, a time limit, fishing) its stage does not keep." },
  "text.count_mismatch": { severity: "warn", desc: "Text quotes a number of an item or foe (\"bring me 10 Sparks\") that is not the count the game asks of it." },
  "text.stray_place": { severity: "warn", desc: "A mission's stage line names a landmark or district the stage does not send the player to (issue #76); the text pass rewrites it from the stage." },
  "text.stray_item": { severity: "warn", desc: "A mission's description or stage line names a tool or other thing to get that none of its stages asks for." },
  "open.craft_repeated": { severity: "warn", desc: "Two story missions ask the player to make the same one-off tool, weapon, armour or station." },

  /* playtests (dynamic) */
  /* item counts: spec-level and in the built world */
  "item.count_short": { severity: "error", desc: "A gate or key needs more copies of an item than every source in the spec can ever provide." },
  "world.count_short": { severity: "error", desc: "A gate, collect or deliver needs more copies than the built world lets the player hold at that point." },
  "world.count_fragile": { severity: "warn", desc: "A count is met only if the player holds a delivery back or picks one particular dialogue choice." },
  "world.count_lowered": { severity: "warn", desc: "A count was a little above what the built world provides and was lowered to match (fixed)." },
  "world.shop_unaffordable": { severity: "warn", desc: "A shop price is above all the finite currency the player can ever hold." },
  "world.sparse_region": { severity: "warn", desc: "A region with an enemy mix holds fewer enemies than the floor for its size (RAMP): it plays as an empty walk." },
  "world.check": { severity: "warn", desc: "The world generator's own reachability check flagged a spawn, anchor or exit." },
  "playtest.softlock": { severity: "error", desc: "The bot made no progress for a long time; the location and objective are named." },
  "playtest.unreachable": { severity: "error", desc: "A place the route needs cannot be reached with real jumps and the abilities held." },
  "playtest.objective_stuck": { severity: "error", desc: "The current objective names something the built world does not provide (missing spawn, no source)." },
  "playtest.timeout": { severity: "error", desc: "The bot ran out of simulated time before finishing." },
  "playtest.lost": { severity: "warn", desc: "The bot lost the game (gave up on a fight or reached the lose state) before balance." },
  "playtest.bot_error": { severity: "error", desc: "The bot or the simulation threw during a playtest." },
  "playtest.region_hard": { severity: "warn", desc: "A region costs a mid-skill player deaths or more health than is sensible." },
  "playtest.region_trivial": { severity: "info", desc: "A region with enemies costs a mid-skill player almost nothing." },
  "playtest.shop_unaffordable": { severity: "warn", desc: "A shop's cheapest item costs more than the mid-skill bot held before the first boss fight after reaching the shop (the price is lowered to what it held when it held any: fixed)." },
  "playtest.push_stuck": { severity: "error", desc: "Careless seeded pushes left a push block where it can never reach a pressure plate, and it did not return to its start." },
  "playtest.permadeath_harsh": { severity: "warn", desc: "Permadeath where the mid-skill bot fell or came close to falling." },
  "inject.boss_phase": { severity: "error", desc: "Starting a boss fight at a phase, the fight could not be won or the phases did not advance." },
  "inject.gate_open": { severity: "error", desc: "With its requirement held, a gate did not let the player through." },
  "inject.gate_leaks": { severity: "error", desc: "Without its requirement, a gate let the player through." },
  "inject.quest_stage": { severity: "error", desc: "From the situation just before it, a main quest stage could not be completed." },
  "balance.boss_window": { severity: "warn", desc: "A boss fight stays outside the target time or health window after auto-balance." },
  "balance.failed": { severity: "error", desc: "Even after auto-balance the mid-skill bot cannot finish the game." },
  "balance.applied": { severity: "info", desc: "Auto-balance chose multipliers (see report.balance)." },

  /*
   * Open world (V1, docs/OPENWORLD.md "Static checks"). Only games with `open` get these,
   * except open.outside_open (open-world data in a game without `open`). Paths point at the
   * field to change; the pipeline's repair maps them to the briefOpen, sandbox, crafting and
   * missions sections.
   */
  "open.settings_missing": { severity: "error", desc: "A game has top_open districts but no open settings, or open settings but no top_open district." },
  "open.outside_open": { severity: "error", desc: "Open-world vocabulary or tables in a game without open settings." },
  "open.start_not_district": { severity: "error", desc: "An open world's start region is not a top_open district." },
  "open.district_missing": { severity: "error", desc: "A top_open region has no district settings." },
  "open.district_not_open": { severity: "warn", desc: "District settings on a region whose layout is not top_open (ignored)." },
  "open.home": { severity: "error", desc: "open.home is not a landmark of a district, or is not a home or safehouse point of interest." },
  "open.special_unanchored": { severity: "warn", desc: "A special region (interior, dungeon, arena) has no connection with any district, so no door leads to it." },
  "open.seal_kind": { severity: "error", desc: "A gate between two districts of a kind the world generator cannot build as a crossing." },
  "open.seal_leak": { severity: "error", desc: "A sealed district also joins another district without the gate, so the seal would leak or cut that way off." },
  "open.seal_multiple": { severity: "error", desc: "A district is sealed from more than one neighbour; a seal has exactly one crossing." },
  "open.sky_boat": { severity: "error", desc: "A district gate asks for a boat in an islands world whose channel is open sky (an airy district): no boat sails the sky." },
  "open.islands_joined": { severity: "error", desc: "The game asks for islands (open.layout islands) but in the built world two districts' land touches without a bridge between them." },
  "open.finale_open": { severity: "error", desc: "The special region the finale ends in is open from the start although no other mission needs it." },
  "open.key_opens_nothing": { severity: "error", desc: "A key item of an open world that no connection or door names." },
  "open.win_not_finale": { severity: "error", desc: "An open world's win condition is not its finale: finishing the last mission would not win, or the game could be won without it." },
  "open.mission_place": { severity: "error", desc: "A mission names no giver or place, or one outside the world." },
  "open.mission_cycle": { severity: "error", desc: "Mission requirements loop back on themselves." },
  "open.finale": { severity: "error", desc: "An open world needs exactly one finale mission, on the main chain." },
  "open.mission_locked": { severity: "error", desc: "A mission's requirements are never met in any order of play." },
  "open.giver_unreachable": { severity: "error", desc: "A mission becomes available but its giver or place can never be reached." },
  "open.stage_invalid": { severity: "error", desc: "A mission stage's refs do not suit its objective type (nothing to gather, craft, steal or chase)." },
  "open.timer_not_route": { severity: "warn", desc: "A stage timer on an objective with no route to time." },
  "open.fail_invalid": { severity: "error", desc: "A stage fail condition that cannot happen or names the wrong thing." },
  "open.recipe_input": { severity: "error", desc: "A recipe input that no block, drop, recipe or other source provides." },
  "open.station_invalid": { severity: "error", desc: "A recipe's station is not a station block the player can obtain and place." },
  "open.tool_uncraftable": { severity: "error", desc: "A tool gate's tier is not reached by the tool ladder: no tool of that kind and tier can be made from what lower tiers mine." },
  "open.supply_short": { severity: "warn", desc: "Estimated natural supply of an item (abundance x free tiles x density) is below three times what recipes and objectives need." },
  "open.unaffordable": { severity: "error", desc: "A purchase the main chain needs costs more than the story rewards before it pay." },
  "open.ammo_split": { severity: "error", desc: "Two ammo items name the same gun; the gun loads only one, so the other never loads it." },
  "open.ammo_unsourced": { severity: "error", desc: "A gun the player can get loads ammo that nothing gives, or that only missions after the one handing out the gun give." },
  "open.plan_unsourced": { severity: "error", desc: "A mission start the plan injects holds a flag or gate key that nothing a player does before it provides." },
  "wild.ref": { severity: "error", desc: "V1 survival depth: a creature, seed, crop or tame objective names something that does not exist or does not fit (a steed without a mount, a seed of a non-crop block)." },
  "wild.food": { severity: "error", desc: "V1 survival depth: hunger is on with no obtainable food, or an animal a tame objective needs is tamed with food nothing gives." },
  "wild.tame_any": { severity: "warn", desc: "V1 survival depth: a tame stage names no animal (ref empty), so the player is not told which one or where." },
  "wild.unused": { severity: "warn", desc: "V1 survival depth: something that can never be used (an animal with no food to tame it, a crop without a seed, fish without a rod)." },
  "open.wanted_ranks": { severity: "error", desc: "The wanted system's law faction is missing, not a law faction, or its ranks do not cover 1 to max stars." },
  /* X1 exploration (src/open/explore.ts) */
  "open.explore_ref": { severity: "error", desc: "open.explore, a note or an entered_building rule names an item or landmark that does not exist or is the wrong kind." },
  "open.explore_climb": { severity: "warn", desc: "Roofs can be climbed but the player never gets the climb ability." },
  "open.explore_discover": { severity: "error", desc: "A discover stage counts something the world never has enough of." },
  "life.ref": { severity: "error", desc: "A companion, or a recruit, dismiss, has_companion or world_event, names an NPC, weapon, quest or street event the game does not have (open/life.ts)." },
  "life.event_unfit": { severity: "error", desc: "A street event kind the game cannot run (no pedestrians, no hostiles, no currency...), or events switched on without kinds (warn) (open/life.ts)." },
  /* K1 clarity (open/consistency.ts): what the player is told or given disagrees with what the game can do. */
  "open.dialogue_promise": { severity: "warn", desc: "A mission giver's dialogue names a step, place or item that none of their missions has." },
  "open.drop_tool": { severity: "error", desc: "A natural block drops a tool or weapon, which skips the crafting ladder and its tool gates." },
  "open.count_unmet": { severity: "error", desc: "A collect, deliver or gather count is more than the world can ever supply." },
  "open.choice_unset": { severity: "error", desc: "A choice objective's flag is set by no dialogue choice, so the player is never asked." },
  "open.gate_promise": { severity: "warn", desc: "A mission description or act intro says a district opens, but no gated connection seals it (open/openings.ts)." },
  "text.limit": { severity: "error", desc: "Text breaks one of the four content limits (CONTENT_LIMITS)." },
  /* Story (M1, docs/FLESHOUT.md; open/story.ts) */
  "open.story_act": { severity: "error", desc: "A mission's act is outside open.story.acts, an act has no story mission, or the finale or a story mission sits outside the act order." },
  "open.story_act_order": { severity: "error", desc: "A mission requires a mission of a later act, so neither is ever offered." },
  "open.story_ending": { severity: "error", desc: "Endings with the same id, a last ending with conditions, or set_ending naming no ending." },
  "open.ending_unreachable": { severity: "error", desc: "An ending waits on a flag only a dialogue choice sets, and no story mission makes the player meet that choice before the finale's last stage (issue #40)." },
  "open.companion_early": { severity: "error", desc: "A companion can join before the first story mission that meets them (one they give, or that talks to or escorts them) (issue #80)." },
  "open.faction_shared_member": { severity: "error", desc: "Two factions list the same enemy kind as a member (issue #80)." },
  "open.key_early": { severity: "error", desc: "An item a gate asks for that a story mission hands out can also be had before that mission: from an object, a shop or a drop (issue #81)." },
  "open.story_ref": { severity: "error", desc: "A call or the rival names someone who is not an NPC of the game." },
  "open.story_tail": { severity: "error", desc: "A tail objective follows no NPC on the streets, or leads to no landmark a road reaches." },
  "open.story_no_sneak": { severity: "warn", desc: "A stage fails when the player is seen, but the player can never sneak." },

  /* C1 city depth (src/open/city.ts): side jobs and property. */
  "city.job_invalid": { severity: "error", desc: "A side job that cannot run: an unknown kind, vehicle, place, target or faction, a taxi without a vehicle, a vigilante not working for the law, a vehicle nobody can get." },
  "city.job_unnamed": { severity: "error", desc: "A mission's job stage names no job, so the sim runs any job, whatever its line says (issue #77)." },
  "city.property_invalid": { severity: "error", desc: "A property whose place is not a district landmark of poi kind property, or whose vehicle does not exist." },
  "city.buy_unaffordable": { severity: "error", desc: "A mission asks the player to buy a property the story money before it cannot pay for (a warning or note when side jobs can earn the rest)." },

  /*
   * Open-world playtests (V2, src/dynamic/open/). Per-mission runs from the solver's
   * injected starts and the survival ladder; messages name the mission, the stage, what
   * the bot was trying to reach or do and where it got stuck. Side missions and
   * activities report as warnings, story missions and the finale as errors.
   */
  "playtest.open_mission_stuck": { severity: "error", desc: "A mission run from its injected start made no progress: the stage, target and place are named." },
  "playtest.open_mission_timeout": { severity: "error", desc: "A mission run was not finished within its cap of simulated seconds." },
  "playtest.open_mission_failed": { severity: "error", desc: "A mission stage failed (timer, wrecked vehicle, escort killed...) and failed again on the retry." },
  "playtest.open_mission_lost": { severity: "error", desc: "The bot lost a mission's boss fight twice (open worlds are not auto-balanced), or the game reached its lose state." },
  "playtest.open_ladder": { severity: "error", desc: "The survival ladder run from a fresh start did not craft every tool tier within its cap." },
  "playtest.open_bot_error": { severity: "error", desc: "The open-world bot or the simulation threw during a playtest." },
  "playtest.opening_hard": { severity: "warn", desc: "In the first minutes the low-skill bot fell outside a boss region: a difficulty step a first-time player meets before learning anything (dynamic/opening.ts)." },
  "playtest.open_traffic_stalled": { severity: "warn", desc: "Over the open-world mission runs fewer than half of the driven cars near the player were moving (issue #31): traffic stands still." },
  "playtest.open_escape_failed": { severity: "warn", desc: "The bot could not lose three or five wanted stars from the first story mission's start (issue #14): a chase the player may not get out of." },
  // A warning for now: the sim asks for the act (the fix for stages passing on history); a stage left that is
  // already true when it begins passes harmlessly. It becomes an error again when compile drops the common
  // shapes itself, so that it does not cost most jobs a second full playtest.
  "playtest.open_stage_unplayed": { severity: "warn", desc: "A stage of a story mission or the finale began and passed within one step of the simulation, so the player never played it (a talk to someone already talked to, an escape with nothing in pursuit)." },
  "playtest.open_finale_home": { severity: "info", desc: "The finale was played from its planned start at home after getting stuck on the way from the previous mission's end (the repair ladder's last rung)." },
  "playtest.open_finale_no_win": { severity: "error", desc: "The bot finished the finale mission and the game was not won." },
  "playtest.open_static_only": { severity: "info", desc: "Missions not played for lack of time; they were checked statically only." },

  /* visual states (the visual plan, docs/PIPELINE.md) */
  "visual.state_uncovered": { severity: "warn", desc: "A state the game's mechanics can reach (a wreck, an explosion, a status, a broken object) that has neither a runtime stand-in nor art." },
  /* the human stage (dynamic/human/): the game as the chosen difficulty's player meets it */
  "human.boss_hard": { severity: "error", desc: "The difficulty's human profile does not beat a boss within a person's patience on enough seeds, even after balancing for it." },
  "human.boss_unmeasured": { severity: "warn", desc: "The human stage's wall-clock limit ran out before a boss could be fought by the human profile: the game is unproven for its difficulty (report.human.verdict), which no repair of the game can change." },
  "human.boss_floor_hard": { severity: "error", desc: "A boss is still short of the difficulty's first-try range with its multipliers (or its adds') at their floor, or easing them further changed nothing: the fight itself must change (the pipeline's ladder takes out summons, then lowers the boss's tiers)." },
  "human.boss_floor": { severity: "warn", desc: "A boss is inside the difficulty's window only with a multiplier at its floor (HUMAN_STEER, HUMAN_ADDS.floor): something else in the arena (its summons, the region's other enemies) does the damage." },
  "human.boss_unmet": { severity: "warn", desc: "A boss the game requires (the win condition, a boss gate or a main quest's defeat stage) was never met by the main playthrough. Error when the win condition names it; it is then fought from an injected situation and balanced like the others." },
  "human.boss_trivial": { severity: "warn", desc: "The difficulty's human profile wins a boss at the first try on every seed losing almost nothing, even after balancing for it." },
  "human.kept": { severity: "info", desc: "A revision kept a boss's stored multipliers (VerifyOptions.keep): the edit did not touch it and the human profile did not find it too hard at them (an easy fight, or one the budget could not fully judge, is kept too). See report.kept." },
  "human.balanced": { severity: "info", desc: "A boss was brought into the difficulty's window for its human profile (see report.balance)." },
  "human.region_hard": { severity: "warn", desc: "A region outside a boss fight cost the human profile more falls than the difficulty allows; its enemies' damage was lowered." },
  "human.jump_tight": { severity: "warn", desc: "A jump on the way was missed repeatedly by the human profile: it needs near-perfect timing." },
  "human.timer_tight": { severity: "warn", desc: "A timer (the game's time limit, a stage or mission timer, nightfall) runs out on the human profile at a person's pace." },
  "human.shop_unaffordable": { severity: "warn", desc: "A shop good the way needs (a key, a weapon or ability a gate asks for, an item a quest wants) cost more than the human profile had in hand when it first needed it. Reported, not repaired: the first moment of need is normally before any saving, and the run cannot tell saving up first apart from a price out of reach (code review 5, M3)." },
  "human.shop_tight": { severity: "warn", desc: "A shop good the way needs took more of what the human profile had in hand when it needed it than the difficulty allows (HUMAN_SHOP.need); the price is lowered to that share (fixed)." },
  "human.shop_named": { severity: "warn", desc: "A shop good the brief names costs more than the difficulty's share (HUMAN_SHOP.named) of all the currency the human profile took in before the next boss after reaching the shop; the price is lowered to it (fixed)." },
  "human.shop_cheap": { severity: "warn", desc: "The human profile took in many times (HUMAN_SHOP.rich) what everything the shops sell costs together: money buys nothing worth having. Not fixed: prices are never raised by verification." },
  "human.waves_thin": { severity: "warn", desc: "A waves region's late waves took the human profile less of their time to clear and less health than the difficulty's window (HUMAN_WAVES): the waves do not grow into a threat. Not steered: no balance key changes a wave's size." },
  "human.waves_hard": { severity: "warn", desc: "A waves region cost the human profile more falls than the difficulty allows or more health per late wave than its window (HUMAN_WAVES); the wave enemies' damage was lowered once (not played again with it)." },
  "human.over_budget": { severity: "warn", desc: "The human profile needed much longer than the game's stated length." },
  "human.stuck": { severity: "warn", desc: "The human profile's whole playthrough did not finish although the mid-skill bot's did." },
  "human.unproven": { severity: "info", desc: "Part of the human stage did not run for lack of time; what ran is in report.human." },
  "human.calibrated": { severity: "info", desc: "The difficulty's human profile was adjusted to real play (telemetry/calibration.json); the message lists which parameters moved and by what factor." },

  /* checklist and pipeline */
  "checklist.fail": { severity: "error", desc: "A brief checklist requirement is not met." },
  "peace.enemy_hurts": { severity: "warn", desc: "A regional game that promises no fighting places an enemy, and every regional enemy can hurt the unarmed player (a warning: a stored spec is not rebuilt; compile and the peace repair remove them)." },
  "verify.solver_disagrees": { severity: "info", desc: "A playtest won a game the progression solver calls unwinnable (win.unreachable). A warning when the sim outranks the solver (outrank.ts): every whole run won and, for progress.softlock, the solver's path played in the sim leaves the stage completable; the claim then no longer blocks." },
  "verify.playtests_skipped": { severity: "info", desc: "No playtest stage ran; the report reflects static checks only." },
  "verify.stage_failed": { severity: "error", desc: "A verification stage threw." },

} as const satisfies Record<string, { severity: Severity; desc: string }>;

export type IssueCode = keyof typeof CODES;
