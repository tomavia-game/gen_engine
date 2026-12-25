---
name: product-prose
description: Use when writing anything about this product that is not inside a game - site copy, buttons and empty states, sheet questions, variant labels and notes, docs pages, README files, commit messages, pull requests, issue text and reports to the owner. For a coding agent or a person working in this repository; no pipeline stage loads it.
---

# Writing about the product

Game text has its own skills (`plain-game-language`, `signs-of-ai-writing`). This one is for everything else we write. The signs come from [Wikipedia, Signs of AI writing](https://en.wikipedia.org/wiki/Signs_of_AI_writing).

## Rules

1. **Say what it does, to the person reading, in one ordinary sentence.** "Paste a link and we make a game from it." If the sentence would fit another product, it says nothing about this one.
2. **Use is and has.** Not serves as, features, boasts, offers a range of, provides an experience.
3. **Give the number, the name or the command** where you have one. "Takes about nine minutes" beats "fast". "`pnpm test` passes" beats "thoroughly tested". Never give a number you did not measure.
4. **State the limits next to the claim.** What it does not do, what was not checked, what still fails. Leave out praise of your own work: robust, seamless, comprehensive, powerful, elegant.
5. **Do not explain the importance.** No "this ensures", "highlighting", "a key step towards", "which is crucial for". If the reason matters, give it as a sentence with "because".
6. **No not-this-but-that.** Say the thing that is true. This includes "not just", "no X, no Y, just Z", and the pair of short sentences where the second one overturns the first.
7. **Write prose where prose will do.** Use a list for things that are a list. Do not start every bullet with a bold label and a colon, do not use three bullets because three looks complete, and do not add a heading to one paragraph.
8. **Headings and buttons in sentence case.** A button says what happens: "Make the game". No emoji, no arrows as decoration, no exclamation marks.
9. **Straight punctuation.** Commas, full stops, colons and brackets do nearly everything. A dash is rarely needed.
10. **Whole sentences.** Clipped copy ("Prompt in. Game out.") is the same machine voice in a shorter coat.
11. **No closing summary**, no "in short", no offer of further help, no question the reader did not ask.

## Particular places

- **Site copy.** A first-time visitor should know after one line what they can do here and what it costs them in time. Error messages say what went wrong and what to do now, without apology theatre.
- **Variant labels and notes.** Say what is different in this version, in words the owner can check by looking. "Longer sentences, and shopkeepers no longer list goods" and not "A richer, warmer voice".
- **Docs.** How it works now, in the present tense, with paths and names that exist. No history, no diary. `node scripts/docs-check.mjs` checks the links.
- **Commit messages.** What changed and why, for someone reading in a year. No adjectives about the change.
- **Reports.** Results first, including the bad ones. Say what you ran and what it printed. Say what you did not do.

## Before and after

- Before: "Unleash your creativity. Turn ideas into playable worlds in minutes."
  After: "Describe a game and play it in your browser about ten minutes later."
- Before: "Our robust pipeline ensures every game is fair, fun and fully tested."
  After: "Bots play each game from start to finish before it is published. If they can't finish it, it isn't."
- Before: "No games yet. Your adventure starts here!"
  After: "You haven't made a game yet."
- Before: "Variant C - Punchy: tight, confident copy that respects the player's time."
  After: "Version C. Every spoken line is under ten words, and signs are gone."
- Before: "This change significantly enhances the text system, laying the groundwork for future improvements."
  After: "Item descriptions are now empty unless they add something. In the four test games that removed 61 of 88."

## Before you send it

Read it once as somebody who is busy and slightly annoyed. Cut each sentence they would skip. Then check that what you have left did not turn into a string of short punchy lines.
