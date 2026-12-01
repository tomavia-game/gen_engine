---
name: side-activities
description: Use when writing an open world's side missions and repeatable activities (races, timed deliveries, turf fights, collections, base lighting): short, repeatable, rewarding into purchases, at most one per district, each offered at a named place after the first story mission.
---

# Side activities

## Principle

Between story missions the world needs small things to do. An activity is a short job the player can repeat for a reward they want: a race for the money to buy a fast car, a delivery round, a turf fight that wins a gang's favour, torches around home for a new recipe. It starts at a named place, explains itself in one line and is over in a minute or two.

## What it decides

- Which activities and side missions exist, where they start and what they pay.

## Hard rules

1. **Two or three activities and at most two side missions.** Activities have kind `activity` and repeat; side missions have kind `side` and do not.
2. **One activity per district at most,** started at a named landmark (a `race_start`, a depot, a camp) or by a giver standing there.
3. **Short and single-purpose:** one or two stages. A `race` from a start landmark to a finish with 4 to 8 checkpoints and a timer; a `drive` delivery to one or two landmarks with timers; a `defeat` fight against n members of a gang (3 to 6) in its turf; a `build` of n torches at home; a `gather` of a plant.
4. **Rewards feed purchases or recipes:** money reward tier 1 or 2 so a few runs buy a price-tier-3 item; reputation with a gang; `unlock_recipe` for an optional weapon or tool.
5. **Require the first story mission,** so they appear after the basics are taught.
6. **Races give the car when the player may not have one:** a begin action `give_vehicle` of a fast vehicle at the start line.
7. **Text: what, where, what you get.** "Race a borrowed Red Comet from Dockside Start through six checkpoints to Beacon Point before the clock runs out. Pays cash every time you win."

## Checklist

- [ ] Two or three activities, at most two side missions?
- [ ] At most one activity per district, each starting at a named place?
- [ ] One or two stages each, with timers only on races and deliveries?
- [ ] Rewards the player can spend or use?
- [ ] Each requires the first story mission?

## Examples

- Before: five races in one district.
  After: one race in Gull Docks, timed deliveries from the Parcel Depot in the Lantern Quarter, a turf fight on the Mirror Mile.
- Before (activity): "Win races to become a legend."
  After: "Dockside Sprint: race from Dockside Start to Beacon Point through 6 checkpoints. Pays cash every win."
- Before (survival side mission): "Make the clearing nicer."
  After: "Place 6 torches at your clearing. Thistle teaches you to forge an iron sword."
