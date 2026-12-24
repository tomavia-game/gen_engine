# Parity tests

One file per mechanic family. Each test drives the real simulation with scripted input, measures one behaviour and holds it to a range. They run with `pnpm vitest run packages/sim`.

| File | Family | Research section |
|---|---|---|
| `driving.test.ts` | driving, traffic and collisions | 1 |
| `destruction.test.ts` | vehicle damage, fire, blast, wreck | 2 |
| `combat.test.ts` | shooting and melee on foot | 3 |
| `wanted.test.ts` | the wanted level and pursuit | 4 |
| `side.test.ts` | side-view movement | 5 |
| `top.test.ts` | top-view movement and dodging | 6 |
| `boss.test.ts` | boss fights and telegraphs | 7 |
| `survival.test.ts` | the survival loop | 8 |

## Where the numbers come from

Each range's threshold is in an exported table at the top of its file, with the numbered behaviour it comes from in the archived research note `docs/feedback/research/mechanics-reference.md` and that behaviour's tag:

- **[M] measured**: a source measured it (source code, frame data, timed tests). These are reference values. Almost all of them are in side-view movement (one platformer's published player code) and reaction-time floors for telegraphs.
- **[D] a developer said it**: a talk, a post or shipped configuration states it. Reference values, less exact.
- **[C] convention**, and every range with no tag: **chosen here**. No published measurement was found (several pages could not be read; the note lists them). These are this engine's design targets, sized to its tiles, small maps and fairness floors, guided by what players commonly report. Treat them as ours to tune, not as facts about other games. All of the driving and destruction ranges except the damage-stage thresholds are of this kind.

Where the engine is deliberately kinder than a reference (a quicker escape from the law, a longer hit window), the test asserts "never harsher" and says so. Behaviours that would make a game harder, or change what generated levels may assume the player can reach, are kept as `it.todo` or a skipped test with the measured value and the reason.
