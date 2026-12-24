# @gen/design

Curated creative data that shapes every game. Used by the pipeline (prompts, defaults, protected-name renaming) and the runtime (palettes).

| File in `src/` | Holds |
|---|---|
| `palettes.ts` | `PALETTES`, `paletteById` |
| `genres.ts` | Genre recipes: `GENRE_RECIPES`, `recipeFor`, `recipeForPrompt` |
| `onboarding.ts` | The design axes and what each answer implies, the design sheet (`designSheet`), the difficulty question (`DIFFICULTY_SHEET`) |
| `voices.ts` | The voices a game's text can be written in (`VOICE_CARDS`), `pickTextStyle` (voice and density from genre, tone and amount of story), the sheet's two questions on words, `voiceBlock` for prompts |
| `variety.ts` | The names and habits dealt to each job (`dealVariety`, `varietyBlock`), so that games do not share a cast |
| `feel2d.ts` | `chooseFlatFeel`: the handling model of a side-view or top-view regional game ([docs/FEEL.md](../../docs/FEEL.md)) |
| `feel.ts` | `chooseFeel`: an open world's handling model from its family, words, weapons and systems (`FEEL_PRIOR`, `FEEL_WORDS`), the same for the same game ([docs/FEEL.md](../../docs/FEEL.md)) |
| `hud.ts` | HUD kits ([docs/HUD.md](../../docs/HUD.md)): `chooseHud` picks one of the six automatic kits from genre, look, tone, camera and the mature flag, the same way every time; `hudOf` is what a stored game shows; `HUD_SHEET` is the sheet's "How should the screen look?" question |
| `patterns.ts`, `cards/` | Pattern cards and their selection: `selectPatternCards`, `cardsForPrompt` |
| `names.ts` | Protected names of existing games, characters and franchises: `findProtectedNames`, `isNameClean` |
| `sandbox_refs.ts` | `namedSandbox`: maps a request that names a sandbox game to an open-world family |
| `open.ts` | The vocabulary, recipes and cards an open world may use |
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
