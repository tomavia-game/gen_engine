# What play data says is wrong, across games

Data of 2026-12-25. Written by the telemetry export; do not edit.

## Seen in more than one game: the engine first

### `first_minute` on `start and frames`: 3 of 3 sessions in 3 games

The same kind of trouble in 3 games is more likely the engine than each game's content, whatever the single briefs say.

Games: [`r4zx9szfzm9mz7wx`](briefs/r4zx9szfzm9mz7wx.md), [`v8cxecisrn3cbln8`](briefs/v8cxecisrn3cbln8.md), [`vettamqh973zj8ll`](briefs/vettamqh973zj8ll.md)

Read:

- packages/runtime/src/player/controller.ts: loading, starting and the renderer choice
- packages/runtime/src/ui/screens: the title and intro screens
- packages/verify/src/dynamic/opening.ts: the check of a game's opening

## Games, worst first

| Game | Sessions | Serious | Findings | Worst |
|---|---|---|---|---|
| [The Scribe and the Sun](briefs/3vtkf3v6r7q2ia2n.md) `3vtkf3v6r7q2ia2n` | 2 | 0 | 3 | 2 of 2 sessions ran choppy or loaded very slowly (`performance`) |
| [The Lantern Girl](briefs/g27hhkah6dq2dmqn.md) `g27hhkah6dq2dmqn` | 1 | 0 | 5 | 1 of 1 session were knocked down 3 times or more on 'Find the Red Key Card in the Grand Galleries' (quest main_heist, stage 2) (`deaths:main_heist:2`) |
| [Red Maple Pass](briefs/p3ujdcwhd7pjtvrf.md) `p3ujdcwhd7pjtvrf` | 1 | 0 | 7 | 1 of 1 session were knocked down 3 times or more on 'Reach the Moon Courtyard in Kuroda Castle' (quest free_the_bridges, stage 3) (`deaths:free_the_bridges:3`) |
| [Last Ferry Out](briefs/r4zx9szfzm9mz7wx.md) `r4zx9szfzm9mz7wx` | 1 | 0 | 1 | 1 of 1 session ended in the first minute of play, or never began (`first_minute`) |
| [Saltmarrow After Dark](briefs/v4j0lshaccfvtpff.md) `v4j0lshaccfvtpff` | 1 | 0 | 2 | 1 of 1 session ran choppy or loaded very slowly (`performance`) |
| [Dust and Iron](briefs/v8cxecisrn3cbln8.md) `v8cxecisrn3cbln8` | 1 | 0 | 1 | 1 of 1 session ended in the first minute of play, or never began (`first_minute`) |
| [Emberwake](briefs/v9aa35oubwmvcgp3.md) `v9aa35oubwmvcgp3` | 2 | 0 | 4 | 1 of 2 sessions stalled for 90 seconds or more on 'Find a way up the Frozen Stair' (quest wake_the_flame, stage 0) (`stall:wake_the_flame:0`) |
| [Emberwake](briefs/vettamqh973zj8ll.md) `vettamqh973zj8ll` | 1 | 0 | 2 | 1 of 1 session ended without a win on 'Find a way up the Frozen Stair' (quest wake_the_flame, stage 0) (`quit:wake_the_flame:0`) |
| [Saltmarrow After Dark](briefs/vvi7mvv0svir2qhu.md) `vvi7mvv0svir2qhu` | 1 | 0 | 2 | 1 of 1 session ran choppy or loaded very slowly (`performance`) |
| [Dust and Iron](briefs/vzcnmojqp1l0knjb.md) `vzcnmojqp1l0knjb` | 1 | 0 | 2 | 1 of 1 session ran choppy or loaded very slowly (`performance`) |

How to go from this brief to a proved fix: `skills/play-data/SKILL.md`.
