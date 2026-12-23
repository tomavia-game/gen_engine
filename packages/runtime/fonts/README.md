# Fonts of the HUD kits

Each folder holds the Latin subset of one typeface as distributed by Fontsource, with its licence. All are under the SIL Open Font License 1.1.

| Folder | Typeface | Kit |
|---|---|---|
| `jost` | Jost | ghost |
| `barlow` | Barlow Condensed | tactical |
| `jetbrains` | JetBrains Mono | tactical |
| `kanit` | Kanit | arcade |
| `oxanium` | Oxanium | diegetic |
| `patrick` | Patrick Hand | storybook |
| `gochi` | Gochi Hand | storybook |
| `pixelify` | Pixelify Sans | pixel |
| `pressstart` | Press Start 2P | pixel |

`node packages/runtime/scripts/build-fonts.mjs` writes one module per folder into `src/ui/kits/fonts/`. The player loads only the modules of the kit a game uses (`src/ui/kits/fonts/load.ts`).
