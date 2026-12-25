# @gen/design

Curated creative data that shapes every game. Used by the pipeline (prompts, defaults, protected-name renaming) and the runtime (palettes).

| File in `src/` | Holds |
|---|---|
| `palettes.ts` | `PALETTES`, `paletteById` |
| `genres.ts` | Genre recipes: `GENRE_RECIPES`, `recipeFor`, `recipeForPrompt`. A model is shown ingredients, never a region plan or a boss phase it could copy |
| `powers.ts` | What each signature power is called and says when no model wrote it (`powerWords`), the use that fits it (`fittingUse`), and the powers a game could have instead (`otherPowers`) |
| `fingerprint.ts` | `fingerprint`: how a game is built, without its names; `sameness` and `samenessOf`: how alike two games or a set are, 0 to 1 |
| `look.ts` | `LOOK_SHEET`: the sheet's question on how the game is drawn |
| `onboarding.ts` | The design axes and what each answer implies, the design sheet (`designSheet`), the difficulty question (`DIFFICULTY_SHEET`) |
| `voices.ts` | The voices a game's text can be written in (`VOICE_CARDS`), `pickTextStyle` (voice and density from genre, tone and amount of story), the sheet's two questions on words, `voiceBlock` for prompts |
| `variety.ts` | The names and habits dealt to each job (`dealVariety`, `varietyBlock`), so that games do not share a cast |
| `feel.ts`, `feel2d.ts` | `chooseFeel`: a game's handling model from its words, weapons and systems, the same for the same game; `feel2d.ts` holds the part for side view and top view ([docs/FEEL.md](../../docs/FEEL.md)) |
| `hud.ts` | `chooseHud`: one of the six automatic HUD kits from genre, look, tone, camera and the mature flag, the same for the same game; `hudOf` is what a stored game shows; `HUD_SHEET` was the sheet's question; its answers are still read ([docs/HUD.md](../../docs/HUD.md)) |
| `patterns.ts`, `cards/` | Pattern cards and their selection: `selectPatternCards`, `cardsForPrompt` |
| `names.ts` | Protected names of existing games, characters and franchises: `findProtectedNames`, `isNameClean` |
| `sandbox_refs.ts` | `namedSandbox`: maps a request that names a sandbox game to an open-world family |
| `open.ts` | The vocabulary, recipes and cards an open world may use |
| `drawing/` | The looks drawn by code, without a DOM: `drawFallback` draws any slot of a game from its words, `drawingIssues` checks a drawing a model wrote, `DRAWING_GUIDE` and `DRAWING_EXAMPLE` teach a model the format, `inkDrawing` poses and colours a drawing in a family, `makeScene` draws a place, and `coverSvg`, `portraitSvg` and `iconSvg` return SVG for a cover, a face or an icon |
| `elements/` | Gameplay elements ([docs/ELEMENTS.md](../../docs/ELEMENTS.md)) |
| `reference.ts` | The reference games behind the cards, for the notes in `docs/design/reference-games.md` |

## Rules

- **Card text a model sees never names a reference game.** Only the internal `learnedFrom` field does, and `cardsForPrompt` leaves it out. Tests enforce it.
- **Every vocabulary id a card or an axis mentions is checked** against `@gen/spec`, including whether it is enabled. Disabling a vocabulary id needs a matching change here.
- **Every answer on the sheet changes the game deterministically.** Answers become axes; the pipeline reads axes, not prose.
- **The difficulty question is always asked**, for every game.
- **Open-world cards and recipes stay with open worlds**: `selectPatternCards` never returns an open-world card for another genre.
- The notes in `docs/design/reference-games.md` and the cards must agree; the tests fail when they do not.

## Commands

```bash
pnpm --filter @gen/design typecheck
pnpm vitest run packages/design
pnpm tsx packages/design/scripts/sync-reference-doc.ts   # refresh the card lists in docs/design/reference-games.md
```
