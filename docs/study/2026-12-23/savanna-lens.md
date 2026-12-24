# Golden Hour Safari (`savanna-lens`, round F): a wildlife photography game without wildlife

| | |
|---|---|
| Play page | none (built by the pipeline in a workflow, played on a local copy) |
| Bundle | `bundles/savanna-lens.json` |
| Seed / versions | 9153 / no generator field, simulation 4 |
| Kind | open world, city family, size M, five districts, seen from above |
| Made | 226 s, $1.29 (672,888 tokens in, 60,753 out, no pictures drawn) |
| Models | default |

## The request

**Prompt.** A peaceful open world on an African savanna with no weapons. I am a wildlife photographer with an old jeep. Drive between the waterhole, the acacia forest and the red cliffs, find and photograph lions, elephants, giraffes and rare birds, help the rangers, camp at night, and win the magazine cover with a picture of the white rhino.

**Sheet.** Open world, camera from behind, size M, relaxed, no combat, cosy; animals, bystanders, secrets. The kind of game was not sent, so the preselected one stood: "City of crime" (02).

**Plan.** "Cars and bikes to steal and drive", "Police and a wanted level", "Gangs that hold their own turf", "Guns, ammo and money to spend". None of it is in the game.

## How generation went

Five full runs of the check, 99 s. The repair went seed, simplify three times, then cut a side job. What was lost:

| Creator reads | True? |
|---|---|
| No mission asks you to tail the White Rhino unseen | yes, and it was the finale |
| "Ranger Supply Run" was cut | yes |
| Removed: find 2 new places; drive the Old Jeep to the Red Cliffs | yes |
| Removed: photograph the Crowned Eagle at Eagle Ledge | **no**, the step is still there under other words (07) |
| 2 photos, not 6, for the album | yes, but the texts still say 8 and 6 (07) |
| The gates to Riverbend Marsh and the Red Cliffs open earlier | yes |

The ladder is not what emptied the game. The animals were never in it, and that is not in the list (01).

## What was asked against what was made

| Asked | In the game |
|---|---|
| African savanna | by name only; it is drawn as an English garden (06) |
| Peaceful, no weapons | no weapons; a beetle, baboons, hornets and leopards attack all the same |
| Wildlife photographer with an old jeep | the jeep yes; there is no camera |
| Waterhole, acacia forest, red cliffs | yes, plus a marsh and a hidden valley |
| Find and photograph lions, elephants, giraffes, rare birds | **no**: none exists (01), and the blinds take photos (04) |
| Help the rangers | yes, Amara, Tomas and Zuri give the work |
| Camp at night | weaker: a Night Camp to visit, a safehouse; nights fall |
| Win the cover with the white rhino | **no**: you win on arrival, no rhino is there (05) |
| 30 minutes | 9 minutes for the bot (#94) |

It is not the game asked for. It is a delivery game with a safari's names.

## Playthrough

### In Node with the bots

All ten story missions passed in one chain, no deaths, 9 minutes; both activities passed. Three photo steps pass the moment they begin, the last one of the finale among them. The static check ends with one error (`checklist.fail`, the missing tail) and the game was kept with a change line.

### In the real player

- **From the title** (335 simulated seconds): talked to Amara, drove to Lion Rock, was sent to the Tall Grove for the lions' photo, drove there, and stayed stuck beside the blind: the "buffalo" kept hitting and the script kept dodging. A person would run in and press E. **No mission was finished from the title.**
- **From saved states of the bot's run** (17 starts, about 540 simulated seconds): Lions at Lion Rock, Eight for the Album, Photograph the Crowned Eagle and The Cover Shot were finished from inside. **The ending was reached, but only from a state that begins the finale**: a walk of 8 seconds. Savanna Sprint ran out of time on the last of five checkpoints, at 6 frames a second.
- No errors on the page. The "Act 1 of 3" chip is drawn over the open pause and help screens.

**First frame: can I see who I am, who to talk to, and where the goal text is?** Yes. Nia stands in a ring, Amara has her name and a marker, though a chest and the jeep's glow half cover her, and the goal is top right. The goal on the title card before it is wrong: it sends the player to Lion Rock for the rhino.

![title](img/savanna-lens-01-title-goal.webp)
![first frame](img/savanna-lens-02-first-frame.webp)
![Lion Rock](img/savanna-lens-03-lions-at-lion-rock.webp)
![the buffalo](img/savanna-lens-04-buffalo-is-a-beetle.webp)
![Rhino Wallow](img/savanna-lens-05-rhino-wallow.webp)
![victory](img/savanna-lens-06-victory.webp)

## Issues

Full text with evidence and steps: `issues/savanna-lens.json`.

| Id | Severity | Area | What | Known as |
|---|---|---|---|---|
| savanna-lens-01 | blocker | pipeline | No lion, giraffe, elephant, bird or rhino exists; the creator reads one line about the ending | new |
| savanna-lens-02 | major | pipeline | The sheet preselects "City of crime"; the chosen camera and the animals are dropped with it | new |
| savanna-lens-03 | major | pipeline | Four of six photo steps send the player to the wrong place, and right words were rewritten to match | new |
| savanna-lens-04 | major | pipeline | A Photo Blind takes a photo instead of giving one | new, next to #169 |
| savanna-lens-05 | major | pipeline | The cover photo step passes the moment it begins; the game is won by arriving | #39 |
| savanna-lens-06 | major | assets | The savanna is cherry blossom, roses and a turf cottage; the buffalo is a beetle | new |
| savanna-lens-07 | minor | pipeline | The texts still say 8 photos; a step reported as removed is there | #48 |

**Earlier fixes.** Every changed gate and count is told to the creator, as it should be. The culture rule for pictures (#298, #317) does not know Africa. #39 is back in another form.

## What worked well

- The route line, the marker and the NEXT card always agree, and say how.
- The jeep stands beside the first giver, and driving works.
- The night is dark and the camps glow; Night Camp looks like one.
- Baraka, Amara and Vance want different things, and Vance's question has two real answers.

## Numbers

1 blocker, 5 major, 1 minor. About 33 browser minutes.

## Not checked

- The other two cameras, sound, touch, saving.
- The other choice (leaving Vance behind) and its ending.
- Whether the missions' writer or the compiler chose the wrong blinds (03).
- Drawn pictures: this build could not make new ones, which is not counted against it.
