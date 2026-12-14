# Open sky between floating islands (stream B, milestone 2)

Stream K's islands layout (`spec.open.layout: "islands"`, `packages/worldgen/src/open/islands.ts`) cuts a channel between districts. When a district is `sky_islands` the channel is open sky: its tiles stay `Tile.Water` for the sim and their floor material is `terrain:<biome>:sky`. That key is the only thing the renderers read (`packages/runtime/src/assets/skyFloor.ts`).

## The probe

Stream K's `sky_vale` probe: `open_sundered_vale` with `open.layout = "islands"`, `open.size = "L"` and the `greenhollow` district set to `sky_islands`, seed 1 (320 x 320 tiles). Build its bundle with

```bash
# the spec: the fixture with those three changes, written to a JSON file
npx tsx packages/runtime/scripts/build-open3d.ts --spec <sky_probe.json> sky_probe
scripts/heavy.sh --browser node packages/runtime/scripts/sky-check.mjs
```

`sky-check.mjs` finds the bridge over open sky nearest the start (219.5, 238.5, running north to south), stands the player on it and takes every picture here. The "before" pictures are the same world with `nosky=1`: every sky floor turned back into a plain floor, which is what the renderers drew before this change (water).

## What each picture shows

| File | What |
|---|---|
| `3d_overhead.webp` | 3D, overhead camera, on the bridge. The channels either side are the void (haze, faint clouds below), the islands' rock rims and undersides show at their edges, the bridge is a deck across nothing. |
| `before_3d_overhead_water.webp` | The same view before: the channel was sea. |
| `3d_chase.webp` | 3D, chase camera, looking along the channel. The far island hangs over the void: a rock rim, then an underside tapering inward and fading into the haze; the bridge's parapet runs along its edge. |
| `before_3d_chase_water.webp` | The same view before (water). |
| `3d_first.webp` | 3D, first person, looking along the channel: island undersides receding into the haze on both sides. |
| `2d.webp` | The 2D fallback: the channel is a pale sky with soft clouds, each island has a dark rim and its rock face hangs over the sky on its south side; the path across is the bridge. |
| `before_2d_water.webp` | The same 2D view before (water). |
| `check.json` | The pixel check below, as measured. |

## The pixel check (measured, `check.json`)

On the overhead view, 16 screen points over the channel at least three tiles from any land, and 11 on the bridge deck. Noise floor: two captures of each render 30 frames apart with the sim held (water, clouds and animation move): 17.5 (colour distance, 0 to 441). Bar: 3 x noise = 52.6.

- Channel against the water render: 97.8 (mean 152,154,140 against water's 79,100,103). The void is a neutral haze, the water was blue-green. Pass.
- Bridge deck against the channel: 196.3 (the deck is drawn in both renders, 36,34,37 against 38,36,37 before). Pass.

## Cost (sky probe, measured)

- Whole world, all 100 chunks built in Node: open-sky tiles lose their water beds and surfaces (water triangles 38,048 to 3,684, water meshes 68 to 9, the rest being lakes), the undersides add 51,672 triangles in the chunks' opaque meshes (no new draw call). Net: 258,258 to 241,336 triangles; up to 59 fewer draw calls with every chunk streamed. The cloud deck adds one draw call of two triangles.
- In the browser, the overhead view on the bridge at the same spot: 179 draw calls and 132,692 triangles against 181 and 124,612 before (more underside in view than water was).

## What is weak

- Island edges are tile-stepped: the rim follows the tile grid, so from overhead a diagonal shore is a staircase of rock (the sea had the same steps, hidden by its sloping banks). Smoothing it needs corner offsets in the chunk builder or a smoother edge from worldgen.
- The cloud deck is faint: most of the void reads as plain haze (the dome's colour below the horizon). It never shows the clear colour, but it is flat.
- Bridge parapets are single planes in the biome's wall art; they read from chase and first person, barely from overhead.
- The underside uses the district's `terrain:<biome>:wall` art (mossy on these biomes), darkened and hazed with depth; a dedicated rock-underside texture would read better.
- 2D: the bridge itself is the plain path; it has no side shading of its own over the sky.
- Fishing over a sky tile (the sim may allow it, it says Water) still draws a bobber and splash in the flesh layers; nothing here suppresses it.
