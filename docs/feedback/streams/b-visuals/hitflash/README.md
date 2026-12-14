# #142: a large pale boss's hit flash hid the player under it

Straw Sentinel (`docs/study/2026-12-14/data/pumpkin-watch/bundle.json`), the Thiadoth Vetreir Stag (scale 2, generated art, mean luminance 0.65), on the real 2D renderer at 960x540, quality high. The boss stands half a tile below the player, so it is drawn in front (top view: further down the screen is in front) and its legs cover the player; a ring warning sits at its feet and a circle under the player.

| Picture | What it shows |
|---|---|
| `before_calm.webp` | The scene with no hit. |
| `before_hit.webp` | The old flash on the hit frame: the art added over itself in white at 0.9 turns the pale stag into a white mass; the player between its legs is a faint smudge. |
| `after_hit.webp` | The new flash on the hit frame: a warm tint at 0.28 over the stag's own art (it stays readable), an orange outline flash, and the player drawn through the boss as a dark figure. |
| `after_hit_3.webp` | Three ticks later: the tint has faded, the outline is fading. |
| `crop_before_after.webp` | The boss and player cropped, before on the left, after on the right. |

## Cause

`packages/runtime/src/render2d/entities.ts` (before this change, line 511): `fl = 1 - hurtT / 9` for 9 ticks after every hit, drawn as an additive white copy of the sprite at `fl * 0.9`, whatever the body's size or colours. On white art an additive white copy saturates; at scale 2 the white mass covers a fifth of the view; and a dart every 0.28 s (17 ticks) re-armed it to full every time, so it was white half the fight (with the sickle orbit, most of it). The player's see-through copy (`drawGhost`, alpha 0.3, tinted near white) vanished on the white body. The diorama (`render3d/entities.ts`, mix toward white at 0.85) and the open world's passers-by and animals (`render3d/open/crowd.ts`, `flesh/wild.ts`, colour times 2.2) had the same rule.

Draw order: in top view entities sort by their feet (`zIndex = y`), so a boss standing below the player is in front of it, which is right for depth. Telegraphs are drawn in the overlay above every entity (`Renderer2D`: `overlayRoot` holds the telegraph layer), so a warning is never behind a boss in 2D; it was hidden only by contrast (an amber ring on pure white). The player was already drawn again over everything at alpha 0.3, which did not read over a white body.

## Fix

- `packages/runtime/src/assets/hitFlash.ts` (pure, `hitFlash.test.ts`): size (the sprite box over the view area), seconds since the hit and the art's mean luminance give strength, colour, mode and an outline strength. A small body flashes fully (0.9) for 0.15 s as before. A large one (a fifth of the view) gets at most 0.34 for 0.1 s plus an outline flash. Art with a mean luminance of 0.6 or more flashes toward warm red-orange multiplied over its art, not toward white. A hit within the refractory time of the last full flash (0.1 s small, 0.32 s large) re-arms to 0.45 of the peak only.
- `assets/spriteLuma.ts`: the art's alpha-weighted mean luminance, measured once per frame image on a 24 px canvas and cached.
- 2D (`render2d/entities.ts`): the flash sprite is additive white or a normal-blend warm copy. On a large body the rim (the slightly larger copy behind the sprite) grows and takes the flash colour as an outline. The player's see-through copy is drawn after every body is placed: when a foe drawn in front covers a third of the player's box, the copy is dark (0.62) on a pale foe and light (0.55) on a dark one, using `ghostLook` and `occluder`. The death pop of a large body is capped too.
- 3D diorama (`render3d/entities.ts`): the same rule through the card's `uFlash` and `uFlashColor`. The body's area is measured against the overhead view (24 by 13.5 tiles), times 3 in chase or first person. The 3D player ghost and the 3D telegraph decals were not changed (see the stream report).
- Open world (`render3d/open/crowd.ts`, `flesh/wild.ts`): `cardFlash` scales the card colour, with the size cap and the warm rule.

## Proof

`scripts/heavy.sh --browser node packages/runtime/scripts/hitflash-check.mjs --out DIR` (add `--label before --report` for a run that only prints). The script fetches the stag's own sprite through Node, so run it with `NODE_USE_ENV_PROXY=1`. It plays a barrage at the dart rate (one hit every 17 ticks) and at twice that (every 8 ticks), 6 hits each, and measures every frame. The numbers are in `hitflash-before.json` and `hitflash-after.json`.

| Per barrage (darts / darts and orbit) | Bound | Before | After |
|---|---|---|---|
| Saturated white (all channels 240 or more) in the boss's box, worst frame | under 10% | 31.4% / 31.5% | 1.9% / 1.9% |
| The same, mean | | 13.7% / 26.7% | 1.0% / 0.6% |
| Player region under the boss (883 px): mean distance from pure white, worst frame | at least 100 | 78.6 / 79.4 | 163.7 / 164.8 |
| The same region against the same instant without the player, worst frame | at least 40 | 21.1 / 23.2 | 64.1 / 68.8 |
| Warning region under the boss (4475 px): distance from white, worst frame | at least 100 | 69.8 / 69.6 | 110.0 / 114.7 |
| Hurt against calm inside the boss, over the noise floor | over 2x | 4.7x / 11.2x | 4.5x / 10.3x |
| Flash strength drawn: max, mean | | 0.90, 0.26 / 0.90, 0.55 | 0.34, 0.05 / 0.34, 0.09 |

The old renderer fails the white-mass, player and warning checks. The new one passes all of them, and hurt still differs from calm by more than the regional flow's margin. The regional flow (`state-regional-flow.mjs`, Lantern Fox's seal golem, a small dark foe that still flashes white) reads `PASS hurt enemy: ... 18.75 x, needs 2 x; flash 0 -> 0.8`.

The bounds are where the old flash and the new one part. A bound below the old values would pass a white mass: 40 from white was met by the old flash at 79.
