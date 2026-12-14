# Round C configs

The set no fix has seen: round B's seven held-back concepts plus `sky-shepherd` (failed in round B, #169), made on the Milestone 2 build after 00:00 UTC on 2026-12-15 from the lead's machine, eight games, the site's daily limit. Each file is the round B config named in `round_b_config`, unchanged except:

- `order`: cheap regional games and open worlds alternate, so a slow failure early does not leave the regional half unmade if the day's money runs short: paper-fox, dry-gulch, kitchen-titans (Savant, tough), oasis-keepers (Savant, relaxed), tide-knight, last-ferry (18+, tough), redline-canyon, sky-shepherd.
- `redline-canyon` carries one plan-review change ("Make every race at least a minute long, through several streets..."): the only round C game that exercises the review's change path, and a test of #110 (six-second races).

Command (lead's machine): `scripts/study/make-round-web.sh c --date 2026-12-15 --no-revise`, then `keep.sh` as in round B; revisions with `--revise-only` after version 1 has been played. `hotel-heron` (failed in round B, #170) is not in the eight: it is remade on the first day with a free slot after its fix is deployed.
