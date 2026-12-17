# Pearls in the Snow (hotel-heron, round D)

**Asked:** a mystery with no fighting, told by talking: question six snowbound guests, show them clues, accuse one, and let the accusation decide the ending. Made on the live Milestone 4 build. Game `ya48x73gmqtaz659`, job `fx7w5pie23aahq3h`, simulation version 3, top view, 2D. Published as "Pearls in the Snow", shown as Relaxed. Data: [data/hotel-heron/](data/hotel-heron/); bundle: [bundles/hotel-heron.json](bundles/hotel-heron.json).

**Verdict: the core of the request is missing (#272, confirmed by play).** The game is won by walking to the Long Table, and the end card says "You accused Nell Ashby at the Long Table". Nobody is questioned or accused on the way. What is there works: a lobby, a guest wing with a block-and-plate puzzle, a cellar, a dining room. About a minute of play for the bot, against the 15 minutes asked for.

## How it was played

- **Bot play** (`scripts/study/botplay.ts`, low, mid and high skill on the play seed and seeds 1 and 2):
  - On the play seed every skill wins in 1:04 with 0 deaths, 0 damage and 0 kills.
  - On seed 1 every skill wins in 1:55 with 2 deaths, both from the wine cellar's hazards.
  - On seed 2, a different world built from the same spec, every skill softlocks in the Guest Wing: "push block puzzle has no solution the bot can find".
- **Live play, guide mode** (`scripts/study/play-live.mjs`, headless Chromium on the live page, 640x360, 6.7 minutes). The run reached the Guest Wing's plate puzzle and stayed there; I stopped it at 403 s. The script cannot push a block onto a plate. While it stood on the plate the chest opened, and when it walked to the chest it stepped off. The guide followed the plate faithfully, switching between "Push the block onto the Linen Plate" and "Open the Linen Chest" (68 screenshots).
- **Live play, tour mode:** same place. Every change of guide line counts as progress, so the script never jumped ahead. It took 25 screenshots; I stopped it.
- **Live play from the bot's saved states:** from the wine cellar (`live-end`) the script took the Paint Clasp and walked to the Dining Room. From the Dining Room (`live-win`) it reached the Long Table and **won at 1:11 on the run clock**. Screenshot `live-win/013-ending_won.png`: "VICTORY · You accused Nell Ashby at the Long Table. The Pearls are recovered, and Odile Crane's hotel name is clean. · 1:11 · 5 items".

## What the player sees, in order

1. **Title:** "Question six snowbound guests, show them clues, and accuse the pearl thief." Goal: "Reach the Long Table in the Dining Room and accuse the pearl thief."
2. **Intro:** "Start in the Hotel Lobby. Talk to Odile Crane at the Front Desk." "The snow has cut off the hotel, so the thief is still inside." Plain and correct.
3. **Odile:** "Inspector, my pearl necklace is stolen. Find the Pass Key in the Hotel Lobby. It opens the Guest Wing. Question every guest." Then "Show each guest a clue to catch their lie." **No step asks for either.** The main quest is talk to Odile, find the Pass Key, the Brass Lantern and the Paint Clasp, then reach the Long Table.
4. **Side quest:** the card's title says "COLLECT 3 SILVER SPOONS" and its line says "Collect 2 Silver Spoons (0 of 2)" (#275).
5. **Guest Wing:** the banner reads "Guest Wing: search Room Row for the Brass Lantern. **Avoid the Night Porter.**" No game region has enemies, so there is no Night Porter to avoid (#274). The guide says "Use the switch in Guest Wing". A sign says "The way on answers to something in this room." The next step is "Push the block onto the Linen Plate", and the block is drawn as a green banker's desk lamp (#276). At the plate the prompt reads "E Pull switch".
6. **Wine Cellar:** the toast says "The Paint Clasp is blue. Show it to Nell Ashby." and "The Dining Room Doors are open. Go accuse the thief." No step asks for either.
7. **Dining Room:** the banner reads "Dining Room: reach the Long Table to name the thief." Reaching it wins. The Long Table's marker sits on a ring of standing stones in a walled-off nook (#273).

## The accusation, read from the published spec

What happens off the guide, in the order a curious player would find it:

- **Showing a clue.** Each guest has a "caught" line that plays when the player talks to them holding that guest's clue (`has_item` in the dialogue's `starts`). Brask has the Poker Chip, Vela the Wet Shawl, Ormond the Torn Letter, Marrow the Pawn Ticket, Felix the Fake Pearl and Nell the Paint Clasp. Each line sets `caught_<name>`. Nothing reads those flags except the guests' own "after" lines, and Odile's dialogue reads `caught_nell`. Five of the six clues are in no step, as ROUND-D.md says.
- **Odile after Nell is caught.** Odile opens "accuse": "Inspector, you have the Paint Clasp. Name the thief now. Who took my pearls?" The four choices are Brask, Vela, Ormond and Marrow. **Nell, the thief, is not among them**, and Felix is missing too. Every choice leads to "That guest is innocent, Inspector … Talk to me again and choose the thief." The "right" node ("Nell Ashby. The Paint Clasp proves it.") has no way in. A player who does everything the story asks loops at Odile for ever, and the game is won anyway by walking to the table.
- **The ending text** names an accusation that never happened. The lose text ("The thief slipped away before you named anyone…") can never show: there is no time limit and no fail rule.
- **The Paint Clasp step** sets the flag `all_guests_questioned` when the clasp is picked up, whether or not anyone was questioned.

This confirms #272 as the lead filed it, and adds the missing Felix and the `all_guests_questioned` flag set by a pickup to its evidence. #36 ("the accusation decides nothing") **shows again on a new game**: here the accusation is unreachable as well as deciding nothing. Wave 4's fix for #36 (`4307738a`, every suspect can be named) applies when compile builds the accusation; this one was written by the model, which is the part stream L listed as owed.

## The directions in every mouth (#70 again)

Every guest's first line starts with a direction:
- Brask: "Head on to Guest Wing next. You need the Pass Key to get through."
- Vela: "Head on to the Frozen Pier next, darling inspector."
- Ormond: "Head on to the Frozen Pier next, Inspector Wren."
- Marrow: "Head on to Guest Wing next. You need the Pass Key to get through."
- Felix: "Head on to the Wine Cellar next, my good inspector."
- Nell: "Head on to Guest Wing next. You need the Pass Key to get through."

Six suspects at a crime scene open like signposts. Two of them point to the Frozen Pier, a place no step of the main quest needs. #70 was closed at Milestone 4 (`6219606d`: `isFoe`, `foeLine`, `directionLine`). This game was made on that build, so the fault class is back (#277).

## Pictures

- **The hero.** "Inspector Wren" ("slim woman, long grey wool coat, red scarf, flat cap, holding a brass magnifying glass") is drawn with `chr_line_cook`: a cook in a white toque and apron. The library holds `chr_detective` ("a detective in a long coat and hat with a magnifying glass"). This is #176's fault (a hero picked by role against its look), closed at Milestone 4 with `30386839`, seen again on the Milestone 4 build (#273).
- **Odile Crane**, the proud hotel owner, is drawn as a maid carrying a laundry basket.
- **The Long Table** is a ring of standing stones in the dining room.
- **The push block** is a green banker's desk lamp, which nobody would think to push (#276).

Screenshots: `img/hotel-heron-01-hero-cook-odile-maid.webp`, `img/hotel-heron-02-guest-wing-night-porter.webp`, `img/hotel-heron-03-lamp-block-plate.webp`, `img/hotel-heron-04-long-table-stones.webp`, `img/hotel-heron-05-win-card.webp`.

## Issues

| Key | Number | Severity | What |
|---|---|---|---|
| d-hh-01 | #272 (lead) | blocker | Published without its accusation; confirmed by play, evidence added above |
| d-hh-02 | #273 | major | Hero drawn as a line cook while the library has a detective; Odile as a maid; the Long Table as standing stones (#176 again) |
| d-hh-03 | #274 | minor | The Guest Wing banner says "Avoid the Night Porter" in a game with no enemies (#50) |
| d-hh-04 | #275 | polish | Side quest titled "Collect 3 Silver Spoons" asks for 2 |
| d-hh-05 | #276 | minor | The push block is drawn as a desk lamp, the plate is called "the switch" and prompts "Pull switch"; on another world of this spec the bot cannot solve the puzzle |
| d-hh-06 | #277 | minor | Every suspect's first line is a direction ("Head on to … next") (#70 again) |
