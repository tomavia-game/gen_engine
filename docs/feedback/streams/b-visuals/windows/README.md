# Lit windows beside the drawn windows at night (open-world 3D)

Reported by stream I (`docs/feedback/streams/i-art/frames/night_windows_displaced.webp`): in `open_saltmarrow` at 23:00, on upper storeys a lit rectangle the size of a window stood about half a window beside the drawn window; ground-floor windows lit in place.

## Cause

Not the mask, and not a u mismatch between colour and light: both were read at the same doubled u. The fault was in which window a lit pixel counted as belonging to.

`worldMaterial.ts` decided each lit window by a hash of its cell, and for library facades the cell was the bay `floor(u * FACADE_W)`: one bay per tile of wall, two bays per copy of the art. That suited the older art, which drew two windows per image (`tex_city_facade`). The street art draws one window in the middle of the image (`tex_fb_facade_old_town_brick`: glass mask columns 20 to 42 of 64). So the bay boundary at texture u 0.5 ran through the middle of every window, and each half lit on its own throw of the dice.

The glass mask covers the stone lintel and sill as well as the glass (see "For stream I"). A lit left or right half therefore looked like a whole lit window standing half a window to the side of the drawn one. On the ground floor the share of lit windows is high (`min(0.9, uLit + 0.35)`), so both halves were usually lit and the window looked right. On upper storeys the share is `uLit`, so a single half was often lit alone.

A second fault on the same pixels made it look worse. The building number in the cell came from the varying `vMeta.y`, used unrounded. On some pixels of a triangle it interpolates a hair off its integer value, and the hash of that value is a different window. The result was dark horizontal stripes through lit windows and a lit area cut along the quad's diagonal (visible in the before crops).

## Fix (all in `packages/runtime`)

- `glass.ts` `windowIds`: every punched glass cell gets its window's id. Cells within two cells of each other count as one window, so shards between glazing bars join up, and a window cut by the image's left and right edges is joined across the edge. The id is written into the glass alpha (`ALPHA_GLASS - id`, from 205 down to 182). Every one of those values is still fully glass to the filtered `inWin` test, which starts at about 213. Day colour does not change.
- `windowCell.ts`: `WINDOW_CELL_GLSL` (`winCell`) reads the id unfiltered with `texelFetch` at the fragment's mask cell, at the same `facadeTexU(u)` the colour is sampled at. On a soft edge it takes the nearest glass cell instead. The decision is made once per copy of the art, window and storey. `litCell` is its TypeScript mirror, which the tests run on.
- `worldMaterial.ts`: punched glass uses `winCell`. The building number in every window cell is `floor(vMeta.y + 0.5)`.
- Unchanged: procedural facades (their own rhythm, which already lines up with their windows), towers (floors and panes), curtain walls, and art where no glass was found (the rhythm fallback; see "Not done").

## Proof

### Unit test

`src/render3d/open/windowCell.test.ts` builds facade art, runs it through `glassFacade` and `writeGlassAlpha` as `layers.ts` does, then walks a wall of several copies and storeys. It checks that every pixel well inside a window gets one cell, and that no two windows share a cell.

Against the old keying (`litCell` returning `floor(u * FACADE_W)`, as the shader did), 3 of 4 failed:

```
× lights one centred window per copy (the new art) as one, on the ground floor and every storey above
  windows lit in pieces: "0/0/0 -> 0:0 1:0", "1/0/0 -> 2:0 3:0", ... (all 12 windows: 3 copies x 4 storeys, ground floor included)
✓ lights two windows per copy (the older art) each as one
× lights a window cut by the image's edge as one across the two copies it spans   ("0/0/0 -> 1:0 2:0", ...)
× lights a round porthole as one                                                  ("0/0/0 -> 0:0 1:0", ...)
```

After the fix all 4 pass. The whole runtime suite passes: 83 files, 1773 tests.

### Every library facade

This is a one-off script, not committed: the mask of each of the 38 facade textures, decoded at 256 px, keyed over three copies. The table counts windows lit in pieces.

| Art | Before | After |
|---|---|---|
| One-window street art (old town brick and plaster, castle, beach, suburb, village, mountain, jungle stone, lab panel, towers...) | 1 of every 3 copies split | 0 |
| `tex_harbor_facade` | 9 of 15 | 0 |
| `tex_fb_facade_adobe` | 2 of 14 | 0 |
| `tex_fb_facade_farm_cottage` | 4 of 10 | 0 |
| `tex_fb_facade_jungle_stilt` | 5 of 25 | 0 |
| `tex_fb_facade_mountain_timber` | 3 of 25 | 0 |
| `tex_city_facade` (older art, two windows per image) | 0 of 12 | 0 |
| `factory_brick`, `plant_concrete`, `farm_barn`, `snow_chalet`, `station_hull`, `station_module`, `village_wattle` | 2 | 1 |

The remaining split on those seven is a band of glass that runs the whole width of the image. It lights per copy of the art, which is intended.

### Pixel check

`scripts/window-check.mjs` (run it through `scripts/heavy.sh --browser`) draws the same view at noon and at 23:00 with the scripted state, so the camera stands still. It finds the drawn glass by colour in the noon frame. For each drawn window with light at night, it takes the centroid of the lit pixels in the window's box, widened by three quarters of a window on each side and a third of a window up and down, and compares it with the centroid of the drawn glass. A window passes when the horizontal offset is under 0.15 of its width. "Before" is the same build with the `winCell` line switched off, which is the old shader exactly. The noon frames before and after are byte-identical in all three cameras.

| Camera | Before: windows, off, mean \|dx\|, median, max | After |
|---|---|---|
| chase | 21 measured, 11 off, 7.5 px, 4.5, 24.6 | 13 measured, 3 off, 4.0 px, 2.2, 16.9 |
| overhead | 7, 5 off, 7.3 px, 8.6, 14.0 | 3, 1 off, 2.1 px, 2.4, 2.8 |
| first person | 12, 11 off, 10.9 px, 10.4, 25.3 | 6, 1 off, 2.7 px, 1.8, 7.2 |

Chase camera, after, by storey (the full lists are in `window-check-after.json`):

- **Upper storeys:** (405,243) dx -3.7 on a 31 px window; (502,239) +2.2 / 18; (904,253) +0.7 / 15; (970,261) +1.3 / 23.
- **Ground floor:** (239,433) -2.6 / 48; (418,428) -3.3 / 30; (1096,445) -3.0 / 47.

The same windows before the fix:

- **Top storey:** (192,45) +16.2 / 55; (1149,59) -24.6 / 53.
- **Middle storey:** (217,250) +16.3 / 51; (1121,263) -22.2 / 49.
- **Ground floor:** (418,428) +9.6 / 30.

Halves lit to both the left and the right.

The windows still marked off after the fix are faults of the measurement, checked on the crops:

- chase (562,225) and (497,113) are small, far windows with a neighbour's light inside the widened box.
- chase (1272,441) is cut by the frame edge.
- first person (489,324) has a street lamp standing in front of it.

A small leftward bias of 2 to 3 px remains. The mask, lintel included, is slightly left of the glass: its columns run from 20 to 42 of 64.

## Pictures

Run notes: crops are 1:1 from the 1280x720 frames; full frames are at 800 px.

- `crop_night_chase_before.webp` / `crop_night_chase_after.webp` / `crop_noon_chase.webp`
- `crop_night_overhead_before.webp` / `..._after.webp` / `crop_noon_overhead.webp`
- `crop_night_first_before.webp` / `..._after.webp` / `crop_noon_first.webp`
- Full frames: `night_<camera>_before|after.webp`, `noon_<camera>.webp`

What they show:

- **Before:** half windows lit with half a lintel and sill, which read as a lit pane beside a dark one, to either side. Some lit windows have dark horizontal stripes through them.
- **After:** every lit window is lit whole, on the ground floor and above, in all three cameras, with no stripes.
- **Still visible after:** the lit area includes the stone lintel and sill, so a lit window is taller than its glass. A window that wraps a building's corner lights on both faces, because the drawn window wraps too. A building close to the first-person camera is dithered by the see-through hole, which is not window light.

## Not done, and for stream I

- **The mask includes the lintel and sill.** In `tex_fb_facade_old_town_brick` the mask covers rows 16 to 50 of 64; the glass is about rows 19 to 45. The stone (about rgb 200,185,150) is far from the brick's median colour, and it misses the frame rule (`lum > 200 && sat < 40`), so the colour rule counts it as glass. `wholeWindows` then fills the box. This is in `glass.ts`'s detection, so it is left to stream I. The lit stone is dimmed (`dark` is at least 0.25) but visible.
- **Facades where no glass is found** light the old bay rhythm (texture u 0.16 to 0.34 and 0.66 to 0.84 of each copy). For art with one centred window, that rhythm lies beside the drawn window: `tex_fb_facade_snow_log`, `tex_fb_facade_haunted_stone`, and `tex_fb_facade_haunted_clapboard` (window left of centre). Their windows are plain to see at a lower colour-distance threshold: snow_log's lit pane at about rows 12 to 19 and columns 13 to 22 of 32, and haunted_stone's green gothic pane in about columns 14 to 20. The detector misses them, so the renderer cannot know where they are. `tex_suburbs_facade` (two windows per image, blue glass in blue siding) roughly matches the rhythm. Better detection is stream I's to do; this change does not alter that path.
- **Walls run their u continuously around a building's corners** (`chunk.ts`), so a window can be cut by a corner. That is in the day art too. Changing it would change day frames, so it is left alone.
- 139 pairs of buildings in `open_saltmarrow` share a wall line. Those walls face inward and the stripes came from the unrounded building number, not from z-fighting, but the shared walls are worth knowing about.
