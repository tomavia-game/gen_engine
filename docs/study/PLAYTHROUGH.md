# How to study one game

The brief for whoever (a person or an agent) plays one generated game for the study and writes its doc. The harness is in `scripts/study/`; the doc's shape is [2026-12-14/TEMPLATE.md](2026-12-14/TEMPLATE.md).

## What you are given

A run folder `study-runs/<round>/<slug>/` (not committed) with: `intake.json` (the design sheet as offered), `state.json` (answers sent, answers the sheet did not offer, ids, cost, `changes`), `plan-N.json` (when the plan was reviewed), `timeline.jsonl`, `job.json`, `game.json`, `bundle.json`, `assets.json`, the title card, and the config that made it in `scripts/study/rounds/<round>/`. `secret.json` holds the edit token: never print, copy or commit it.

## The standard

You are the first person to play this game. The creator typed a prompt and expects that game. Judge it as they would, then as a player who has never seen it would.

- **Asked against made.** List every concrete thing the prompt and the sheet answers asked for (the hero, the setting, each activity, each system, the ending, the tone, the camera, the length, the difficulty) and check each against the shipped spec and against play. A thing cut by the build is an issue even when `Job.changes` admits it: say whether the creator was told, and whether the game still makes sense without it.
- **Every line of text.** Read all player-facing text in `inspect.md`. Wrong grammar ("3 Relay Mast As"), a verb that does not fit ("Drive to" for an animal you ride), an instruction that names the wrong place, text that contradicts the game (a "no fighting" game with a "Defeat" stage), mood where an instruction is needed, names of existing games or characters.
- **Every picture.** Look at the title card and at every screenshot (open the image files; do not judge from file names). A sprite that is not what its name says, two characters who look the same, a floating prop, a blank card, text off its box, a HUD element over another, a thing drawn at the wrong size, a missing texture. The asset table in `inspect.md` lists poor matches; confirm each by looking at the picture on the CDN or in `library/` before you call it an issue.
- **Every stage, mission and fight**, in the bot's run and in the real player. Where the bot struggled, where a person following the on-screen guide could not tell what to do, where a timer or a fight is not manageable for a person who is still learning the controls, where the game can be finished without doing what the story says, where a stage finishes itself.
- **Evidence a fixer can act on.** Each issue: the spec fragment or state values, the screenshot, the steps or the saved state that reproduces it (game id, seed, state file, keys), what should have happened, and a first guess at the cause after reading the code (file and function; say "guess" when you did not confirm it). Also say why the build did not catch it: which verify check, bot or repair should have.
- **Do not fix anything.** No changes under `packages/` or `apps/`. The study records; the streams that own the code fix.
- **Do not make games.** Only the study lead creates jobs on the live site.

## Steps

1. **Read.** `node_modules/.bin/tsx scripts/study/inspect.ts <run-dir>` writes `inspect.md`: settings, both verify passes on the shipped spec, text issues, every text, every stage with the engine's own instruction, the asset table with flags, world checks. Read all of it.
2. **Bot play.** `scripts/heavy.sh node_modules/.bin/tsx scripts/study/botplay.ts <run-dir>` writes `botplay.md` and `states/`. For anything the bot failed or did oddly fast, rerun the single case with the verify CLIs (`packages/verify/scripts/playtest.ts`, `open-playtest.ts <bundle.json> <seed> <mission> --log`) and read the log until you can say what happened.
3. **Real player.** `scripts/heavy.sh --browser node scripts/study/play-live.mjs <run-dir> ...` plays the live play page in headless Chromium and writes `live/` (screenshots at every beat, `log.jsonl`, `report.md`). One browser at a time on the machine; the gate makes you wait your turn. Play from the title to the ending following the guide. Where the scripted player gets stuck, first decide whether a person would be stuck too (that is an issue) or the script is clumsy (say so, then carry on from the saved state of the next stage). For open worlds every mission must have been seen in the real renderer: its offer, its opening, its key moment, its end card.
4. **Look.** Open every screenshot. Note the file name next to each thing you see.
5. **Write** `docs/study/<date>/<slug>.md` from the template. Evidence images: convert the few screenshots that prove an issue to WebP at most 960 px wide, quality 70, into `docs/study/<date>/img/<slug>-<nn>-<what>.webp` (for example with `node -e` and `sharp`, or `cwebp`, whichever the machine has), and link them from the issue.
6. **Report** the issue list to the study lead: id, one line, severity, area. The lead deduplicates across games and files the GitHub issues; do not file them yourself.

## Severity

- **blocker**: the game cannot be finished by a person, cannot be made (a failed build), or is not the kind of game that was asked for.
- **major**: a person would likely stop, a main promise of the prompt is missing, or a system is plainly broken in play.
- **minor**: noticed and worked around; wrong but not in the way.
- **polish**: looks or reads a little off.

## Area

The package that has to change: `pipeline` (what the models were asked, compile, repair, the ladder, asset choice), `verify` (a check or a bot that should have caught it), `sim`, `worldgen`, `runtime` (renderers, HUD, input, audio), `assets` (the library lacks the picture), `web`, `server`. When two are involved, name the one where the fix belongs and mention the other.


## The first frame (rule from 2026-12-14, lead)

Before any key is pressed, the first frame of every game is looked at as a picture and the answer is written in the game's doc: can I see who I am, who to talk to, and where the goal text is? (Occasion: The Drowned Archive in round B, whose hero stands behind a boundary bush at the start with only the hat's tip showing, #209; no study pass looked at that frame as a picture.)
