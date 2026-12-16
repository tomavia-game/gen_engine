# Stream B (visuals), wave 4 (16 Dec 2026)

One row per item: fixed before (commit) / fixed now (commit, test) / not fixed (why). Rows marked "pending" are with a worker and are filled in at the hand-in.

| Item | State | Commit, test or reason |
|---|---|---|
| The planning step on round C's seven published games: what it asked for and what it got | reported below; two faults it shows are fixed now | `a74947d6`, `packages/pipeline/src/visuals/roundc.test.ts` (on the stored games) |
| The burnt-out look of a wrecked vehicle, in three cameras | fixed now (`24c477e8`, `86d36e02`, `ef858949`; tests `derive.test.ts`, `wreck.test.ts`, `strip-metrics.test.ts`; state flow `--fire-art` 0 failed) | The husk derived from the car's own art now has dark window holes, bare wheels, a body sunk onto its belly, rust and ash, six debris pieces and, at night only, a pale rim. Picture: `b-visuals/wave4/husk_before_after.webp`. Read by me: by day it is a burnt-out car in all three cameras; at night chase and first person read, overhead only just, and the rim looks drawn on. Weak: the bake's longest slice is 10.9 ms against a 3 ms budget (was 3.6); that the rim is off under a lamp rests on a unit test, not a picture. |
| The blast and the burnt-out frames proved in a browser flow on stored open worlds (Canyon Heat, Heat Run) | fixed now in part (`784ec934`, `f0b57a25`; `packages/runtime/scripts/wreck-strip.mjs`) | Seven frames (whole, dented, smoking, burning, blast, husk at 1.5 s, husk at 30 s) per camera, day and night, on both games: `b-visuals/wave4/strip_{heatrun,redline}_{overhead,chase,first}_{day,night}.webp`, numbers and bounds in `b-visuals/wave4/README.md`. The blast is brighter than burning by 58 to 111 everywhere (margin 25) and every husk rests on the blast point. The strip script still exits 1 on both games: Heat Run overhead by day cannot tell smoking from burning above noise (procedural fire), Heat Run 2D at night barely changes between 1.5 s and 30 s, and Canyon Heat's chase axis moves 25.5 and 23.5 degrees (bound 20) because its library wreck art is a sedan and the car is a pickup. Not fixed, seen in Canyon Heat: the explosion art has a black star in the flash, the burning car is invisible under the fire at night, painted debris reads as a second wreck at 1.5 s. Ambient traffic is off in the harness (a traffic car pushed the husk 3.3 tiles in the old spot). Canyon Heat's strips were drawn one look commit earlier. |
| #252 the chase camera's first frame shows the hero as a sliver at the bottom edge | fixed now | `444d34bf`: the first frame, an area change and a jump start at the settled pose on a free heading (`render3d/open/rig.ts`; unit tests; `scripts/chase-first-frame.mjs` on Canyon Heat: of the 12 doors nearest the start 8 fail before and 0 after). Pictures: `b-visuals/wave4/chase-first-frame/`. Not replayed: the live page's own start sequence, so that the live fault came by this path is inferred |
| #239 in first person every horse is ridden with a car's steering wheel | fixed now | `51dd06e8`: `seatView(kind)` in `render3d/viewmodel.ts`: a mount shows the animal's ears and mane from its own rear frame and fists on reins; bike and hover handlebars; boat and cart nothing; cars as before (unit test over every vehicle kind; `scripts/seat-shots.mjs`). Pictures: `b-visuals/wave4/mount-first-person/`. Left: a stagecoach is kind `heavy` and keeps the wheel; the vehicle card still says km/h on a horse (#90) |
| #193 a "For sale" sign half hidden or half off screen | fixed before (`099afa64`: both original symptoms gone, `scripts/label-shots.mjs` six of six) and finished now | `27f2bd30`: a sign no longer draws over the player, people and vehicles nearer the camera (`scripts/sign-body-shots.mjs`: colour difference at the hero's body 19.7 before, 1.2 after); the HUD corners it avoids are taken from the HUD's own sizes in CSS px (unit tests at 844x390, 1280x720, 800x1200); the dimmed state of a hidden sign pictured once (`labels/after_overhead_dimmed_redline_canyon.webp`). Edge case left: a body behind a building but nearer than an over-drawn sign shows inside the sign's box |
| #209 the hero hidden behind boundary plants (regional top view) | fixed before | `43831956`, `58d90c0c`, `2deb2622` (`render2d/cover.test.ts`, `ui/pinAnchor.test.ts`) |
| #194 a grass tuft fills the first-person view (major, now with stream D) | fixed before | `6e4bf353` (`render3d/billboard.test.ts`, `scripts/firstperson-check.mjs`); D told |
| #61 the image allowance (major, now with stream I) | fixed before in part | the order from the plan, eligibility, the judge and eight images (`63c9d22d`, `0446f2db`); round C below shows what is left; I told |

## The planning step on round C's seven published games

Read from the live job records (`docs/study/2026-12-16/data/<slug>/job.json`, field `visuals`), games made on the live Milestone 2 build with eight images a game. Nothing here was rerun. The eighth concept (`last-ferry`) failed to build and has no record.

**States a mechanic can put something in** (a hurt enemy, a burning vehicle, an opened chest): the plan asks, for each state the game can reach, whether a picture exists, the engine can draw it from the base picture, or nothing can show it.

| Game | States the game can reach | Painted art | Drawn by the engine | Nothing to show it | Vehicle states with painted art | Things that wanted a picture made | Pictures made | Judge: passed / rejected / not checked | What became of the rest |
|---|---|---|---|---|---|---|---|---|---|
| Dust and Iron (`dry-gulch`) | 49 | 22 | 27 | 0 | 8 of 10 | 17 | 6 | 6 / 1 / 0 | 6 not eligible, 1 rejected, 3 allowance |
| Canyon Heat (`redline-canyon`) | 56 | 40 | 16 | 0 | 24 of 30 | 3 | 1 | 1 / 1 / 0 | 1 rejected |
| Ladle and Lid (`kitchen-titans`) | 35 | 22 | 13 | 0 | none | 1 | 2 | 2 / 1 / 0 | 1 rejected |
| Sunward Dunes (`oasis-keepers`) | 24 | 10 | 14 | 0 | none | 2 | 1 | 1 / 0 / 0 |  |
| Fox Fold (`paper-fox`) | 45 | 24 | 21 | 0 | none | 6 | 6 | 5 / 1 / 1 | 1 allowance, 1 rejected |
| Saltbound (`sunken-library`) | 48 | 35 | 13 | 0 | none | 1 | 3 | 3 / 0 / 0 |  |
| Shellbound (`tide-knight`) | 50 | 34 | 16 | 0 | none | 4 | 3 | 3 / 1 / 0 | 1 rejected, 1 not eligible |

In all: 34 things wanted a picture made and 22 pictures were made and used. The judge looked at 27 pictures: 21 passed, 5 were thrown away, 1 could not be checked and is used as drawn (Fox Fold's Scissor Snapper). No reachable state is without a visual in any of the seven.

**What the plan asked for a destroyed vehicle, and what it got.** In both open worlds every motor vehicle's smoking, burning, exploding and wreck states are matched by painted art from the library (smoke, fire and explosion flipbooks, and a wreck of the vehicle's class: car, bike, heavy, cart), and the dented state is drawn by the engine from the vehicle's own picture. So for the owner's first example the plan asked for nothing new and needed nothing new: the pictures exist. What is not yet proved for these two games is that they are seen in a browser in all three cameras; that is the second and third row of the table above.

**State pictures made for one game** (a pose edited from a sprite made for the game) stay switched off, as decided: the records list 18 poses that would have earned one (7, 2, 0, 2, 4, 1, 2), all marked off, and the engine's stand-in is drawn for each.

**Per game, what was drawn new and what kept a poor library picture:**

**Dust and Iron.** Drawn new: Wade Cutter, Canteen, Iron Guard, Dynamite Tosser, Posse Rifleman, Sam Tully. Kept a library picture that fits badly: Dusty Mare (not_eligible: a fantasy figure in a modern setting); Dust Bomb (rejected: rejected by the judge of kind: a bomb drawn by Pot); Desert Racer (not_eligible: a fantasy figure in a modern setting); Posse Horse (not_eligible: a law vehicle drawn without police markings); Ranch Horse (not_eligible: a fantasy figure in a modern setting); Supply Wagon (not_eligible: a fantasy figure in a modern setting); Rail Worker (allowance: the game's image allowance (8) went to slots ranked above it); Swift Mustang (allowance: the game's image allowance (8) went to slots ranked above it); Thunder Rifle (allowance: the game's image allowance (8) went to slots ranked above it); Soft Boots (not_eligible: never generated: seen too little in play to spend an image on (nothing).

**Canyon Heat.** Drawn new: Yard Watchman. Kept a library picture that fits badly: Chrome Hood Ornaments (rejected: a car drawn by Badge).

**Ladle and Lid.** Drawn new: Ladle, Pot Lid. Kept a library picture that fits badly: Crumb Biter (rejected: rejected by the judge of kind: an insect drawn by Mole (a mole)).

**Sunward Dunes.** Drawn new: Mudback Brute. Kept a library picture that fits badly: nothing.

**Fox Fold.** Drawn new: Paper Darts, Big Crane Shot, Tape Patch, Scissor Snapper (not checked), Stapler Brute, Old Pleat. Kept a library picture that fits badly: Ink Blot (allowance: the game's image allowance (8) went to slots ranked above it); Crease (rejected: rejected by the judge of kind: the picture shows several things where ).

**Saltbound.** Drawn new: Binding Needle, Bone Folder, Blot Crawler. Kept a library picture that fits badly: nothing.

**Shellbound.** Drawn new: Shell Toss, Urchin Hopper, Coral. Kept a library picture that fits badly: Heart Shell (rejected: rejected by the judge of kind: a shell drawn by Thing); proj:shell_toss (not_eligible: never generated: a projectile is drawn small and turned to its flight ).

**What the records show is wrong with the planning step, plainly.**
- **Two faults in the judge of kind, fixed now** (`a74947d6`). Dust and Iron's five mounts and its wagon were reported as the wrong kind for reasons that are false for an animal: "a fantasy figure in a modern setting" (a horse in a frontier town; the game is a city-family open world, which the setting rule takes as modern) and "a law vehicle drawn without police markings" (the posse's horse). A ridden animal or a cart is now judged by its kind only. And Shellbound's generated Heart Shell was thrown away as "a shell drawn by Thing": the judge's description named no kind of object its vocabulary has, and that was taken as the wrong kind; an unnamed object is now no evidence (an unnamed object that grew limbs is still rejected). Tests run on the stored games and on the stored records.
- **Three of the five rejections cannot be checked.** "A bomb drawn by Pot", "an insect drawn by Mole", "a car drawn by Ghost": a rejected picture is dropped, so nobody can look at whether the judge or the image model was wrong. The round's records keep no rejected picture. Not fixed: keeping the rejected file beside the job's record (not in the game) would make every rejection checkable; it is a storage decision for the lead.
- **"Chrome Hood Ornaments" was read as a car.** The plan called the badge picked for it "a car drawn by Badge", generated a picture, and the judge refused that too as "a car drawn by Ghost". The kind rule reads "hood" as a car part. It is the picker's lexicon (stream I's file); told to I, not changed here.
- **Vehicles and mounts are never drawn new**, because one picture cannot give five directions. Six of Dust and Iron's seventeen were these. After the fix above four of those six are no longer called wrong at all; a mount or a vehicle that is truly the wrong kind still has no remedy but library art (stream I).
- **The allowance of eight was reached in two of seven games** (Dust and Iron left three poor picks, Fox Fold one). Five games used fewer than eight.
- "Swift Mustang", a horse the player buys, is shown by a picture of red car keys (an item slot; the pick is the picker's). Left as found.

Spend this wave: $0 of $8 (no model or image call was made).
