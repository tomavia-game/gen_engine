/**
 * The fixed wording of the method page: how judged scores are produced, how prices are obtained
 * and what "est." means. Everything else on that page is generated from the results. Edit here.
 */

export const METHOD_INTRO = [
  "Each suite is a fixed set of inputs (briefs, games, prompts) that the engine really hands to a model. A run gives every input to one model, or one line-up of models, through the same code the product uses, and records what came back.",
  "Almost every column is measured in code from the output: whether it parses, passes the library's checks or the game verifier, how many elements or colours it has, how long it took and what it cost. Two runs on the same inputs differ only where the model itself varies.",
  "Each number on the site is the mean per item over every repetition of the newest complete run, and n says how many values stand behind it. How models are ranked against each other is below.",
];

/** How leaderboards rank, in the order a reader needs it. The rule itself is `rankMetric` in `@gen/evals/rank`. */
export const RANKING_TEXT = [
  "A model is ranked only on a number that stands on at least three repetitions of the suite. Models vary from one run to the next, and with one or two runs a lucky or unlucky one decides the order. That is also why a suite runs fewer inputs three times rather than many inputs once.",
  "Every number shows its spread: the mean of each repetition on its own, from the lowest to the highest. On the leaderboards it is written out and drawn as a bracket over the bar.",
  "Two models next to each other whose spreads overlap are a tie and share a rank, marked “=”. The check goes down the list one neighbour at a time, so a chain of overlapping models all share the rank at the top of the chain. The next model that does not overlap the one above it takes its own position, so the ranks read like 1, =1, 3.",
  "Only runs on the same code and the same art library are ranked against each other. The newest run of a suite, made without uncommitted changes, sets which code and library count; a run on other code or another library would measure something different. The code is the version of the engine's packages, not the commit, so a commit that only changes documents or results does not split the runs.",
  "Everything else is still shown, below the ranked rows and marked “not ranked”, with the reason: fewer than three repetitions, run on older code, run on a different art library, or run with uncommitted changes. Runs made before the code and library were recorded count as older code.",
];

export const JUDGING_TEXT = [
  "Only what code cannot measure is judged: fit with the painted storybook style of the art library, readability at the size the asset is shown in play, and faithfulness to the brief. Judged columns are marked “judged” everywhere they appear.",
  "Judges are Claude Fable sub-agents working blind. Each item is put in an anonymised packet: outputs are shuffled, model names are removed, and the output is shown at game size next to references from the library. The judge scores each criterion from 1 to 5 against a written rubric.",
  "At least two judges score every item. The site keeps every judge's score and shows the mean, the number of judges and the spread (highest minus lowest score; 0 means they agreed).",
];

export const PRICES_TEXT = [
  "Spend is metered by the pipeline's own cost meter from the tokens and images each request used, at the list prices in the pipeline's price table (packages/pipeline/src/providers/prices.ts). Nothing is read from a provider's invoice.",
  "“est.” marks dollars for a run in which at least one model has no list price in that table. Such a model is priced like the most expensive known model of its tier (small, mid or top), so its cost is not understated but may be overstated.",
];
