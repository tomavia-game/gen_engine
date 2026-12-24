# Open-world art

What a renderer and a resolver need to know about the art made for open worlds. The library, the manifest and the tooling are in [ASSETS.md](ASSETS.md).

## Layouts

- **Directional sheets** (`dirs` job type) for vehicles and mounts. `frames.dir` holds five views in this order: S (facing the viewer), SE, E (side view, front at the right), NE, N (facing away), all drawn from above as the 3D camera sees them. West-facing views are mirrors. `frames.top` is one straight-down view with the front pointing east, to be rotated by the heading. All six frames share one scale; `tiles` is the vehicle's length. Vehicles with roof lights carry `light` and the role `siren`.
- **Wrecks** are directional art with roles `wreck` and a size class, reached through `vehicle:_wreck_<class>` (spec ids cannot start with `_`, so the key cannot collide). `WRECK_CLASS_OF` maps vehicle kinds to classes; mounts have none.
- **Street textures.** `road`, `sidewalk` and `roof` are seamless top-view textures. `marking` is a thin strip of lane dashes to tile along a road's centre line. `facade` is a seamless front elevation one storey tall per tile, repeated along the wall and once per floor; facades with the role `storey` are preferred.
- **Blocks.** Rock, ore, soil, built and seal blocks are top-view textures drawn on cubes in 3D and as tiles in 2D. Plants, stations and placeables are upright props; a station may have `off` and `on`. Trees use each biome's tall tree props.
- **Animals** are asset kind `creature`: one side view facing right, pivot at the feet. An animated one (role `animated`) is a strip of `idle` and `walk` frames.
- **Effect flipbooks** (`flipbook` job type): the sheet is cut by its grid into equal cells listed in `frames.idle`.

## Slots

Resolved in `packages/pipeline/src/assets/open.ts` and `states.ts`:

| Slot key | Resolves to |
|---|---|
| `vehicle:<id>` | Vehicle art by the vehicle's kind, never a wreck, with a hue from the look |
| `ped:<id>` | Characters with role `npc`; the setting's townsfolk first |
| `creature:<id>` | Animals by name and look tags, the creature's kind first, its biome as a bonus |
| `block:<id>` | By block kind: a texture, a prop or the biome's trees |
| `poi:<kind>:<biome>` | Set pieces with roles `poi` and the kind: the setting's piece in the biome first |
| `terrain:<biome>:road`, `marking`, `sidewalk`, `facade`, `roof` | The biome's own, else a fallback set |
| `item:<id>` | Icons with the item kind's role (food, seed, armour, note, collectible, tool, ammo) |
| `vehicle:_wreck_<class>` | The wreck of a size class |
| `fx:<name>` | A game-wide effect: `explosion`, `fire`, `smoke`, debris, `scorch`, `water_blast` |
| `<base>#<state>` | A state of something another slot draws; counted by the visual plan, not resolved from the library |

State slots are added only for effects and classes the game's mechanics reach (`reachableStates`). All of them are optional: a bundle without them draws the runtime's stand-in.

**Settings.** Biome ids are shared between settings (a desert is a frontier town and a wasteland), so themed pieces carry their setting as a role and the resolver reads the game's setting (`packages/pipeline/src/assets/setting.ts`).

## Review rules

Beyond the automatic checks: every directional sheet shows the same vehicle in all six cells, facing as listed; no readable text, logos or brand shapes; modern characters read as adults; nothing gory.
