/**
 * The fixed wording of the method page: how judged scores are produced, how prices are obtained
 * and what "est." means. Everything else on that page is generated from the results. Edit here.
 */

export const METHOD_INTRO = [
  "Each suite is a fixed set of inputs (briefs, games, prompts) that the engine really hands to a model. A run gives every input to one model, or one line-up of models, through the same code the product uses, and records what came back.",
  "Almost every column is measured in code from the output: whether it parses, passes the library's checks or the game verifier, how many elements or colours it has, how long it took and what it cost. Two runs on the same inputs differ only where the model itself varies.",
  "Each number on the site is the mean per item over every repetition of the newest complete run, and n says how many values stand behind it. How models are ranked against each other is below.",
  "State on 14 December 2026. Ranked: runs of three repetitions made on one version of the code and the art library (3,189 assets): three image models on nine sheets, two of them also on six sprite edits; seven text models (GPT-6 Luna, GPT-6.2 Sol, GPT-6.2 Astra, Claude Haiku, Sonnet and Opus 5.5, SubQ Savant 1.4) on drawing, on picking art and on combining gameplay elements; and whole games on two prompts (a side-view and a top-view game) for the Claude and the OpenAI line-ups. Listed but not ranked: the earlier runs made while the suites were being built (one or two repetitions, older code), which include GPT-6.1 Terra, GPT-6.3 Astra, GPT Image 2, GPT Image 2.5 Sunburst and five whole games on the OpenAI line-up, among them two open worlds. Not run at all: open worlds at three repetitions, whole games written by SubQ Savant (a game takes it about twelve minutes) and any whole game with pictures generated for it. Two prompts and three repetitions are a small sample: a line-up that shipped three of six games is not shown to be worse on every kind of game.",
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
  "Only what code cannot measure is judged: fit with the painted storybook style of the art library (image models only), readability at the size the asset is shown in play, and faithfulness to the brief. Judged columns are marked “judged” everywhere they appear.",
  "Judges are Claude Fable sub-agents working blind. Each brief becomes a folder with the brief exactly as the model received it and every model's output under a letter; the letters are shuffled per brief and no model name, price or measured number is in the folder. For image models three pictures of the same kind from the art library are added as style references. The judge scores each criterion from 1 to 5 against a written rubric that says what 1, 3 and 5 mean.",
  "At least two judges score every item. Every judge's score is kept with the mean, the number of judges and the spread (highest minus lowest score; 0 means they agreed). The packets, the key that maps letters back to models and the judges' answers are stored with the results in evals/judged.",
  "The judges are models, not people, and they belong to one of the families compared in the drawing suite. In that suite they scored two OpenAI models above every Claude model, so the scores do not simply favour their own family, but a person might still judge differently. The picking suite's gold set was labelled by two models (one Claude, one OpenAI) that never saw each other's answers; they agree on 95% of slots (Cohen's kappa 0.80).",
];

/** What the ranked runs found, in plain sentences; every figure is in the suite pages. */
export const FINDINGS_TEXT = [
  "Picking art from the library: all seven text models agree with the labelled answers on about 94% of slots, against 90% for the engine's own search with no model. The models tie, so the cheapest one does this job as well as the dearest.",
  "Whole games on two prompts: the Claude line-up shipped six of six, the OpenAI line-up three of six. It shipped the top-view game every time and the side-view game never; the engine refused that game instead of shipping it cut down.",
  "Drawing small graphics as SVG: every model but one returned valid drawings every time. Blind judges put GPT-6.2 Astra and GPT-6.2 Sol first, then Claude Opus, Claude Sonnet, and the three small models together.",
  "Image models: all three pass the art library's own checks on at least 25 of 27 sheets; the judges find GPT Image 2.6 Sunburst closest to the library's style and GPT Image 2.6 Flare three times as fast at the same price.",
  "Editing an existing sprite into a new pose: GPT Image 2.6 Flare gave a legless inkpot arms and legs in three of three \"hurt\" edits. Each of those pictures passed every shape check (one figure, a clean background, the right size, not an unchanged copy); the blind judges scored them 2 of 5 for faithfulness, and a count of thin parts gained against the input flagged all three. The same edits by GPT Image 2.6 Sunburst scored 4 to 5. A picture can pass the checks and still be the wrong character, which is why that column is judged.",
  "The picking suite was measured before a fix to the engine's matching job (it now builds each shortlist from the game's refined needs, which changes the open-world games' shortlists most). The ranked picking numbers are for the job as it was on the Milestone 1 build; the labelled answers for the open-world games have to be redone before that suite is run again.",
];

/** What the live site showed on the same day, for scale beside the whole-games suite. Not measured by the evals. */
export const LIVE_CONTEXT_TEXT = [
  "The whole-games suite runs the pipeline as the site does, but not on the site. On the live site on 14 December 2026, two rounds of eight games made by the study had one and two jobs end without a game, and the three open worlds that finished told their creators of two, four and five things the build had changed to make them playable; regional games were told of none or one. Until 13:06 UTC that day the live stack could not read its library of earlier games, so every live game before then was made without references to them.",
];

export const PRICES_TEXT = [
  "Spend is metered by the pipeline's own cost meter from the tokens and images each request used, at the list prices in the pipeline's price table (packages/pipeline/src/providers/prices.ts). Nothing is read from a provider's invoice.",
  "“est.” marks dollars for a run in which at least one model has no list price in that table. A text model without one is priced at the rates of a listed model of the same tier (GPT-6.1 Terra as GPT-6.2 Sol, GPT-6.3 Astra as GPT-6.2 Astra); an image model without one at the rates of the art library's image model. An estimate can be wrong in either direction.",
  "What the evals themselves cost is the sum of the spend recorded in the result files. On 14 December 2026 the workflow that runs the Claude models also ran by accident on ten other branches of the repository, because the file that requests runs travelled with merges and the workflow listed every branch: $42.48 was spent on runs that are not shown here. They were made on ten different versions of the code and the older art library, so the ranking rule excludes them. The workflow now runs on one branch only.",
];
