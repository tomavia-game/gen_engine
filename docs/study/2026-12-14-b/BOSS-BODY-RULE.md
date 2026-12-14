# The boss body rule in the real player (2026-12-14, 21:45 to 22:20 UTC)

Independent check for the lead's gate on stream C's body rule (FEEL.bossBodyInAttackOnly): the study's live script (scripts/study/play-live.mjs with --fight-log) on the runtime's dev player built locally. Rule off: the integration branch at 8d41de49. Rule on: claude/dazzling-turing-xmvez6-mechanics at e0b0bbbe (8d41de49 plus stream C's switch, ?bodyRule=attack on the dev page only). Bundles at their published numbers: Bit Bounce v2 (z3kzksdssb3vbgi4, fetched, not stored here), Tick Tock Climb v3 (data/clockwork-mouse/bundle-v3.json). Each attempt is one load of a boss state saved by the bots on the same tree, 150 game seconds with lives, 640x360. Tables by scripts/study/live/bosstable.mjs. The gate: at least two wins of three on Bit Bounce with the rule on.

## Bit Bounce v2, the Metastable, rule off

| Run | Attempt | Won | Time to win (s) | Deaths | Lowest boss health | Hits | Boss body | Boss attacks | Minions | Shots and zones | Other |
|---|---|---|---|---|---|---|---|---|---|---|---|
| off | 1 | no | - | 8 | 304/512 | 60 | 55 | 4 | 0 | 1 | 0 |
| off | 2 | no | - | 8 | 304/512 | 57 | 51 | 4 | 0 | 2 | 0 |
| off | 3 | no | - | 8 | 320/512 | 56 | 55 | 1 | 0 | 0 | 0 |

| Run | Wins | Deaths | Hits | Share of hits from the boss's body |
|---|---|---|---|---|
| off | 0 of 3 | 24 | 173 | 93% |

## Bit Bounce v2, rule on

| Run | Attempt | Won | Time to win (s) | Deaths | Lowest boss health | Hits | Boss body | Boss attacks | Minions | Shots and zones | Other |
|---|---|---|---|---|---|---|---|---|---|---|---|
| on-1 | 1 | yes | 42.0 | 0 | 0 (won) | 9 | 2 | 6 | 0 | 1 | 0 |
| on-2 | 1 | yes | 32.3 | 0 | 0 (won) | 5 | 0 | 4 | 0 | 1 | 0 |
| on-3 | 1 | yes | 38.8 | 0 | 0 (won) | 6 | 1 | 3 | 1 | 1 | 0 |

| Run | Wins | Deaths | Hits | Share of hits from the boss's body |
|---|---|---|---|---|
| on-1 | 1 of 1 | 0 | 9 | 22% |
| on-2 | 1 of 1 | 0 | 5 | 0% |
| on-3 | 1 of 1 | 0 | 6 | 17% |

The three hits labelled 'boss body' with the rule on are 8 and 11 damage (the boss's attacks); the anim had returned to idle on the tick the hit was read. No hit of the contact size (16) occurred.

## Tick Tock Climb v3, the Brass Owl, rule off

| Run | Attempt | Won | Time to win (s) | Deaths | Lowest boss health | Hits | Boss body | Boss attacks | Minions | Shots and zones | Other |
|---|---|---|---|---|---|---|---|---|---|---|---|
| off | 1 | no | - | 3 | 278/630 | 44 | 31 | 7 | 1 | 5 | 0 |
| off | 2 | no | - | 4 | 278/630 | 58 | 46 | 7 | 0 | 5 | 0 |
| off | 3 | no | - | 3 | 310/630 | 42 | 37 | 3 | 0 | 2 | 0 |

| Run | Wins | Deaths | Hits | Share of hits from the boss's body |
|---|---|---|---|---|
| off | 0 of 3 | 10 | 144 | 79% |

## Tick Tock Climb v3, rule on

| Run | Attempt | Won | Time to win (s) | Deaths | Lowest boss health | Hits | Boss body | Boss attacks | Minions | Shots and zones | Other |
|---|---|---|---|---|---|---|---|---|---|---|---|
| on | 1 | no | - | 2 | 166/630 | 27 | 7 | 8 | 4 | 8 | 0 |
| on | 2 | no | - | 3 | 102/630 | 31 | 2 | 10 | 8 | 11 | 0 |
| on | 3 | no | - | 3 | 198/630 | 26 | 6 | 3 | 7 | 10 | 0 |

| Run | Wins | Deaths | Hits | Share of hits from the boss's body |
|---|---|---|---|---|
| on | 0 of 3 | 8 | 84 | 18% |

What hits the player with the rule on (owl):

| Cause | Hits |
|---|---|
| body contact with brass_moth (enemy) | 16 |
| shot from shockwave | 15 |
| body contact with brass_owl (boss) | 15 |
| brass_owl attack, anim dash (after a charge tell) | 10 |
| zone from spikes | 8 |
| shot from brass_owl | 3 |
| brass_owl attack, anim attack (after a swoop tell) | 3 |
| shot from beam | 3 |
| brass_owl attack, anim attack (after a aimed_burst tell) | 2 |
| brass_owl attack, anim dash (after a swoop tell) | 2 |
| brass_moth attack, anim dash (after a swoop tell) | 2 |
| brass_owl attack, anim cast (after a wall tell) | 1 |
| brass_owl attack, anim dash (after a dash_combo tell) | 1 |
| brass_moth attack, anim dash (after a slam tell) | 1 |
| brass_owl attack, anim attack (after a slam tell) | 1 |
| brass_owl attack, anim attack (after a spikes tell) | 1 |

## Verdict

Bit Bounce: 0 of 3 (24 deaths, 93% of hits from the body) becomes 3 of 3 (0 deaths, wins in 32 to 42 s): the gate is met. The owl: 0 of 3 either way; with the rule on the owl is taken lower (102 to 198 of 630, against 278 to 310), and what kills is the Brass Moths' bodies, the shockwave shots, the owl's charge-dash and the floor spikes: the balancer's work.
