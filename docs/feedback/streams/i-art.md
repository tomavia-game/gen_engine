# Stream I: art for what the library lacks

Branch `claude/dazzling-turing-xmvez6-art`. Budget share: $60. Request 4 in [../../FEEDBACK.md](../../FEEDBACK.md).

## Goal

"Generating a bunch of new visuals across lacking categories (try to expand to new areas, like open world games are still a bit weak and limited as of now)." The library is what every game is drawn from, so a gap in it is a gap in every game of that kind. You are the only writer of `library/` in this round.

## What exists today (starting points; check them)

- The library: `library/` (2,394 assets in one painted storybook family; `manifest.json`, `ledger.jsonl` with what each asset cost; folders `backdrop`, `boss`, `cap`, `character`, `creature`, `effect`, `enemy`, `item`, `projectile`, `prop`, `texture`, `vehicle`, `weapon`). How it was made and checked: `docs/ASSETS.md`, `docs/OPENWORLD-ASSETS.md`, `packages/assets` (generation, slicing, checks, manifest) and its README.
- How games ask for art: slot keys (`packages/spec/src/slots.ts`), resolution in `packages/pipeline/src/assets/resolve.ts`, `packages/pipeline/scripts/slot-coverage.ts` and `library-survey.ts`, and the stored results of real runs in `packages/pipeline/smoke-results/` (which slots matched poorly or fell back).
- What the open-world generator can place: district styles, biomes and set pieces in `packages/worldgen/src/open/` and `docs/OPENWORLD.md`. Art the generator cannot place helps nobody.
- Known weak art, from `docs/STATUS.md`: flat tower facades, piers as tall boxes, plain cubes for placed beds, no spooky forest set, animals as single pictures with no walk frames, no portraits, inconsistent boss hurt poses, a few wrong enemy facings.
- A push to `main` that touches `library/` syncs it to the CDN.

## Deliverables

1. **An audit with numbers** in this doc: per category and per kind of game, what the library has against what games ask for. Use the slot-coverage script over the fixtures and the stored smoke results, the manifest's tags, and the list of new areas below. Rank the gaps by how many games they would improve.
2. **State visuals for stream B** (it defines the slots and the art brief; expect them early): wrecked and burnt vehicles for the vehicle sets, explosion, fire and smoke sheets, debris, scorch marks, and whatever else its coverage audit names.
3. **New areas for open worlds**, as far as the generator can place them today: sets that let an open world be somewhere other than a modern city or a forest (for example a frontier town, a medieval kingdom, a wasteland, a snowbound town, a tropical archipelago, a far-future colony): ground and road textures, facades, set pieces for points of interest, people, vehicles or mounts, hostile kinds. If a new area needs a new district style or biome id in the generator, that is vocabulary: tell the lead before you count on it.
4. **The weak spots STATUS lists**, cheapest first.
5. **Quality held**: every batch goes through the package's own checks and a contact sheet; off-style, unreadable or wrong pictures are remade or dropped, not shipped. Use Fable sub-agents (`model: "fable"`) as a second pair of eyes on contact sheets, with a short written rubric (same family as the library, reads at game size, right facing and pose, clean edges). The ledger records every image made and its cost.
6. **The manifest and its tests** stay valid; new assets carry tags as careful as the old ones, because matching is done on tags.

## Interfaces

- **B (visuals)** tells you what state visuals to make; **J (study)** tells you which pictures looked wrong in play; both through the lead or directly (roster).
- **F (gallery)** records custom sprites made for single games; that is a different store from the library and not yours to manage.
- Nobody else edits `library/`. If another stream needs a manifest field, it asks you.

## Acceptance

- The audit table before and after.
- A slot-coverage run over the fixtures and stored results showing fewer poor matches and fallbacks than before.
- Contact sheets of every batch as small files next to this doc; the ledger total inside your share.
- `pnpm vitest run packages/assets` and the pipeline's asset tests pass.

## Notes and log

(The lead of this stream writes here.)
