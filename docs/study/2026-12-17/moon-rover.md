# moon-rover (round D): failed, SubQ Savant too slow

**Asked:** "An open world on a small moon colony. I am a rover mechanic. Drive rovers between the domes, deliver spare parts, repair broken airlocks, get back under cover before each dust storm, and at the end restart the colony's main reactor." Sheet: chase camera, size M, standard, interiors and secrets; written by SubQ Savant. Made on the live Milestone 4 build, job `r26jr84v35674ejh`. Data: [data/moon-rover/](data/moon-rover/).

**Result:** failed after 187 s, $0.0013 spent (155 tokens in, 2635 out, no images). `job.json` holds `failure: {stage: "brief", kind: "internal", seconds: 181}`.

**What the creator saw.** The idea page said "We could not read your idea in detail in time, so these choices start from its plain words." The build then ran for three minutes and ended with "Something went wrong while making your game. Please try again with the same idea or a new one." (`data/moon-rover/web/`). Nothing said that the writing model was slow, or that switching SubQ Savant off would work.

**Why, from ROUND-D.md and the worker's log.** The pace check measured SubQ at 17 tokens a second ("a regional game would need ~2361 s, 749 s left") and stopped the plan phase with the sentence written for this case. That was the right call. But the failure was classed `internal`, so the creator got the generic sentence. The job also went on to the build phase and measured the pace again for 90 s before it failed the same way. Filed by the lead as #267.

**What it confirms.**
- #233 (a Savant open world comes out as a platformer): **not confirmed, and not disproved.** The job stopped before intake had finished, so this round shows nothing about what kind of game Savant would have made. #233 stays open.
- #171 (what a failed open world tells the creator): this failure is not an open-world proof failure, so the #171 sentence was never used. #267 covers the generic sentence.

No playthrough: no game was made. No new issue from the study stream; #267 is the lead's.
