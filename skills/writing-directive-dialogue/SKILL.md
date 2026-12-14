---
name: writing-directive-dialogue
description: Use when writing what characters say in a game, including quest-givers, shopkeepers, bystanders, repeat visits, dialogue choices, boss lines, and in open worlds the barks named characters call out and the small talk of passers-by. Every conversation must tell the player something they can act on.
---

# Writing directive dialogue

## Principle

A conversation exists to tell the player something they can act on: what to do, where it is, what it needs, and what they get. Order every conversation as: **the ask, the place, the reward or reason**, then at most one short line of character. If the player closes the conversation after the first line, they should already know where to go.

## Hard rules for every speaker

1. **The first line carries the information.** Greetings, sighs and catchphrases go after it or not at all.
2. **Use exact names.** Say "Find my Brass Key in the Old Well", not "find what I lost down there".
3. **Every line is a full sentence that says something.** No line is only "Oh!", "Hm...", "Bargain, bargain!" or a name. No ellipses, no stammering, no "where was I?".
4. **Short.** One or two sentences per line, under about 140 characters. Three to six lines per conversation.
5. **Character comes last.** One short clause or line of personality after the information: "I'd go myself, but my back says no."
6. **Address the player by name or as "you".** Never by a bare noun like "Girl" or "Kid".

## Quest-givers

- Say the ask with the target and the place: "Bring the Ember to the Beacon at the top of Frost Peak."
- Say what is in the way and how to pass it, when there is something: "The Ice Gate is locked. The Frost Key is in the Cold Caves."
- Say the reason or the reward: "When the Beacon burns, the town is safe." / "I'll give you my Grapple Hook."
- When their conversation completes a stage, they say the **next** step, with its target and place.

## Shopkeepers

- Say what is sold, by name, and what each thing does in play: "I sell Health Potions and the Iron Boots. Potions heal you. The Boots let you walk on spikes."
- Mention the currency by name if there is one: "Pay in Sea Glass."

## Bystanders

Give each one useful fact, at least one of:
- A direction: "The Mill is east of the bridge."
- A warning about a specific enemy or boss attack and how to beat it: "Bone Hounds charge in straight lines. Step aside, then hit them from behind."
- Where a key, item or ability is: "The Dash Boots are in the chest above the waterfall."

## Repeat visits

When the player talks to someone again, restate the current step in one line: "The Brass Key is still in the Old Well, east of town." Use entry points conditioned on quest state so the line matches progress. After the quest is done, say what comes next or point to the next place.

## Choices

Each choice text names the action plainly, with its object, so the label alone tells the options apart: "Give the ledger to Sal", "Burn the ledger", "Fight the Warden now". No brackets and no result in the label: the consequence is shown after the player chooses, in the next line or the engine's toast ("Sal opens the gate."). Never two choices that read the same.

## Bosses

A boss's intro, phase barks and defeat line may be flavour, but at least one line per fight hints the pattern: what the attack looks like and how to avoid it. "My hammer shakes the ground. Jump when I raise it!" A defeat line says what changed: "The Ice Gate opens. The Beacon is yours."

## Barks and passers-by (open worlds)

Barks are what a named character calls out as the player walks past; bystander lines are what a passer-by says when spoken to. Both are small talk. The player often misses them, so they are never where a step is told: the engine's tracker and the giver's conversation do that.

- **Never an instruction.** No "go to", "bring", "you need to" with a place or person. Not "Head to Pier Nine", but "Pier Nine stinks of fish again."
- **Short:** one sentence, under about 90 characters, in the speaker's voice.
- **Barks react to the story:** two to four per named character. One everyday greeting (always), the others after a mission is done or a choice was made ("You gave the gulls the ledger. Bold."). They agree with what the player did.
- **Bystander lines are about the place:** the weather, the district, the gang on the corner, what happened last night. Three to six per kind of passer-by, each different. A fact is fine ("The Mill is east of the bridge"); an order is not.
- **Companions:** a character who can come along says so in their conversation, plainly, with what they do: "I'll come with you. I patch you up when the shooting stops." Their barks while following are short reactions, never orders.

## Checklist

- [ ] Does the first line say what to do or what is useful?
- [ ] Are the target and the place named with the game's names?
- [ ] Does a shopkeeper name at least one item and what it does?
- [ ] Does a repeat visit restate the current step?
- [ ] Does each choice name its action plainly (the action and its object, no two alike), with its consequence shown after it is chosen?
- [ ] Does the boss say one thing about how to beat its attacks?
- [ ] No line that is only an interjection, a tic, an ellipsis or a riddle?
- [ ] Barks and bystander lines are small talk, never an instruction?
- [ ] Is the player addressed by name or as "you", never by a bare noun like "Girl" or "Kid"?

## Before and after

- Before (quest-giver): "Oh, little spark, you came! The beacon went dark and the tall knights all said... ah, where was I? Will you carry the ember up?"
  After: "Little spark, carry the Ember up Frost Peak and light the Beacon at the top. The Ice Gate on the way needs the Frost Key from the Cold Caves. Hurry, the town is freezing!"
- Before (shopkeeper, five lines): "Bargain, bargain!" (repeated five times)
  After: "Bargain! I sell Health Potions and the Dash Boots. A potion heals you. The Boots let you dash through Thorn Walls. Pay in Acorns."
- Before (bystander): "Strange days. Strange nights."
  After: "The Bog Lurkers hide under the water and bite when you stand still. Keep moving across Reed Hollow."
- Before (repeat visit): "You again? The wind remembers you."
  After: "The Frost Key is still in the Cold Caves, past the frozen river."
- Before (choice): "Maybe." / "Perhaps not."
  After: "Free the Owl (it guides you to the Grove)" / "Leave the Owl (keep the Cage Key)"
- Before (boss bark): "The dark drinks the light!"
  After: "My shadows crawl along the floor. Jump over them, if you can!"
- Before (a giver's bark): "Bring me the ledger from Mirror Plaza!"
  After: "Still breathing? Good. Tilly hates paperwork for the dead."
- Before (bystander line): "Hey... hey..."
  After: "The gulls own the docks after dark. I take the long way home."
