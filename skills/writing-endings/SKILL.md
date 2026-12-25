---
name: writing-endings
description: Use when writing win text, lose text and other closing lines (a boss's defeat line, an ending set by a choice). Say what happened and what to do next.
---

# Writing endings

## Principle

The end screen answers "what did I just do?" and, on a loss, "what do I do differently?". Win text names what the player achieved with the game's names and pays off the goal. Lose text says what went wrong in plain words and gives one useful tip or the next step.

## Hard rules

1. **Win text says what happened:** the goal achieved, named. "You defeated Gorvald and relit the Great Beacon. Mill Town is warm again."
2. **It may add one line of feeling after the facts:** "Mara is already baking you a pie."
3. **Lose text says what happened and what to try next:** "The Tide Eater dragged you under. Dodge its wave slam by jumping, and try again." For a time limit: "The tide came in before you reached the Lighthouse. Go straight for the Oars next time."
4. **One useful tip at most**, about a real enemy, boss attack or route in this game.
5. **No vague mood:** never only "The dark wins.", "Not this time.", "The story ends here."
6. **Choice endings name the choice's result:** "You freed the Owl. The Grove is safe."
7. **Under about 200 characters.**

## Endings by choice (open worlds)

An open world's story may have two to four endings. The game shows the one a `set_ending` action chose, else the first whose conditions hold; its title appears as a banner and its text replaces the win text.

- **Each ending has a short title** (two to four words, a name for how it ended: "Harbour Boss", "The Quiet Road") and a text in the rules above.
- **The text says what the player's choice did,** with the names: who they sided with, what became of the rival, how the place stands now. "You handed the gulls the ledger. The docks are theirs, and Vex answers to you."
- **Endings that read a flag come first; the last ending has no condition,** so one always applies, and it still names the goal achieved.
- **Every ending is a win.** Losing is the lose text, not an ending.
- **No ending contradicts the finale:** if the finale defeats the rival, no ending has the rival ruling the city.

## Checklist

- [ ] Win text names the achievement with the game's names?
- [ ] Lose text says what happened and gives one tip or next step?
- [ ] Feeling, if any, comes after the facts?
- [ ] Each ending by choice names what the choice did; the last one has no condition?

## Before and after

- Before (win): "And the light came home."
  After: "You lit the Beacon on Frost Peak. The fog lifts and Mill Town is safe."
- Before (lose): "The dark drinks the light."
  After: "Your light went out. Stay near Torches in the Crypt, and try again."
- Before (lose): "Not this time."
  After: "The Bone Choir beat you. Break the Bells to stun it, then attack."
- Before (boss defeat line): "So... it ends."
  After: "You win, little spark. The Ice Gate is open."
- Before (ending by choice): title "Fate", text "And so the harbour slept."
  After: title "Gull Captain", text "You gave the gulls the ledger. The docks are theirs now, and they answer to you."
