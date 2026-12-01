/**
 * Open worlds: missions and their order, districts, vehicles, the wanted
 * level, factions, the survival ladder, home and nights (docs/OPENWORLD.md).
 *
 * These cards use open-world vocabulary that is enabled as the simulation
 * ships it; they serve only the open-world genres, and `selectPatternCards`
 * never returns them for any other game.
 */
import { card, type PatternCard } from "./card";

export const OPEN_CARDS: readonly PatternCard[] = [
  card({
    id: "first_mission_next_door",
    title: "The first mission is next door",
    learnedFrom: ["Grand Theft Auto III", "Red Dead Redemption", "Minecraft"],
    genres: ["city_sandbox", "survival_sandbox", "open_adventure"],
    tags: ["onboarding", "open_world", "missions", "core"],
    view: "top",
    principle:
      "A big world is frightening in its first minute. The best open worlds hand the player one marker a short walk away, a giver with a plain ask, and a first job that teaches one new system inside a safe district. The player learns to move, to read the map and to take a mission before the world opens up around them.",
    apply:
      "Put the home landmark (`safehouse` for a city, `home` for survival) and the first giver in the start district, at most one street apart. The first story mission has two or three stages and uses one new system: a city opens with `steal` (a parked vehicle next to home, driven back to the giver, which also shows one wanted star), survival with `gather` then `craft` at home, a core adventure with `talk` and `reach` a landmark in the start district. Give it a small reward that the second mission needs (a gun, a tool, a mount). Make the second mission's giver the same character so the player knows where to go back to.",
    avoid:
      "A first mission across the map, or one that asks for driving, combat, the wanted level and crafting at the same time.",
  }),
  card({
    id: "story_mission_opens_a_place",
    title: "Every story mission opens something",
    learnedFrom: ["Grand Theft Auto III", "Red Dead Redemption", "Terraria"],
    genres: ["city_sandbox", "survival_sandbox", "open_adventure"],
    tags: ["missions", "gating", "open_world", "progression"],
    view: "top",
    principle:
      "A mission chain feels like progress when each finished job changes the map: a new district, a new weapon, a gang that now waves you through, a tool that breaks a seal. The player sees the world grow because of what they did, and always knows what the last job unlocked.",
    apply:
      "Write five or six story missions plus a finale mission. Give each a visible payoff: a reward action (`give_item` a weapon or tool, `set_flag` that a `flag` gate on a district connection needs, `add_rep` with a faction) or a tool tier that a `tool` gate needs. Seal one district per act behind a gate the chain opens: flag gates for cities and adventures, `tool` gates (pick tier 2, then 3) for survival. Mission N requires mission N-1 (a `quest` gate); activities require the first story mission. Say the payoff in the mission's description: what, where, what you get.",
    avoid:
      "Missions whose only reward is money, a sealed district nothing opens, or a chain that never leaves the start district.",
  }),
  card({
    id: "heat_with_a_way_out",
    title: "Escalating heat with a clear way out",
    learnedFrom: ["Grand Theft Auto III", "Sleeping Dogs"],
    genres: ["city_sandbox"],
    tags: ["wanted", "tension", "open_world"],
    view: "top",
    principle:
      "A wanted level is exciting because it escalates and fair because it can always be shaken. Each star brings a harder response, but breaking line of sight and leaving the search circle always works, and a garage is a paid shortcut. The player chooses how much trouble to start.",
    apply:
      "Give the `law` faction members that rise in threat per star: a `chaser` at one star, a `shooter` with a car at two or three, a `shielded` unit at four, a `sniper` at five, and its siren vehicles (`car` and `heavy`). Teach the wanted level inside an early mission: a stage with `add_wanted` 1 or 2 in its begin actions followed by an `escape` stage, never more than two stars before the third story mission. Put a `garage` landmark in the home district. Use `wanted` as a fail condition only for stealth stages.",
    avoid:
      "Five stars on the first mission, enforcers that spawn in view, or chases with no garage and no way to break sight.",
  }),
  card({
    id: "rest_between_chases",
    title: "A quiet mission after a loud one",
    learnedFrom: ["Red Dead Redemption", "Mafia", "Valheim"],
    genres: ["city_sandbox", "survival_sandbox", "open_adventure"],
    tags: ["pacing", "missions", "open_world"],
    view: "top",
    principle:
      "Open-world chains breathe like a film: a chase, then a walk with a character; a battle, then building at home. Alternating intensity keeps big moments big and gives the story room to land. Players remember the quiet ride as much as the shootout.",
    apply:
      "Order story missions loud, quiet, loud. Loud stages: `chase`, `escape`, `destroy` with a stage timer, `defeat`. Quiet stages: `escort` on foot, `talk`, `drive` to a scenic landmark without a timer, `build` at home. Put timers only on route objectives (`race`, `drive`, `steal`, `chase`, `deliver`), never on two missions in a row. Give the quiet mission the story reveal or the choice.",
    avoid:
      "Six timed chases in a row, or a timer on a stage whose route the player has never seen.",
  }),
  card({
    id: "vehicles_match_distance",
    title: "Vehicles that fit the distances",
    learnedFrom: ["Grand Theft Auto III", "Red Dead Redemption", "Crazy Taxi"],
    genres: ["city_sandbox", "open_adventure"],
    tags: ["vehicles", "open_world", "exploration"],
    view: "top",
    principle:
      "Vehicles exist because the world is big enough to want them. A good set covers the jobs: something nimble to start, something fast to earn, something heavy to steal, and a mission vehicle that makes a job memorable. The theme picks their look; the distances pick their kinds.",
    apply:
      "Give the player a starting vehicle parked at home: a `bike` or `car` in a city, a `mount` in a fantasy land, a `boat` on islands. Offer a `fast_car` (or a faster `mount`) for a price tier of 3 or 4 at a `garage` or as an activity reward. Use a `heavy` vehicle as a `steal` target and a `fast_car` as a `chase` target. Use `boat` and `hover` only when districts have water, and a `vehicle` gate only when the theme needs one. Size the world M for most games; L only with fast vehicles.",
    avoid:
      "A huge world on foot, eight vehicles that all drive alike, or boats in a world with no water.",
  }),
  card({
    id: "tool_tier_is_the_key",
    title: "The tool tier is the key",
    learnedFrom: ["Minecraft", "Terraria", "Valheim"],
    genres: ["survival_sandbox"],
    tags: ["crafting", "gating", "open_world", "survival"],
    view: "top",
    principle:
      "In a survival ladder each new tool is both an upgrade and a key: the stone pick mines what the wooden one cannot and breaks the seal on the next district. Every tier is a short loop of gather, craft, place, and the player always knows which material and which station come next.",
    apply:
      "Plan three tiers of `pick` (tier 1, 2, 3) and optionally `axe`. Tier 1 is crafted from wood at a `station` block placed at home; tier 2 from `rock` drops mined with tier 1; tier 3 from smelted `ore` mined with tier 2 at a furnace `station`. Seal each later district with a `seal` block and a `tool` gate (pick tier 2, then 3). Keep recipe input counts small (1 to 4, at most 8 for a key item) and abundance 2 to 4 for anything the chain needs, so each tier takes minutes. Missions mirror the ladder: `gather`, `craft`, `build` the station, `craft` the next tool, `reach` the sealed district.",
    avoid:
      "A tier with nothing new to mine, a station that no recipe makes, or counts of twenty logs.",
  }),
  card({
    id: "home_is_the_anchor",
    title: "Home is the anchor",
    learnedFrom: ["Valheim", "Minecraft", "Don't Starve"],
    genres: ["survival_sandbox", "open_adventure"],
    tags: ["base", "open_world", "safety"],
    view: "top",
    principle:
      "A home base gives a wild world a centre: the place where the bed, the stations and the stored things are, where nights are safe and every expedition starts and ends. Players care about a place they built, and the loop of leaving and returning is what makes the far districts feel far.",
    apply:
      "Make the home landmark a `home` (survival) or `safehouse` point of interest in the start district with a safe district setting. The second mission builds it: `build` walls and a `bed` block (with object `bed`) at home. Recipes that need a `station` send the player home; place stations through `build` objectives counted at home. Later missions start and end with the same giver at home.",
    avoid:
      "A home that is never used again after the first night, or stations scattered so the player never returns.",
  }),
  card({
    id: "night_pressure_light_answer",
    title: "Night is pressure, light is the answer",
    learnedFrom: ["Minecraft", "Don't Starve", "Valheim"],
    genres: ["survival_sandbox"],
    tags: ["night", "tension", "open_world", "survival"],
    view: "top",
    principle:
      "The day-night cycle turns a calm world into a clock. Night brings creatures that are only out in the dark, and the answers are things the player makes: light, walls and a bed. Pressure with a craftable answer is fair, and the first safe night feels earned.",
    apply:
      "Set nights to tier 2 or 3, never 4 or 5 before the player can make a bed. Give night creatures (`chaser`, `flyer`) a `night` spawn time and keep the home district safe. Add a `light` block (torch) crafted from early materials and a `bed` block, and teach them in the second mission. Add a `night_began` rule with a hint that names the answer, and a `time_of_day` rule at dusk that warns while the shelter mission is not done.",
    avoid:
      "Deadly nights in the first ten minutes, or night creatures that ignore light.",
  }),
  card({
    id: "activities_pay_into_purchases",
    title: "Activities pay into the next purchase",
    learnedFrom: ["Sleeping Dogs", "Saints Row 2", "Crazy Taxi"],
    genres: ["city_sandbox", "open_adventure"],
    tags: ["activities", "economy", "open_world"],
    view: "top",
    principle:
      "Side activities are worth repeating when they feed something the player wants: the shotgun in the window, the fast car at the garage. Short, repeatable jobs with a clear payout turn the world between story missions into a place to play rather than to cross.",
    apply:
      "Offer two or three activity missions that repeat: a `race` from a `race_start` landmark with a stage timer, timed `drive` deliveries between two districts, a `defeat` turf fight against a gang's members. At most one activity per district. Give each a money reward tier of 1 or 2 so two or three runs buy a price-tier-3 item. Require the first story mission so they appear after the basics. Sell what they pay for at a shop or `garage` in the home district.",
    avoid:
      "Activities that pay nothing worth buying, or so many that the map is all markers.",
  }),
  card({
    id: "rival_gangs_as_a_choice",
    title: "Rival gangs as a choice",
    learnedFrom: ["Grand Theft Auto III", "Saints Row 2", "Sleeping Dogs"],
    genres: ["city_sandbox"],
    tags: ["factions", "choices", "open_world"],
    view: "top",
    principle:
      "Two rival gangs make a city political. Helping one hurts the other, and reputation decides who shoots on sight. The player feels their choices in the streets: a district that was safe becomes dangerous, an ally's turf becomes a refuge.",
    apply:
      "Write two `gang` factions that are rivals, each holding one or two turf districts and starting neutral. Missions for one give it `add_rep` and take reputation from the other in their reputation changes. Make one gang the finale's enemy and the other the ally whose giver offers a late mission. Use `rep` conditions in rules for banners when a gang turns hostile. Keep the home district nobody's turf.",
    avoid:
      "Gangs that are hostile everywhere from the start, or reputation that never changes who attacks.",
  }),
  card({
    id: "finale_uses_every_system",
    title: "A finale that uses every system",
    learnedFrom: ["Grand Theft Auto III", "Terraria", "Valheim"],
    genres: ["city_sandbox", "survival_sandbox", "open_adventure"],
    tags: ["finale", "boss", "open_world", "missions"],
    view: "top",
    principle:
      "The last mission is the final exam of the whole world. It asks for the systems the player learned along the way, in one run: drive across the city under pressure, fight through guards, beat the boss; or carry the crafted key through the far district into the lair. Nothing new is taught at the end.",
    apply:
      "Make the finale mission require the last story mission. A city finale: `reach` the finale region (a `top_dungeon` building behind a `flag` gate) and `defeat` the boss, whose `summon` uses the rival gang's members. A survival finale: `craft` the key item from the rarest `ore`, `reach` the lair (a `key` gate) and `defeat` the boss, whose summon uses the night creatures. An adventure finale: ride to the finale region and `defeat` the boss. Set the win condition to the finale mission or the boss.",
    avoid:
      "A finale that introduces a new system, or one the player can reach before the story missions open it.",
  }),
  card({
    id: "districts_with_identity",
    title: "Districts with their own identity",
    learnedFrom: ["Grand Theft Auto III", "Red Dead Redemption", "The Legend of Zelda: Breath of the Wild"],
    genres: ["city_sandbox", "survival_sandbox", "open_adventure"],
    tags: ["level_design", "open_world", "exploration"],
    view: "top",
    principle:
      "A seamless world still needs places with names and characters. Each district has its own look, its own danger, a service or a person, and a landmark you can see from far away, so the player can say where they are and where they are going without the map.",
    apply:
      "Write four to six `top_open` districts with contrasting styles (`oldtown`, `harbor`, `downtown`, `wilds`, `highlands`) and biomes. Give each two to four named landmarks with a point-of-interest kind: one service (`shop`, `garage`, `armory`, `clinic`, `workshop`) or a giver's spot (`hangout`, `camp`), and one sight (`tower` or `landmark`). Put the finale in a separate region (`top_dungeon` or `top_arena`) entered from a district. Give every district a banner line that names what is there.",
    avoid:
      "Districts that differ only by name, or a district with no named place in it.",
  }),
];
