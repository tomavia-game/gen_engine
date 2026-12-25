# Status

What is solid, what is weak and what nobody has measured. Change a line here when the thing it describes changes; history is in git.

## Decisions that stand

- Four art families. Painted storybook uses the library; grit, ink and minimal are drawn by code (`packages/runtime/src/drawn/`) and need no generated image. A new game is storybook only when its idea asks for that.
- Open worlds are 3D with a 2D fallback. Regional games are 2D; the 3D diorama for regional top view exists in the runtime, but compile never selects it.
- A prompt that names a well-known game means "that kind of game": its structure and mechanics, never its names, characters, map or missions.
- Fuller open worlds matter more than fast ones. The creator reviews the plan before it is built, with a skip.
- The live limits are the owner's guards: games per address per day (`MAX_JOBS_PER_IP_PER_DAY`), a daily spend cap (`DAILY_SPEND_CAP_USD`), a spend cap per game past which no image is generated (`MAX_USD_PER_GAME`) and three edits per game (`REVISION_LIMITS`). Do not loosen them unasked.
- Making a game needs the shared access code (`CREATE_ACCESS_CODE`). Playing and the gallery are public.

## Before the new games can be released

New games are invented around one unusual idea: a signature power, substances that react, a shape other than a journey, several endings, people who remember and places that change for good. All of it sits behind optional spec fields. It works in the example games and in a few games written by the stand-in models, and this is still to do.

- **Release checks not run:** the replay gate, the open-world acceptance run, the browser flows, the HUD sheets on the merged tree and a fresh build of every variant set.
- **No generated game has used a power yet**, and Claude has written none of the new games.
- **Games are short.** Three of four ran 3 to 4 minutes when 12 to 14 were asked for. A likely cause is the repair ladder, which simplifies everything around the unusual idea first. In a run with no model calls that added a power to an older example, it opened every lock, cut a quest and left 3 minutes of 12.
- **Repair is slow with a power.** That same run took about 3.5 minutes of processor time; without the power it takes about half a minute. A live game has about 5 minutes in all.
- **Model settings.** The stack keeps its stored model names, so `MODEL_MID` and `MODEL_TOP` must be set for one deploy. `verify-secrets.yml` and `pipeline-smoke.yml` still name the older models.
- **Open worlds** get no powers or substances, and only a journey or a hold is offered (`SHAPES_PROVED_IN_OPEN_WORLDS` in `packages/pipeline/src/idea/switch.ts`). The bot gets stuck inside the bank of the heist fixture; clock and case have not been played.
- **Balance.** Nothing eases a hold that is too hard: at Tough the test player lost 2 of 20.
- **Looks nobody has checked in a picture:** substances in 3D and in the 2D top view, and most lasting changes in an open world. Fully charged metal burns out to near white in the side view, and some 3D night scenes are still too dark.
- **No gallery picture.** `coverSvg` in `@gen/design` draws a cover, but the server and the site do not use it yet, so a drawn game has none.
- **Docs.** The pages on the pipeline, the HUD, assets, the spec and open worlds do not describe all of this yet.

## Solid

- **Every enabled vocabulary id is implemented** in the sim, with telegraphs and the fairness floors enforced in code (`packages/sim/src/coverage.test.ts`).
- **The guide is truthful.** A bot that only follows the guide wins the reference games (`packages/verify/src/dynamic/guide.test.ts`).
- **A game ships only when the bots finished it.** Regional games: the whole game by the playtest bot, bosses balanced, then the simulated human of the chosen difficulty. Open worlds: every kept story mission and the finale.
- **Both open-world reference games are won with every system on**, on five seeds, including a retry of every failable stage (the open-world acceptance run).
- **Stored games keep playing as proved.** Generator and simulation versions gate every rule that would move them, and the replay gate re-verifies every stored result with no model call.
- **Publishing is atomic per version** and a republish never ships a harder number.
- **Play data is a closed set**: nothing a client sent reaches a committed file or a prompt unless the code already knows the value (`packages/telemetry/src/aggregate/hostile.test.ts`).
- **One place decides what is on screen.** The message director applies its density's policy to every game, and a source test keeps every HUD component from reading instruction text itself (`packages/runtime/src/ui/kits/render.test.ts`).
- **The HUD kits are different designs.** Any two differ in where elements sit, their form, type and motion, and no two map screens share a layout (`packages/runtime/src/ui/kits/kits.test.ts`). Every screen of every kit fits 320 x 568, 360 x 640 and 568 x 320 (`hud-sheets.mjs --check`).
- **Side-view and top-view handling models keep every jump possible.** Each makes every jump the generator assumes (`packages/sim/src/handling/flat.test.ts`), and a game without `spec.feel` plays to the same hashes as before.
- **Words fixed in code are checked** for the signs of machine writing, on the site, on the design sheet, in the player and in the simulation (`packages/verify/src/fixed-text.test.ts`).
- **A published variant was proved like a republish**, and the publish refuses a built file that no longer matches its set.

## Weak

- **Edits that add content.** Requests that turn a dial (easier, a name, a look) work. Requests that add things often end unpublished.
- **Open-world generation.** Most prompts end as a proven open world, but what survives the repair ladder varies: usually every story mission or all but one, sometimes far fewer. Replay the stored runs (`packages/pipeline/scripts/replay.ts --ladder`) before paying for a smoke run.
- **What the open-world bot cannot prove.** It does not sail or grow crops, and chases and escapes at high wanted levels are fragile. Prompts keep those out of required stages; a mission that still needs one is simplified or cut.
- **Regional layouts.** `side_hub`, `side_vertical` and top-view dungeons with combat rooms fail on some seeds and are rescued by the ladder, sometimes at the cost of the middle regions. Side-view levels keep most of the action near the ground.
- **SubQ Savant is slow.** A regional game takes several minutes and an open world can run close to the worker's wall; on a slow day the job chooses a smaller game or fails early. Its reading of the prompt sometimes times out, and the design sheet then comes from the prompt's words.
- **Intake runs inside the API's 30-second request**, with little margin.
- **City balance.** Boss tuning assumes melee; with guns the auto-balance multipliers land low.
- **Looks of the newer open-world systems.** First-person hands and held items are shapes drawn in code, interiors are sparsely furnished, animals have no walk frames, and the 2D fallback draws the newer entities as simple marks.
- **Game text.** In a new game a cold read finds weak lines and they are written again, but most of the text checks are warnings that block nothing, and a model asked to judge blind could still tell the text from a person's. A game stored without `spec.meta.text` keeps the text it has. A rewrite keeps a stored game's plot, names and titles.
- **The tracker says "Defeat X" whatever X is**, a frightened horse included. The words are the simulation's, so changing them needs the replay gate.
- **Variant sets go stale silently.** A built file records what it was made from, not the simulation or the checks, so every set has to be built again on the tree that is released; and the build's test player uses wall-clock budgets, so a build on a busy machine refuses variants a quiet one proves.
- **A hovering boss under a side-view handling model.** The bot loses to the Brass Owl of two stored games under some models, and on some seeds without one. A new game that fails its proof under a model ships with the standard handling when that passes.
- **Open-world bot habits kept for stored games.** In a game without `spec.feel` the bot decides as it always did, so that stored proofs do not move: its ten-second route replan can send a walker back the way it came, it can meet a tailed car head-on or take it as its ride, and it can plan a walk across a canal. Each is fixed for games with the field; switching one on for every game needs a replay gate run. In any game, a bot at low health with a boss ahead can stand off a guard until the time cap, and a mission retry keeps a damaged car.
- **Guide limits**: it finds doors but does not prove side-view jumps, and steps that depend on random drops or unusual rule triggers are vaguer than the rest.
- **The `neon` treatment is disabled**: edge glow on painted art is noisy.
- **Promises about activity.** Firefighting, building a raft step by step or matching signs are told as missing, not made. An open-world finale has no tail step, a photograph is a photo spot, and an open world does not write a text nobody wrote.
- **Outdoor puzzles** exist in fields and towns only; an arena gets none, and a puzzle outdoors never guards the story.
- **Savanna, Egypt and Japan** have their own things and people; ground, pavement and backdrops still follow the biome, and some animals have no picture.

## Not measured

- Frame cost on real phones. Headless checks run under software WebGL at a fraction of real speed.
- How the audio sounds to a person. Synthesis is unit-tested and checked offline for silence, clipping and loudness only.
- How the test player's numbers (`HUMAN` in `packages/spec/src/tuning.ts`) compare with real play. They came from research, not from play data.
- **People's play.** The live path is proved with probe plays and scripted plays ([TELEMETRY.md](TELEMETRY.md#proving-the-live-path)), but the committed traces hold one play by a person. The step that opens issues has only run as a dry run.
- **How the handling models play in the hand.** Nobody has played them: the evidence is measurements, stills, scripted key presses and the bots.
- **Which HUD kit, handling model, voice and density people prefer.** The variant sets exist to ask.
- **New games written by Claude under the current text rules.** Claude has rewritten the words of the variant sets' base games with them; whole new games have only been written by the stand-in models.
- **HUD kits on a real phone.** The sizes are emulated.
- **Differences between model line-ups on whole games** (`/evals`). Each has three repetitions of five prompts, and on games shipped every line-up ties.

## Gaps

- No accounts: saves, bindings and a creator's edit tokens live in one browser.
- No unpublish button. Games are removed, and variant sets taken down, through `infra/ops-request.json`.
- No alarms or dashboards on failed jobs or spend.
- Sprites generated for one game are not added back to the library.
- Playwright is not a repo dependency; the headless scripts find a global install through `NODE_PATH`.
