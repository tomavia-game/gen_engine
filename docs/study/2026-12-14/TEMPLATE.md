# <Title> (`<slug>`, round <A|B|C>)

| | |
|---|---|
| Play page | `https://gen-engine-ten.vercel.app/g/<gameId>` (unpublished: opens in the creator's browser only) |
| Bundle | `<specUrl>` |
| Job / game / seed | `<jobId>` / `<gameId>` / `<seed>` |
| Kind | <view, render, genre, open family, camera> |
| Made | <date, UTC time>, <seconds> s from start to done, $<cost> (<tokens in> in, <tokens out> out, <images> images) |
| Models | default |

## The request

**Prompt.** <the prompt, verbatim>

**Sheet.** <each question: what intake preselected, what was sent, what the sheet did not offer>. 18+: <found themes, confirmed or not>. Notes: <text or none>.

**Plan review.** <not used | the plan as shown in two or three lines, the change asked, what the revision did with it>

## How generation went

<Stage table from the timeline: stage, seconds, notes shown to the creator. Then `Job.changes` verbatim (what the build cut or changed), and what of the prompt did not arrive in the game.>

## What was asked against what was made

<A short table: each thing the prompt and the answers asked for, and whether the game has it, has it in a weaker form, or lacks it. A person who typed the prompt would check exactly this first.>

## Playthrough

### In Node with the bots
<Per skill and seed (regional) or per mission (open world): outcome, simulated time, falls, where the bot struggled. Source: `botplay.md`.>

### In the real player
<In play order: title, briefing, each stage or mission, each fight, each fall, the ending. For every beat: what the screen showed, what the guide said, what was done, how long it took on the sim clock, and the screenshot. Say plainly where the run was carried forward by an injected jump and why.>

## Issues

Severity: **blocker** (cannot finish, or the game is not what was asked for at all), **major** (a person would likely stop, or a main promise is broken), **minor** (noticed, worked around), **polish**.
Area: sim, worldgen, verify, pipeline, runtime, assets, web, server.

### <slug>-01: <one line, what the player sees>
- **Severity / area:** major / runtime
- **Evidence:** <state values, the screenshot `img/<slug>-...webp`, the log line>
- **Reproduce:** <game id, seed, the steps or the saved state and the keys>
- **Expected:** <what should have happened>
- **First guess at the cause:** <file and function if found; say "guess" when not confirmed in code>
- **Why the build did not catch it:** <the verify check or bot behaviour that let it through>

## What worked well

<Specific things: a mission that read clearly, a fight that was fair, art that fit.>

## Numbers

| Measure | Value |
|---|---|
| Bot: finished at low / mid / high skill | |
| Bot: simulated minutes to finish (mid) | |
| Bot: falls (low / mid / high) | |
| Real player: sim minutes played, share reached without an injected jump | |
| Console errors / failed requests / HUD findings | |
| Issues: blocker / major / minor / polish | |
