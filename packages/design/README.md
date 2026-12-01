# @gen/design

Curated creative data that shapes every game: 30 palettes, 14 genre recipes, the 9 onboarding axes and what each answer implies (treatment, UI theme, music, palettes, pattern tags), 90 pattern cards distilled from reference games, and about 425 protected names of existing games, characters and franchises.

## Entry point

`@gen/design` (`src/index.ts`). Main exports:

- `PALETTES`, `PALETTE_IDS`, `paletteById`.
- `GENRES`, `GENRE_RECIPES`, `recipeFor`, `recipeForPrompt`, `recipesForView`.
- `ONBOARDING_AXES`, `axisById`, `pickOnboardingQuestions`, `QUESTION_GUIDANCE`.
- `PATTERN_CARDS`, `PATTERN_TAGS`, `selectPatternCards`, `cardsForPrompt` (prompt text without the internal `learnedFrom` attribution).
- `PROTECTED_NAMES`, `findProtectedNames`, `isNameClean`.
- `isVocabId`, `idsIn`: vocabulary checks used by the tests.

Used by `@gen/pipeline` (prompts, defaults, protected-name renaming) and `@gen/runtime` (palettes).

## Commands

```bash
pnpm --filter @gen/design typecheck
pnpm vitest run packages/design
pnpm tsx packages/design/scripts/sync-reference-doc.ts   # refresh card lists in docs/design/reference-games.md
```

## Gotchas

- Tests validate every vocabulary id that cards and axis implications mention against `@gen/spec`, including whether it is enabled. Disabling a vocabulary id therefore needs a matching change here (at the time of writing, the `retro_scifi` tone still implies the disabled `neon` treatment and its test fails).
- Card text a model sees never names a reference game; only `learnedFrom` does. `pnpm test` fails if `docs/design/reference-games.md` and the cards disagree.
- How to add or change a card: [docs/design/reference-games.md](../../docs/design/reference-games.md).
