# @gen/design

Curated creative data that shapes every game: 30 palettes, 17 genre recipes (three of them open worlds: `city_sandbox`, `survival_sandbox`, `open_adventure`), the 9 onboarding axes and what each answer implies (treatment, UI theme, music, palettes, pattern tags), 102 pattern cards distilled from reference games (12 for open worlds), and about 440 protected names of existing games, characters and franchises.

## Entry point

`@gen/design` (`src/index.ts`). Main exports:

- `PALETTES`, `PALETTE_IDS`, `paletteById`.
- `GENRES`, `GENRE_RECIPES`, `recipeFor`, `recipeForPrompt`, `recipesForView`.
- `ONBOARDING_AXES`, `axisById`, `pickOnboardingQuestions`, `QUESTION_GUIDANCE`.
- `designSheet(input)`: the design sheet. It returns grouped questions of kind one, many or text, with help, the `advanced` flag and defaults. The open-world-only questions are camera (from `available(CAMERA_MODES)`), size and features (from `available(OPEN_FEATURES)` filtered by family). `defaultCamera`, `defaultFeatures` and `sheetFamily` give the defaults. The difficulty question is always on the sheet, up front in Play, for every game (a guidance rule's `skip` never removes it); its options and help are `DIFFICULTY_SHEET` (Relaxed, Balanced, Tough, each saying who it is for) and its default is `sheetDifficulty(choice.difficulty)`. The axis's own wording in `ONBOARDING_AXES` stays what the intake model and the prompts read.
- HUD kits (`src/hud.ts`, [docs/HUD.md](../../docs/HUD.md)): `chooseHud(spec, hint?)` picks one of the six automatic kits from genre, UI theme, treatment, tone, camera and the mature flag, the same way every time; `hudOf(spec)` is what a stored game shows; `hudCandidates`, `hudScores`, `hudNav`, `hudAccent`, the genre weights `GENRE_HUD`, and `HUD_SHEET`, the options of the sheet's "How should the screen look?" question (under More options, default "Pick for me").
- `PATTERN_CARDS`, `PATTERN_TAGS`, `selectPatternCards`, `cardsForPrompt` (prompt text without the internal `learnedFrom` attribution).
- `PROTECTED_NAMES`, `findProtectedNames`, `isNameClean`.
- Gameplay elements (`src/elements/`, [docs/ELEMENTS.md](../../docs/ELEMENTS.md)): `BehaviorElement`, the generated library `BEHAVIOR_ELEMENTS` (`behaviors.gen.ts`, data only, with its ledger `behaviors.ledger.json`), `validateBehaviorElement` and `validateLibrary` (structure, limits, plain text), `selectBehaviorElements` (deterministic shortlist by view, archetypes, genres and tags), `elementForPrompt`, `behaviorElementById`, `MINION_REF`. The sim proof lives in `@gen/verify` (`elements/prove.ts`); the generator is `packages/pipeline/scripts/elements.ts`.
- `isVocabId`, `idsIn`: vocabulary checks used by the tests.
- Open worlds (`src/open.ts`, docs/OPENWORLD.md): `openAvailable`, `vocabFor`, `describeOpen` (the vocabulary an open world may use: enabled ids plus the open-world ids the sim has not enabled yet), `isOpenVocab`, `OPEN_GENRES`, `isOpenGenre`, `openFamilyFor`; `isOpenWorldCard`. Open-world recipes carry an `open` part (districts, points of interest, vehicles, factions, the survival ladder, the mission order).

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
- Open-world vocabulary starts `enabled: false` in `@gen/spec`. `open.ts` lists it explicitly, and `open.test.ts` fails when a disabled id is neither listed there nor in `DISABLED_ELSEWHERE`, so a new disabled id needs a decision. Open-world recipes and cards are validated with that vocabulary; `selectPatternCards` never returns an open-world card for another genre.
- The structure answer `open_world` ("A big open world") implies the three open genres; question guidance reads the family from the prompt and, when it is unclear, asks "What fills the world?".
