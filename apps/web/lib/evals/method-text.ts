/**
 * The fixed wording of the method page: how judged scores are produced, how prices are obtained
 * and what "est." means. Everything else on that page is generated from the results. Edit here.
 */

export const METHOD_INTRO = [
  "Each suite is a fixed set of inputs (briefs, games, prompts) that the engine really hands to a model. A run gives every input to one model, or one line-up of models, through the same code the product uses, and records what came back.",
  "Almost every column is measured in code from the output: whether it parses, passes the library's checks or the game verifier, how many elements or colours it has, how long it took and what it cost. Two runs on the same inputs differ only where the model itself varies.",
  "Each number on the site is the mean per item over every repetition of the newest complete run, and n says how many values stand behind it. With n under about 20, differences of a few points are within noise.",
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
