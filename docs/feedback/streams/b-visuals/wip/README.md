# Work stopped at the pause (2026-12-14, about 23:25 UTC)

`husk-at-pause.patch` is the half-done work on the husk's burnt-out look (the car wreck 30 s after the blast, which does not read as a car from overhead at night). It is a diff against `f6f2090b`, kept here as a file so it survives the machine; it is applied nowhere. It holds the harness fix for the lamp spot (committed by the worker), and uncommitted changes to the char bake, the wreck plan and the vehicle layer whose before and after pictures were never finished or looked at. Nothing in it has been tested by the stream's lead.

Also stopped unfinished: the regional flow and the cover check on `2deb2622` (they were waiting for a browser; typecheck and the 1935 runtime tests had passed on it). Held on a worker branch and not merged: the runtime half of #146 (commit `a03fc4cc`, authored night and rain), which needs the lead's ruling because it changes how a reference city game looks at noon; that branch exists only on this machine.

`146-authored-night-and-rain-a03fc4cc.patch` is commit `a03fc4cc` as the worker made it (the runtime half of #146), kept here as a file at the lead's request so it survives the machine. It is applied nowhere: it is not merged into this branch and no ruling has been made on it. `git am` applies it on top of its parent `b2c2a292` (the #142 commit, which is in this branch).

Wave 4 (branch `visuals-w4-husk`) took `husk-at-pause.patch` up, reviewed it and finished it; what it kept and
changed is in `../wave4/README.md`. The patch file stays here as it was.
