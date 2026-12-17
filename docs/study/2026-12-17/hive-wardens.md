# Sting Operation (hive-wardens, round D)

**Asked:** a boss rush, tough. Made on the live Milestone 4 build. Game `nupfxsb55xw9vxrn`, simulation version 3, side view. Published as "Sting Operation" after 151 s and $1.16. The hero is Tansy, a small beekeeper with a Honey Dipper and a Smoker. You fight the Thorn Beetle, the Mantis Duchess and the Hornet Queen, after a short porch with Granny Comb. Data: [data/hive-wardens/](data/hive-wardens/); bundle: [bundles/hive-wardens.json](bundles/hive-wardens.json).

**The creator was told:**
- a door the story opens now stays shut until then;
- the Sleepy Slug, the Thorn Beetle and the Hornet Queen hit much harder than written, because they were too easy for a tough game;
- the Hornet Queen has about half her written health. The test player (practised) "beat Hornet Queen on the third try and finished in about 6 minutes".

**Verdict.** A clear, short boss rush whose fights read well, and **the boss body rule holds**: across 79 hits taken in three live boss fights, none came from a boss's body at rest. Three things in it mislead:
- the first pit is drawn as a flower meadow with its spikes below the screen;
- the collectible counter runs past its target;
- the items promise a power pick after each boss win, and the game does not clearly give one.

## How it was played

- **Bot play** (low, mid and high skill on the play seed and seeds 1 and 2): on the play seed every skill wins (low in 5:03 with 2 deaths, mid in 3:14, high in 3:02). Over all seeds 7 of 9 win. On other worlds of this spec, high on seed 1 and low on seed 2 give up on the Thorn Beetle after two tries.
- **Live play, guide mode** (640x360). Talking to Granny Comb, the script fell into the porch pit three times and died once ("The spikes knocked you down in Hive Porch"). It then could not climb the wall under the hive stand on the way to Rose Bed (the bot double-jumps it) and gave up after three stuck beats. That wall is a limit of the script's side-view jumping, not a fault of the level.
- **Live play from the bot's three boss states** (150 sim s each, with the fight log): 16 deaths, no boss won by the script. The lowest boss health reached was 61/749 on the Thorn Beetle, 474/922 on the Duchess and 126/315 on the Queen. The script dodges badly in side view; the bot and the pipeline's test player both win.
- **Fight-log reading** (`scripts/study/live/fights.mjs`, `bosstable.mjs`). I fixed two faults of the reader in this round:
  - it named the player's own Smoker cloud ("aura", team player, no damage) as the cause of 58 hits;
  - it called a resting boss 4 tiles away "body contact", when the hit came from a shockwave that is removed on the tick it hits.

## The boss body rule (simulation version 3) — confirmed

From `live-bosses/log.jsonl`, the hits whose source is a boss, by the boss's distance and animation at the moment of the hit:

| Boss | Within 1.3 tiles, attacking or dashing | Within 1.3 tiles, idle or moving | Farther off |
|---|---|---|---|
| Thorn Beetle | 5 | 0 | 16 (shockwaves, charges, spikes) |
| Mantis Duchess | 18 | 0 | 15 |
| Hornet Queen | 0 | 4 | 8 |

Each of the Hornet Queen's four close hits came 10 to 90 ticks after a "ring" tell: her ring of stingers fired at point blank, used up on the hit. `bosstable.mjs` gives **0% of hits from the boss's body** in all three fights. A resting boss does not hurt by touch, which is the body rule of version 2 that version 3 keeps (`SIM_BOSS_BODY`). The boss bars, captions and phase lines show and read plainly ("My rings of stingers have gaps. Slip through the gap, then clear drones with smoke!").

## What the player sees

1. **Title:** "Smack giant garden bugs with your Honey Dipper and freeze them with your Smoker." Intro: "The Hornet Queen wants the Hive's honey. Stop her in the Hornet Nest." Then: "Beat the Thorn Beetle and the Mantis Duchess first to earn new powers."
2. **Hive Porch:** three floating platforms over what looks like a sunny meadow full of flowers. That is a pit 13 tiles deep, with a row of spikes on its floor (row 37 of the built area). The camera stops above that row, so the spikes are never on screen. A player who misses a jump lands "in the meadow", loses a heart, and later reads "The spikes knocked you down in Hive Porch. Go around the spikes, or dash over them." (`img/hive-wardens-01-porch-pit-meadow.webp`, `img/hive-wardens-02-spikes-death.webp`; **#283**).
3. **The Bee Bloom counter** under the hearts reads 0/1, then 2/1, 3/1 and 4/1 as more blooms are picked up. The side quest is "Find the Bee Bloom" (one), and more than one is placed (`img/hive-wardens-03-bloom-counter-3-of-1.webp`; **#284**).
4. **Granny Comb:** "Defeat the Thorn Beetle in Rose Bed, dear. Go through the door on Hive Porch. Then the Mantis Duchess, then…" and "Stay close to bosses so your Smoker slows them." Plain and useful.
5. **The bosses:** Rose Bed, Pea Trellis, then the Hornet Nest, which is drawn as a candy land with lollipop trees, a cupcake house and candy-cane posts. That is the model's biome choice, `candyland`, for a hornet's nest (`img/hive-wardens-04-hornet-nest-candy.webp`; polish, folded into #283).
6. **Powers:**
   - Four item texts and two banners promise a power pick after each boss win: "Thorn Beetle beaten. Pick a power, then go to Pea Trellis."
   - The rules give the Dipper Poke and a heal on those wins, but no `offer_upgrade`.
   - In the bot's whole run the game offers 3 upgrade picks against 2 level-ups, so at most one of the two promised boss-win picks arrives.
   - Live, the one pick seen was a level-up ("level 2: Thick Smoke, Quick Buzz, Sweet Sting").
   - The promise is left in the document and not filed: it needs a reading of how a boss rush offers drafts, which this round did not do.

## The edit (#271, the lead's)

"Make the Hornet Queen a little easier." was not made: "The new version could not be finished by our playtest: it could not reach the end." The refusal then offers, among its three suggestions, "Make the game a little easier or harder." That is the request the creator just made. Added to #271's evidence in the tracker.

## Pictures

- The hero, "tiny round girl, white beekeeper suit, mesh veil hat, yellow gloves, honey-dipper staff, brass smoker on belt", is `chr_ranger_girl`: a green-hooded archer with a bow. Filed with the round's other heroes as #273.
- Granny Comb is `chr_m_neighbour` (an old woman; it fits).

## Issues

| Key | Number | Severity | What |
|---|---|---|---|
| d-hw-02 | #283 | minor | The porch pit is drawn as a flower meadow and its spikes are below the camera; the Hornet Nest is a candy land |
| d-hw-03 | #284 | polish | The Bee Bloom counter reads 2/1, 3/1, 4/1 |
| (d-hh-02) | #273 | major | The beekeeper hero drawn as a hooded archer (with the round's other heroes) |
