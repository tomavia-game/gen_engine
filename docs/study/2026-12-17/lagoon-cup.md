# lagoon-cup (round D): failed, a boat world that cannot be proved

**Asked:** "A boat racing game with no weapons and no fighting. I am a new skipper in a town of canals beside a wide lagoon. Win four boat races on different routes, earn money to buy faster boats between races, and win the Lagoon Cup at the end." Sheet: chase camera, size M, standard, no fighting, intense; arrow-key preset. Data: [data/lagoon-cup/](data/lagoon-cup/).

**Result:** failed after 446 s, **$2.71** spent (705k tokens in, 69k out, 8 images). `failure: {stage: "assets", kind: "unproven", codes: [open.stage_invalid, playtest.open_mission_failed, playtest.open_mission_stuck, playtest.open_race_short], told: true}`.

**What the creator saw.** On the idea page, the notice said racing games cannot be made yet; its sentence has a slip (#270). The creator's pick was "City of crime". At the end the page showed this (`job.json` `error`, verbatim):

> We could not make "The Lagoon Cup" (its step "Race from Cup Buoy to Sandbar Light, 6 rings" can never be done), "Crane Row Run" (the test player could not finish "Drive the Swift Gull to Crane Row") and "Copper Dash" (the test player could not find the way to Clocktower Steps) playable, so we stopped instead of publishing a game that cannot Try again, or ask for a smaller world or a shorter story.

The sentence is cut off after "a game that cannot". The advice that #171's fix adds ("Try again, or ask for a smaller world…") is kept whole, but the reason in front of it lost its end ("be finished."). The creator reads "a game that cannot Try again". **New issue** (#278). It is a wording fault in how three failures are put into one sentence, not a cause of the failure.

**Why it failed, from ROUND-D.md (no new investigation).** The world came out as a canal town in which every vehicle is a boat. On the first run 5 of 14 missions were stuck and 3 were lost. The ladder made ten full runs on three seeds (`seed, open, soften, simplify, simplify, sure, sure, home, home`). At the end:
- a sail to another district still reported "the way from Sunbar Lagoon is blocked" after every gate was opened;
- a timed sail and the finale's race ran out of time;
- two races finished within 5 seconds of their start;
- the `home` rung had moved the finale's races so that each ran from the Race Office back to itself (`open.stage_invalid`).

Filed by the lead as #268 (boat worlds) and #269 (the `home` rung and races).

**What it confirms.**
- #248 (a race with no race) and #251 (a no-fighting world that kills): **not confirmable.** No game was published.
- #250 (a car the story asks you to buy is handed over free): not confirmable for the same reason.
- #171: the failure was told with the open-world sentence and the advice (`told: true`), so that part is **confirmed**. The cut sentence above is new.

No playthrough: no game was made.
