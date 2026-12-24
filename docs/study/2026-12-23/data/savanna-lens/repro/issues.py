import json
D="docs/study/2026-12-23/data/savanna-lens"; IMG="docs/study/2026-12-23/img/"
def body(sees,ev,rep,exp,cause,why,fix): return f"## What the player sees\n{sees}\n\n## Evidence\n{ev}\n\n## Reproduce\n{rep}\n\n## Expected\n{exp}\n\n## Cause\n{cause}\n\n## Why the build did not catch it\n{why}\n\n## What a fix must show\n{fix}"
copy=f"The `.ts` scripts import by relative path: copy `{D}/repro/` to `study-runs/f/savanna-lens/repro/`, and `bundle.json` and the unpacked `states.tar.gz` next to it. "
I=[]
def add(n,area,sev,title,ex,*b): I.append({"key":f"f-savanna-lens-{n:02d}","owner":"","area":area,"severity":sev,"title":"Round F: "+title,"seen":[f"savanna-lens-{n:02d}"],"games":["savanna-lens"],"existing":ex,"body":body(*b)})
add(1,"pipeline","blocker","Golden Hour Safari is a wildlife photography game with no wildlife: no lion, giraffe, elephant, bird or white rhino exists, and the creator is told one line about the ending",None,
"The prompt asks to \"find and photograph lions, elephants, giraffes and rare birds\" and to win with \"a picture of the white rhino\". There is none of them in the world. A ranger calls: \"The lions nap in the sun.\" The player stands in an empty field. A photo is taken by pressing E at a wooden altar. The game ends with \"You photographed the White Rhino\", and no rhino was ever drawn.",
f"""- `bundle.json`: no `creatures`; the four enemies are a buffalo, baboons, hornets and leopards that attack; the one animal among the people is Moyo the elephant calf, drawn as a bison.
- `{IMG}savanna-lens-03-lions-at-lion-rock.webp`: the call about the lions, at Lion Rock.
- `{IMG}savanna-lens-05-rhino-wallow.webp` and `savanna-lens-06-victory.webp`: the last place and the victory card.
- The creator reads: "You asked for 'The finale is tailing the White Rhino unseen to Rhino Wallow and taking the cover photo'; no mission asks you to do that." Nothing about the lions, giraffes, elephants and birds, or that the game has no camera.""",
"Play the bundle, or load `states/the_cover_shot-1.json` and walk to the marker.",
"The animals stand or wander where the missions send the player, and a photo is of an animal. If the engine cannot do that, the plan review and the change lines say so in plain words before the creator pays for the build.",
"""Three things, the first two confirmed in code and data:

1. The game became an open world of the city family (f-savanna-lens-02). The switch `animals` is offered to the survival and adventure families only (`packages/design/src/onboarding.ts`, line 478), so the creator's own answer `animals` was dropped and no `creatures` section was built.
2. The engine has no photography: animals can be hunted and tamed. The brief worked around it (`result.json`, brief: "each Photo Blind is an altar whose interact rule gives a Wildlife Photo").
3. The library has no lion, giraffe, elephant, rhino or zebra to draw (`library/manifest.json`; it has a flamingo, a heron, an owl and a bison). The library alone would not have stopped the animals from being placed.""",
"The checklist found the missing tail and kept the game (static check: 1 error, `checklist.fail`). The lines about photographing passed because stages of type `activate` exist. Nothing asks whether what a stage talks about is in the world.",
"""- This prompt again: at least one animal of each kind named stands at the place its mission names, or the creator is told which are missing.
- A check: a mission's words name an animal that is no creature, person or enemy of the game: a finding.""")
add(2,"pipeline","major","the design sheet for a peaceful safari with no weapons preselects \"City of crime\", and leaving it so also drops the chosen camera and the animals",None,
"The creator types \"A peaceful open world on an African savanna with no weapons\". The sheet asks \"What kind of game should it be?\" with \"City of crime\" already chosen. If they do not touch it, the view \"from behind\" that they chose on the same sheet is lost too: the game opens from above. The plan then promises \"Cars and bikes to steal and drive\", \"Police and a wanted level\", \"Gangs that hold their own turf\" and \"Guns, ammo and money to spend\". None of these is in the game, and Nia can hot-wire cars.",
"""`repro/sheet.ts` (no model call), with the intake answer of this build (`cozy_exploration` + `open_world`):

| Sent | Genre | Camera | Systems |
|---|---|---|---|
| nothing | city_sandbox | none (overhead) | none |
| every preselected answer sent back | city_sandbox | none (overhead) | none |
| the study's answers, `camera: chase` among them | city_sandbox | none (overhead) | animals, bystanders, secrets; then `animals` is dropped |
| the same with genre `open_adventure` | open_adventure | chase | all five kept |

`result.json`: `review.first.plan.camera` = `overhead`; `meta.camera` is absent from the bundle; `config.json` says `chase`.""",
copy+"`node_modules/.bin/tsx study-runs/f/savanna-lens/repro/sheet.ts`.",
"\"Open adventure\" preselected for this prompt. A camera the creator sent is kept whatever it equals. The plan lists only systems the game will have.",
"""Confirmed in code:

- `genreOptions` in `packages/design/src/onboarding.ts` (line 581) offers only the three open-world genres when the layout is an open world. Intake's `cozy_exploration` is not among them, so the default falls to the first: `options[0]` = `city_sandbox` (line 634).
- The right answer is known elsewhere: `choiceFromPrompt` in `packages/pipeline/src/authoring/axes.ts` reads "safari" and gives `open_adventure`. It is used only when the intake model gave no answer.
- `designChoices` in the same file (about line 507) drops the camera and the systems when the family changes, unless they are "given"; an answer equal to the sheet's default does not count as given.
- `SYSTEMS.city` in `packages/pipeline/src/plan.ts` (line 117) is a fixed list, printed whether or not the prompt says "no weapons".""",
"The sheet is not checked against the prompt. The camera is compared with nothing afterwards.",
"""- `repro/sheet.ts` prints `open_adventure`, `chase` and the systems for the first three rows.
- A test for every regional genre intake can return together with `open_world`: the default is never `city_sandbox` unless the prompt has city words.
- The plan of a game with `combat: none` has no guns, police or gangs line.""")
add(3,"pipeline","major","Golden Hour Safari sends the player to the wrong place in four of its six photo steps, and the text pass rewrote the right words to match",None,
"\"Lions at Lion Rock\": the player drives to Lion Rock, hears that the lions are napping, and reads \"Use the Tall Grove Photo Blind in the Acacia Forest\", 90 m away in the giraffes' district. \"Tall Necks at Tall Grove\" sends them back to Lion Rock for the giraffes. The rare bird and the white rhino are also \"photographed\" at Lion Rock. The title card gives the whole game's goal as \"Use the Lion Rock Photo Blind at the Lion Rock and take the cover photo of the White Rhino.\"",
f"""| Mission | The writer's line | `objective.ref` | What the player reads |
|---|---|---|---|
| Lions at Lion Rock | Take a photo at the Photo Blind at Lion Rock | `giraffe_blind` | Use the Tall Grove Photo Blind in the Acacia Forest |
| Tall Necks at Tall Grove | Take a photo of the giraffes at Tall Grove | `lion_blind` | Use the Lion Rock Photo Blind at the Lion Rock |
| Birds from the Lookout | Take a photo of the rare bird at Lookout Tower | `lion_blind` | the same |
| The Cover Shot | Take the cover photo at Rhino Wallow | `lion_blind` | the same |

The eagle's and the sunset's steps are right, so four of six are wrong. Images: `{IMG}savanna-lens-01-title-goal.webp`, `savanna-lens-03-lions-at-lion-rock.webp`. The writer's lines are in `result.json`, `sections.open.missions`.""",
"Take the first mission and drive to Lion Rock; or load `states/lions_at_lion_rock-2.json`.",
"Each photo step uses the blind at the place it names. Where there is none (Lookout Tower, Rhino Wallow) one is placed.",
"""Confirmed: the acts' missions are written at the same time as the objects, and the message to that writer (`actUser` in `packages/pipeline/src/prompts/story.ts`) has no list of objects or their ids. A wrong id is then taken as the truth: the engine writes its instruction from it, and the text pass replaces the writer's line with `stepPhrase` (`packages/pipeline/src/text/templates.ts`, line 52).

Not settled: whether the writer wrote these ids or the compiler chose them. The nearest-id match (`IdTable.resolve`, `packages/pipeline/src/compile/ids.ts`) turns `rhino_blind`, `bird_blind` and `photo_blind` all into `lion_blind`, because a tie goes to the first (`repro/near.ts`). It does not explain the lions' step.""",
"The mission reader noticed (\"not: tall_necks_at_tall_grove step place, the_cover_shot step place\", 7 of 10 understood) and the repair made the words agree with the wrong object, after which 9 of 10 were \"understood\".",
"""- A stage whose words name a landmark and whose object stands at another one is settled in favour of the words: the object at that landmark, or a new one there.
- A loose match with a tie between several objects prefers the one at the landmark the stage or its mission names.
- On this spec: four different blinds for lions, giraffes, bird and rhino.""")
add(4,"pipeline","major","a Photo Blind in Golden Hour Safari takes a photo away instead of taking one: you must find a photo in a chest first",None,
"At the blind the panel says \"The Tall Grove Photo Blind needs a Wildlife Photo\" and \"Open the chest on the Waterhole Plains to get a Wildlife Photo\". The player opens a chest, finds a finished photo, brings it to the blind and presses E. The counter goes down by one. No message, no picture, no flash. The item's own text says the opposite: \"Each one comes from a Photo Blind.\"",
f"""`repro/blind.txt`, one press at a time:

- Lion Rock with 0 photos: press 1 opens a chest (1 photo), press 2 uses the blind (0 photos), press 3 opens a second chest (1 photo).
- Tall Grove with 2 photos: press 1 uses the blind, 1 photo left. With 0 photos nothing happens and nothing is said by the blind.
- `{IMG}savanna-lens-03-lions-at-lion-rock.webp` shows the panel.
- `rule.never_fires` was reported for `photo_blind_lion`, the rule that should give the photo.""",
copy+"`node_modules/.bin/tsx study-runs/f/savanna-lens/repro/blind.ts`.",
"Pressing E at a blind gives a photo and says which animal it shows.",
"""Confirmed in code. The blinds are altars with `item: wildlife_photo`, and an altar takes its item (`packages/sim/src/objects/index.ts`, `altar.use`, line 403). `settleGivingAltars` (`packages/pipeline/src/compile/open/altars.ts`) turns such an altar into a giver only when nothing else in the game gives the item. Here chests, one mission and the rule give it, so all five stay takers.

The rule cannot help: it asks that the flag `lion_photo_taken` is not set, and the altar sets that flag itself before the rule is asked.""",
"The bots open the chest and use the blind, so the mission passes. `rule.never_fires` is a warning.",
"""- An altar whose own `interact` rule gives the item it takes is a giver, whatever else gives the item.
- On this spec: each blind raises the counter by one; the five blinds fill the album.
- The compile test for real altars (an offering brought from elsewhere) still passes.""")
add(5,"pipeline","major","Golden Hour Safari is won by walking to the last marker: the cover photo step passes in the moment it begins",39,
"The last mission is two steps. The player walks to Rhino Wallow, and in the same instant the game is over: \"You photographed the White Rhino at Rhino Wallow with Vance at your side.\" No photo was taken, no rhino and no Vance were there. The photo steps of \"Birds from the Lookout\" and \"Owls at Night Camp\" pass the same way and are never played.",
f"""- Real player, from `states/the_cover_shot-1.json`: won after 8.2 simulated seconds (`live-states/report.md`), card `{IMG}savanna-lens-06-victory.webp`.
- `repro/photos.txt`: "advanced: Use the Lion Rock Photo Blind", "done: The Cover Shot" and the ending, all at 548.5 s.
- Bots: stages seen 1 of 2 in The Cover Shot, 1 and 3 of 3 in Birds from the Lookout, 1 and 2 of 3 in Owls at Night Camp. Three `playtest.open_stage_unplayed` warnings.""",
copy+"`node_modules/.bin/tsx study-runs/f/savanna-lens/repro/photos.ts`.",
"The last step is played: something to do at Rhino Wallow.",
"An `activate` stage on an object that was used before is met when it begins, and an altar can be used only once. The bird step and the cover step both point at `lion_blind`, used in the second mission (f-savanna-lens-03). `packages/pipeline/src/compile/open/met.ts` settles stages that are already met for reach, talk, collect, defeat and clear; `activate` is not in its list (confirmed in its header).",
"`playtest.open_stage_unplayed` is a warning, also for the last stage of the finale.",
"""- An `activate` stage on an object an earlier stage used up is pointed at another object, or gets its own.
- The last stage of a finale that is met when it begins is an error, not a warning.""")
add(6,"assets","major","an African savanna is drawn as an English garden: cherry trees in blossom, rose lanterns, a grass-roofed cottage, sunflowers and a castle gate in Golden Hour Safari",None,
"The first picture of the game is a bright green lawn with pink blossom trees, lamp posts with roses, thatched houses and a round stone cottage. Lion Rock, \"flat golden boulder outcrop, dry grass\", is a small shrine with a statue under cherry trees. Hidden Valley has sunflowers, lavender, clipped hedges and a castle gate with red banners. The Grumpy Buffalo is a giant armoured beetle. Nothing looks like Africa.",
f"""Images: `{IMG}savanna-lens-02-first-frame.webp`, `savanna-lens-04-buffalo-is-a-beetle.webp`, `savanna-lens-05-rhino-wallow.webp`.

| Slot | Picked |
|---|---|
| trees of the plains and valley | `prop_meadow_blossom_tree` |
| trees of the Acacia Forest | `prop_forest_birch_tree` |
| Lion Rock, Tall Grove, Eagle Ledge | `prop_poi_old_shrine`, all three |
| safehouse ("canvas tents") | `prop_poi_drystone_hut` |
| Rhino Wallow ("round mud pond") | `prop_meadow_meadow_sign` |
| Grumpy Buffalo / Baboon Troop / Hidden Leopard | `enm_horned_beetle` / `enm_field_rat` / `enm_root_snapper` |

The library has `prop_acacia_tree` (tags "acacia, savanna") and a set for the desert and the frontier.""",
"Open the bundle in the player and press Enter four times.",
"Dry gold grass, flat-topped acacias, red rock, tents. Until such pictures exist, the desert and frontier sets are far nearer than the meadow.",
"""Confirmed in the bundle: the regions' biomes are `meadow`, `forest`, `swamp`, `mountain`, `meadow`. There is no savanna in `BIOMES` (`packages/spec/src/vocab.ts`, line 158), so the nearest word is `meadow`, whose set is a flower garden, and every tree, lamp, bench and wall follows the biome. `prop_acacia_tree` is filed under `desert` and is never considered. The culture rule added for #298 and #317 knows only Egypt and East Asia (`packages/pipeline/src/assets/culture.ts`).""",
"No model looked at the pictures (no screenshots in the workflow). The picks fit their biome, which is all the offline check asks.",
"""- This spec: no blossom, birch, rose or sunflower; `prop_acacia_tree` in the plains and the forest.
- A landmark described as a rock is not a shrine.
- A first frame of the rebuilt game next to the old one.""")
add(7,"pipeline","minor","after the repair Golden Hour Safari contradicts itself on its photos, and the creator is told a step was removed that is still there",48,
"The counter reads 0/2 while the intro says \"the 8 Wildlife Photos you need\", the item says \"Collect 8 to open the road to Hidden Valley\" and the mission is called \"Eight for the Album\". The road does not wait for photos at all, but for the Rhino Map. \"Owls at Night Camp\" asks for \"2 hidden stashes\" where the owls should be.",
"""- `bundle.json`: `eight_for_the_album` collects 2. The intro, the item, a ranger's line, a bark and the title say 8; the same ranger's line also says 6.
- Change line: "The step 'Take a photo of the Crowned Eagle at Eagle Ledge' in 'Photograph the Crowned Eagle' was removed." The step "Take a photo at the Eagle Blind, Eagle Ledge" is stage 2 of that mission and the bots play it.
- The repair went seed, simplify, simplify, simplify, cut_side. Really lost: the side job Ranger Supply Run, the step to find new places in the Acacia Forest, the drive to the Red Cliffs, and two gates that waited for the album.""",
"Read `bundle.json` next to `result.json` (`notes`).",
"A lowered count is lowered in every line that says it. A step that was only rewritten is not reported as removed.",
"The count: confirmed in the spec, the simplify rung lowers `objective.n` and the stage line only. The change line: a guess, that the comparison matches steps by their text, and the model's repair rewrote this one (`repair_missions_act3`).",
"`text.count_mismatch` looks at one quest's own lines, not at the intro and the item (guess).",
"""- After the ladder no line of the game says 8 (or 6) photos.
- The change list of this build has no line for the eagle photo.""")
json.dump(I,open("docs/study/2026-12-23/issues/savanna-lens.json","w"),indent=1,ensure_ascii=False)
print(len(I))
