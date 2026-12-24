# Status

What is solid, what is weak and what nobody has measured. Change a line here when the thing it describes changes; history is in git.

## Decisions that stand

- One art family, painted storybook. Variety comes from palettes, hue rotation and render treatments.
- Open worlds are 3D with a 2D fallback. Regional games are 2D; the 3D diorama for regional top view exists in the runtime, but compile never selects it.
- A prompt that names a well-known game means "that kind of game": its structure and mechanics, never its names, characters, map or missions.
- Fuller open worlds matter more than fast ones. The creator reviews the plan before it is built, with a skip.
- The live limits are the owner's guards: games per address per day (`MAX_JOBS_PER_IP_PER_DAY`), a daily spend cap (`DAILY_SPEND_CAP_USD`), a spend cap per game past which no image is generated (`MAX_USD_PER_GAME`) and three edits per game (`REVISION_LIMITS`). Do not loosen them unasked.
- Making a game needs the shared access code (`CREATE_ACCESS_CODE`). Playing and the gallery are public.

## Solid

- **Every enabled vocabulary id is implemented** in the sim, with telegraphs and the fairness floors enforced in code (`packages/sim/src/coverage.test.ts`).
- **The guide is truthful.** A bot that only follows the guide wins the reference games (`packages/verify/src/dynamic/guide.test.ts`).
- **A game ships only when the bots finished it.** Regional games: the whole game by the playtest bot, bosses balanced, then the simulated human of the chosen difficulty. Open worlds: every kept story mission and the finale.
- **Both open-world reference games are won with every system on**, on five seeds, including a retry of every failable stage (the open-world acceptance run).
- **Stored games keep playing as proved.** Generator and simulation versions gate every rule that would move them, and the replay gate re-verifies every stored result with no model call.
- **Publishing is atomic per version** and a republish never ships a harder number.
- **Play data is a closed set**: nothing a client sent reaches a committed file or a prompt unless the code already knows the value (`packages/telemetry/src/aggregate/hostile.test.ts`). Against a local site the `telemetry` browser flow follows a play from the page to the game's file, its traces and the owner's page.
- **One place decides what is on screen.** The message director applies its density's policy to every game, and a source test keeps the HUD kits from reading instruction text themselves (`packages/runtime/src/ui/kits/render.test.ts`).
- **The HUD kits are different designs**, not recolours: any two differ in where elements sit, their form, type and motion, and each is complete for keyboard and touch (`packages/runtime/src/ui/kits/kits.test.ts`).
- **A published variant was proved like a republish**, and the publish refuses a built file that no longer matches its set.

## Weak

- **Edits that add content.** Requests that turn a dial (easier, a name, a look) work. Requests that add things often end unpublished.
- **Open-world generation.** Most prompts end as a proven open world, but what survives the repair ladder varies: usually every story mission or all but one, sometimes far fewer. Each new batch of prompts has found a new kind of authoring defect. Replay the stored runs (`packages/pipeline/scripts/replay.ts --ladder`) before paying for a smoke run.
- **What the open-world bot cannot prove.** It does not sail or grow crops, and chases and escapes at high wanted levels are fragile. Prompts keep those out of required stages; a mission that still needs one is simplified or cut.
- **Regional layouts.** `side_hub`, `side_vertical` and top-view dungeons with combat rooms fail on some seeds and are rescued by the ladder, sometimes at the cost of the middle regions. Side-view levels keep most of the action near the ground.
- **SubQ Savant is slow.** A regional game takes several minutes and an open world can run close to the worker's wall; on a slow day the job chooses a smaller game or fails early. Its reading of the prompt sometimes times out, and the design sheet then comes from the prompt's words.
- **Intake runs inside the API's 30-second request**, with little margin.
- **City balance.** Boss tuning assumes melee; with guns the auto-balance multipliers land low.
- **Looks of the newer open-world systems.** First-person hands and held items are shapes drawn in code, interiors are sparsely furnished, animals have no walk frames, and the 2D fallback draws the newer entities as simple marks.
- **Text style.** A game without `spec.meta.text` keeps the text it has; only a newly generated game is written in a voice. Of the checks for a written game, only the limits are repaired (by cutting); a long dialogue, recited steps and machine-written patterns are warnings nothing fixes. The simulation's street-event and night sentences are still long: the director shortens what it shows, the simulation does not.
- **The classic HUD** (`kit: classic`, never chosen automatically) still falls back to the instruction when the director gives it nothing; only the kits are held to the director by a test.
- **HUD kits share their map screen**: map left, list right in every kit, differing in frame, type and colour only. One kit's pause drawer scrolls its controls list on a short screen.
- **Variant sets go stale silently.** A built file records what it was made from, not the simulation or the checks, so every set has to be built again on the tree that is released; and the build's test player uses wall-clock budgets, so a build on a busy machine refuses variants a quiet one proves.
- **Handling models cover open worlds only.** A regional 2D game has no `spec.feel`; its handling is the same in every game. No HUD kit reads the handling cue (`FeelCue`) yet, so a crosshair does not open with the spread.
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
- **People's play through the new recorder.** The live path is proved with the probe play and with scripted play on the live site ([TELEMETRY.md](TELEMETRY.md#proving-the-live-path)): a player held against a wall reached that game's trace and brief as a stall, and a `?probe=1` play reached the probe file and no game's file. The committed traces hold one play by a person so far. The step that opens issues has only run as a dry run.
- **How the handling models play in the hand.** Nobody has played them: the evidence is measurements (`packages/sim/src/handling/handling.test.ts`), stills and the bots. The `feel-city` variant set exists to ask.
- **Which HUD kit, voice and density people prefer.** The variant sets exist to ask; the word counts behind the text styles are headless measurements (`packages/verify/scripts/text-measure.ts`), not a person's judgement.
- **HUD kits on small phones**: screens smaller than 375 px are unchecked, and no browser flow answers the sheet's screen-look question.
- **Differences between model line-ups on whole games** (`/evals`). Each has three repetitions of five prompts, and on games shipped every line-up ties.

## Gaps

- No accounts: saves, bindings and a creator's edit tokens live in one browser.
- No unpublish button. Games are removed, and variant sets taken down, through `infra/ops-request.json`.
- No alarms or dashboards on failed jobs or spend.
- Sprites generated for one game are not added back to the library.
- Playwright is not a repo dependency; the headless scripts find a global install through `NODE_PATH`.
