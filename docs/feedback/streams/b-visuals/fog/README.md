# Fog as fog, not smudges on the lens (issue #143)

Command (one headless browser; about five minutes under software WebGL, high quality as the study played):

```bash
scripts/heavy.sh --browser node packages/runtime/scripts/fog-check.mjs [--views overhead@21,chase@21,first@21,chase@13,2d@21] [--handin --tag after]
```

It serves `packages/runtime/dev/fog.html`: Fog and Rye's study bundle on the real sim and renderer, the
sim held after a second, the camera turned down the longest clear street, and the same view drawn clear
and in the fog horn's full fog (weather "fog", lighting "eerie" in both, so only the fog differs; the
renderer is told the weather as the sim's `ambience` event tells it). Checks: `near` (within 4 tiles of
the player the colour must not change: mean difference under 12 of 255), `far` (far things fade into the
haze), `lens` (no weather particle over a large share of the view, none seen over more than 1% as share
times alpha).

## Cause

`Weather3` (`packages/runtime/src/render3d/weather.ts`, the `"fog"` case) drew fog as 3 to 6 tile soft
camera-facing sprites 0.3 to 0.9 tiles up, in the palette's haze colour (brown in this game), spawned in a
box around the camera's focus that assumed a camera looking north. From overhead at high quality the
tilt-shift blur turned them into out-of-focus brown discs over the street; from chase and first person
they hung between the camera and the player. The open world's scene fog did not change with the weather
at all. The 2D renderer (`render2d/weather.ts`) drew 16 sprites 0.4 to 0.7 screen heights tall across the
lower half of the screen, over the player.

## What changed

- `render3d/open/fogHaze.ts` (pure, `fogHaze.test.ts`): fog strength from the weather and mood (fog 0.6,
  fog with "eerie" 1: the fog horn thickens it), rolled in over about 5 s; the haze distances (the near
  distance is never closer than 4 tiles beyond the player in any camera, so the player, enemies,
  telegraphs and the ground there are never fogged; the far distance closes to 14 tiles past that, 6
  overhead); the colour, the sky's fog colour taken 80% toward grey-white by day and dark blue-grey at
  night. With no fog every number is exactly as before.
- `OpenWorld3D.applyDay` applies them to the scene fog, the sky, the clouds and the water's sky colour
  (lines marked #143; the clock and light code around them is unchanged).
- `Weather3` fog: thin flat banks lying on the ground (4 to 7 tiles, alpha 0.07 fading out, slow), in a
  ring 8 to 18 tiles from the focus, in the haze colour (`Weather3.tint`, set by `Renderer3D`).
- 2D: 12 faint grey banks along the bottom edge only, alpha 0.1 to 0.18, clear of the player.
- `Particles.cover` / `viewShare` measure how much of the view a weather particle covers
  (`weatherFog.test.ts`; the old fog fails it).

## Numbers (run of 2026-12-14 about 22:40 UTC, before the last change to the far measure)

| view | near before / after | lens before / after | far after |
|---|---|---|---|
| overhead 21:00 | 3.0 / 1.3 (noise 1.5) | 18.7% at alpha 0.12 / 10.6% at 0.07 (share x alpha 0.007) | not shown: see below |
| chase 21:00 | 4.0 / 3.5 (noise 6.8) | a sprite in front of the near plane / 5.1% at 0.04 | 0.29 |
| first 21:00 | 8.8 / 6.8 (noise 7.7) | a sprite in front of the near plane / 2.7% at 0.07 | see below |
| chase 13:00 | 2.0 / 1.4 (noise 3.3) | a sprite in front of the near plane / 5.1% at 0.04 | 0.13 |
| 2D 21:00 | 13.8 (fail) / 4.3 (noise 0.9) | n/a | n/a |

`far` is the median ratio of far points' colour distance to the haze as drawn, fog over clear (under 0.8
passes): down the street in chase the far houses and road go most of the way into the haze by day and
by night. Before, the scene fog did not move (ratio 1.0).

Not proven: the overhead `far` check and the first-person one. Overhead sees about 11 tiles up the
screen and keeps 4 clear, so the haze shows only at the top edge; the first measure sampled points hidden
behind the building in front, and the reworked one (the road up the street, contrast) had not finished
when this was handed in. In first person the reference point for the haze landed on a street lamp's glow;
the reworked measure takes the median of the street's far end. The 3D near and lens checks pass in all
four views and the 2D near check passes.

## Pictures

`<view>-clear-<tag>.webp` and `<view>-fog-<tag>.webp`, before and after, 320 wide. Looked at: by day in
chase the street ahead fades into a pale grey and the far buildings dissolve into it while the player,
the lamp and the near pavement are unchanged; it reads as fog. At night the far end of the street goes to
a dark blue-grey and the stars go; it reads as night mist, subtler. Overhead the change is small: faint
grey banks on the ground at the edges of the view and no brown discs (before: grey-brown blurred discs
over the street, the study's complaint). In 2D the white band across the lower half, over the player, is
gone; a faint band stays at the bottom edge.
