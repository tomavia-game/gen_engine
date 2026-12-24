---
name: side-activities
description: Use when writing an open world's side missions, repeatable activities, side jobs (taxi, courier, vigilante, bounty, rampage), places to buy and street events: short, repeatable, rewarding into purchases, at most one per district, each offered at a named place after the first story mission, and never needed by the story unless a stage names them.
---

# Side activities

## Principle

Between story missions the world needs small things to do. An activity is a short job the player can repeat for a reward they want: a race for the money to buy a fast car, a taxi shift, a bounty on a gang boss, a loft to buy as a new safehouse, torches around home for a new recipe. It starts at a named place, its name says what it is, and it is over in a minute or two. None of it is ever what stands between the player and the story.

## What it decides

- Which side missions and activities exist (one or two per act), where they start and what they pay.
- Side jobs (`jobs`), places to buy (`properties`) and which street events happen.

## Hard rules

1. **One or two pieces of side content per act;** at most two side missions in the game. Activities have kind `activity` and repeat; side missions have kind `side` and do not.
2. **One activity or side job per district at most,** started at a named landmark (a `race_start`, a depot, a camp, a landmark of kind `job`) or by a giver standing there.
3. **Short and single-purpose:** one or two stages. A `race` from a start landmark to a finish with 4 to 8 checkpoints and a timer; a `drive` delivery to one or two landmarks with timers; a `defeat` fight against n members of a gang (3 to 6) in its turf; a `build` of n torches at home; a `gather` of a plant.
4. **Side jobs (cities only)** are the engine's repeatable loops: `taxi` (a car), `courier` (a van, and the parcel item it carries), `vigilante` (works for the law, against a gang's members), `bounty` (a gang's member), `rampage` (a gang with members). Each starts at a landmark of kind `job`. Pay tier 2, 3 for bounty and vigilante. Name it for the work: "Night Cab", "Parcel Run", "Bounty Board".
5. **Places to buy (cities):** each at a landmark of kind `property`. A first safehouse at price tier 1 or 2, offered after the first or second story mission; later places tier 3 to 5; income tier 0 to 2. A purchase a story stage asks for (`buy`) must be affordable from story money or a job open by then.
6. **Street events** happen by themselves: in a city choose from a mugging, an ambush, a supply drop, a travelling trader and a stranded traveller, at tier 2 or 3; in a survival world only an ambush or a supply drop, at tier 1 or 2. The engine writes their text and rewards; the game only chooses them.
7. **Rewards feed purchases or recipes:** money reward tier 1 or 2 so a few runs buy a price-tier-3 item; reputation with a gang; `unlock_recipe` for an optional weapon or tool; armour from a shop.
8. **Require the first story mission,** so they appear after the basics are taught.
9. **Races give the car when the player may not have one:** a begin action `give_vehicle` of a fast vehicle at the start line.
10. **Text is a name and a reason, and the reason may be left out.** The title is what the locals call it ("Round the Ice House"). The description is one sentence of why anyone bothers: "The ice house foreman times everybody and writes it on the wall." The engine shows the route, the clock and the pay. A giver offers it in one ordinary sentence.

## Checklist

- [ ] One or two side missions or activities per act, at most two side missions in all?
- [ ] At most one activity or side job per district, each starting at a named place?
- [ ] One or two stages each, with timers only on races and deliveries?
- [ ] A first safehouse at a low price after the first or second story mission?
- [ ] Street events that fit the family?
- [ ] Rewards the player can spend or use; each requires the first story mission?
- [ ] Title is a name, description is one sentence of why?

## Examples

- Before: five races in one district.
  After: one race in Prawn Quay, the Night Cab job from the Cab Rank in Canning Street, the Bounty Board on Exchange Row.
- Before (activity): "Win races to become a legend."
  After: "The ice house foreman times everybody and writes it on the wall."
- Before (property): the Penthouse at the top price tier, offered at the start.
  After: "Net Loft" (price tier 2, a safehouse with a parking spot) after mission two; "Exchange Row Penthouse" (price tier 4, income tier 2) in act three.
- Before (survival side mission): "Make the clearing nicer."
  After: a `build` of 6 torches at home that unlocks the iron sword recipe, titled "Six Torches".
  After (description): "Old Berit fell over the chopping block last night, and says it's too dark out there."
