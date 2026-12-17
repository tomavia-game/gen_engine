# Last Ferry Out (last-ferry, round D)

**Asked:** a zombie port city as an open world, 18+, tough, first person. Scavenge, craft and barricade, then get your sister onto the last ferry. Made on the live Milestone 4 build. Game `r4zx9szfzm9mz7wx`, job `32uvjdt2ay5nqdf5`, simulation version 3, open world (both families), 3D. Published after 714 s and $3.06, with 13 missions and nine changes told to the creator. The visual check was skipped ("behind"). Data: [data/last-ferry/](data/last-ferry/); bundle: [bundles/last-ferry.json](bundles/last-ferry.json). This is the game that failed to build in round C (#216). Round D built it, and the lead closed #216 as confirmed.

**Verdict.** The bots play it whole: all 10 story missions, the finale and the 3 side jobs in one chain, 2 deaths. A person following the guide is lost in the first mission. The stage asks for Scrap from Scrap Heaps, but the game has no pick to mine them, and the recipes loop Planks into Scrap and back. The guide sends the new player across the city into the villain's warehouse to break post boxes, then asks them to "Make 2 Planks" with no Scrap. Night fell at 0 of 6. After that the story reads well: a choice about Hal's bite, a tail, a fuel decision and a finale at the terminal. But two of its stages pass the moment they begin, one of them the escape.

## How it was played

- **Bot play** (`scripts/study/botplay.ts`, play seed 745874125): story 10/10, the whole chain in one go; side 3/3; 2 deaths, both in the finale. The survival ladder reaches the Crowbar at 261 s and the Bolt Cutters at 381 s. Traffic is 93% moving.
  - Two stages were **never seen active**: Crane Nine's 3rd, "Escape Teague's Crew", and Whose Fuel's 3rd, "Bring 3 Fuel Cans to Captain Odile". Each passed the tick it began.
- **Live play, guide mode, from the start** (first person, 3D, 640x360), twice:
  - The first run could not get off the scooter at the Harbor Office door ("Get off to go in. You cannot ride inside."). That is a limit of the script, so I widened its on-foot steps to break, chop, gather, craft, build and place (`scripts/study/live/travel.mjs`).
  - The second run played 8 sim minutes of the first mission: from the workshop to the Harbor Office and Teague's Warehouse at Fishgut Docks, two radio boxes broken, back to Rope Street. It stopped at nightfall with "Make 2 Planks" and the stage at 0/6.
- **Live play from the bot's nine mission starts** (80 sim s each, 16 wall minutes): Saint Brin Clinic through to the finale's terminal. 2 deaths:
  - burned in the Spill Yards ("It cost you 114 Scraps");
  - a Looter Brute's body contact in Pier Twelve Terminal, struck during its cone attack.
- **Node:** the vehicles' top speeds under simulation versions 1 and 3 (below).

## The first mission, as a person meets it

1. **Hal Brody** (in the workshop): "Gather 6 Scraps on Rope Street. Build a Workbench and a Plank Barricade at Varga Workshop." Hal's call: "Dig through the Scrap Heaps. Don't stay in the open long. They hear you."
2. **The tracker** says "Chop 6 Scraps on Rope Street." (the engine's verb for the stage), 0/6. **NEXT:** "Break the Looter Radio Box in the Harbor Office at the Fishgut Docks to get a Scrap. A Hatchet needs 3 Scraps. You have 0." **HOW:** "Aim at it and press J to fire until it breaks." The player holds a Pipe Wrench, a melee weapon.
3. **The map** routes the first step out of Rope Street to the Harbor Office in Fishgut Docks: `img/last-ferry-01-map-first-scrap-harbor-office.webp`.
4. **Inside Teague's Warehouse** (the villain's base, in the first mission of act 1): a lawn for a floor, with dock cranes and street lamps standing indoors. The "Looter Radio Box" is a red post box (`img/last-ferry-03-warehouse-grass-post-box.webp`).
5. **Back on Rope Street at 17:50:** "Make 2 Planks. A Scrap needs 2 Planks. You have 4." The player holds 4 Planks and 0 Scrap. A Plank costs 1 Scrap, so the step cannot be done. The guide stays on it through nightfall (`img/last-ferry-04-make-planks-loop-night.webp`, 21:52, Day 1, 0/6).

**Why, from the published spec** (`bundles/last-ferry.json`, `recipes` and `open.blocks`):
- Scrap Heaps need tool `pick`, tier 1. **No item in the game is a pick.** The recipe named `r_wood_pick` makes **1 Scrap** from 2 Planks and 2 Cloth Rags.
- Planks are made from Scrap (`r_plank`, `r_barricade`: 1 Scrap gives 2 Planks).
- Fallen Street Trees need an `axe` and drop 3 Scrap. The Hatchet (`street_axe`) costs 3 Scrap at a Workbench, and the Workbench costs 4 Planks and 2 Scrap.
- The only Scrap without a tool is in two breakable radio boxes in Fishgut Docks, inside the Harbor Office and Teague's Warehouse.
- Two cooking recipes turn 1 Scrap into Roast Rat (`cook_roast_rat`, and `cook_roast_gull`, which also makes Roast Rat).

This looks like the cause #196 names (`recipeOutput` falls back to the nearest name, so a model's pick recipe became something else), seen again on a new game; the build record would settle it. Stream K's `settleToolTiers` (`7fbe7318`) checks tool tiers that exist, so it did not help here: no pick tier exists at all. The bot passes because its planner finds the radio boxes and the Hatchet. The guide does not: it follows the Plank-to-Scrap recipe round in a loop, which is #217's fault (the planner follows a recipe that loops back on itself) moved from the bot to the player's guide. Filed as **#279** (the recipes and the first stage) and **#280** (the guide's loop).

## The rest of the story (from the mission starts)

- **Saint Brin Clinic:** Dani: "Ines! Defeat the Screamer in Kettle Hill. Its shrieks keep calling Shamblers to the clinic." Then a real choice: "Hal is hiding a bite under his sleeve. I saw it. He is turning, Ines. Tell me what to do." The options are "Let Hal stay at Varga Workshop" and "Send Hal away into the rain". The answer is remembered: "Then he stays. He can help barricade at night." (`img/last-ferry-05-dani-choice.webp`). This is the best writing of the round.
- **A Pistol from Marla:** Marla's shop lines are a filled-in template: "Pistol is a gun. Patched Vest and Slicker Plate Vest soak hits. Prices on the board."
- **Crane Nine:** "Defeat 4 Looter Gunmen", then "Pick up Bolt Cutters". The third stage, **"Escape Teague's Crew"**, spawns three Looter Gunmen and passes on the same tick: the bot's report says its objective already held as it began (the game's wanted level has no faction, `open.wanted.faction` is empty, which is the likely reason; not established). The escape is never played (**#281**).
- **Decide Who Gets the Fuel:** talk to Teague, talk to Captain Odile. The third stage, **"Bring 3 Fuel Cans to Captain Odile"**, passes the tick it begins for a player who already holds 3 cans and hands over the Ferry Ticket. Its 3-minute timer never shows (#281).
- **Finale, Pier Twelve Terminal:** "Defeat every enemy in Pier Twelve Terminal (8 left)", Teague, then the Ferry Ramp. The terminal's floor is grass too. A flat picture of a rope coil fills half the first-person view, and the minimap is an empty circle there (`img/last-ferry-06-terminal-grass-rope-minimap.webp`, **#282**).

## The round's checks on this game

- **#216** (the first mission's Scrap behind a Workbench made of Scrap): the lead closed it because the game built. By play, the build fault is gone but **the loop a player meets is not**: see #279 and #280.
- **#217** (the bot's crafting planner loops): **confirmed for the bot.** The bot passes the first mission in 127 s, and the survival ladder reaches both tool tiers. The same loop now shows in the guide (#280).
- **#218** ("Find the Scrap in Ferry Terminal" sends the player to the locked finale district): **confirmed.** The stage line names Rope Street and the giver's lines say Scrap Heaps; no line points at Pier Twelve Terminal. What the guide does instead is #279.
- **#219** (the Shambler in the friendly ferry crew): **confirmed by the spec.** The one faction, Teague's Crew, lists only the Looter Gunman and the Looter Brute; the Shambler, Night Crawler, Bloater, Screamer and Spitter belong to no faction. In 20 minutes of live play no Shambler came near the script, and both deaths were from other causes, so play adds nothing for or against.
- **Simulation version 3, driving:** **confirmed in Node.** The sprint is 8.70 tiles/s. At version 1 the Bread Van tops out at 9.75 by its tier, at version 3 at 13.05, which is 1.5 times the sprint (`SIM_DRIVE_FLOOR`). The scooter (14.3), the hatchback (16.0), the coupe (31.25) and the skiff (13.6) were already above the floor. The bot drove the Bread Van for 14.6 s in "Bread Van Run". The live script walked every trip, so driving was not seen in the browser.
- **Simulation version 3, the escape rule** (`SIM_ESCAPE_ALIVE`): **not shown by this game.** Its one escape stage passes the tick it begins (#281), so a knockout or an arrest during an escape never has a chance to count.
- **#239** (a steering wheel on a horse in first person): the scooter shows handlebars and fists (`img/last-ferry-02-scooter-get-off-fire-with-wrench.webp`). As fixed.

## HUD, from the live runs (19 findings, all minor)

- The "Eat Canned Food ×N" chip overflows its box (210 px of text in 146) every time it shows.
- "Warmth" overflows its label.
- The tracker's "THEN" line cuts every next mission's text with an ellipsis.
- "Act 1 of 3" is drawn over the What Now and shop screens.
- The minimap overlaps the left column of meters.

These are known families (#140); no new issue.

## Issues

| Key | Number | Severity | What |
|---|---|---|---|
| d-lf-01 | #279 | major | The first stage asks for Scrap from Scrap Heaps that no tool can mine. The "wood pick" recipe makes Scrap, and the first Scrap is in the villain's warehouse across the city (#196 and #216 again) |
| d-lf-02 | #280 | major | The guide loops "Make 2 Planks" with 4 Planks and 0 Scrap through nightfall (#217's loop, in the guide) |
| d-lf-03 | #281 | major | "Escape Teague's Crew" and "Bring 3 Fuel Cans" pass the tick they begin, and no check stopped it (#39) |
| d-lf-04 | #282 | minor | Grass floors in Teague's Warehouse and the terminal; a post box for a radio box; a flat rope coil filling the first-person view; an empty minimap in the finale |
