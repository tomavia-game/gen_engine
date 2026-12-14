/**
 * Plain names for the flags and tallies the suites write per result. A flag reaches a page only with
 * a label and a line saying what it is; an internal key is never shown through a title-caser.
 * `labels.test.ts` fails when a committed run carries a flag or tally that has no entry here.
 */
export interface OutcomeLabel {
  label: string;
  about: string;
}

export const FLAG_LABELS: Record<string, OutcomeLabel> = {
  // Whole games
  path: { label: "How the build ended", about: "The route the pipeline took to the result: shipped as written (sure path), shipped after repairs in code, shipped after the repair ladder simplified it, or failed." },
  beforeBasis: { label: "What the bugs before repair were counted on", about: "The game the “before repair” counts were measured on: the spec exactly as the models wrote it (authored), or the spec after a model had already repaired it once, when the first version was not kept." },
  cause: { label: "What stopped a game that did not ship", about: "Set only where the cause is known from a replay of the raw record. “engine”: the game was stopped with a fault of the engine in the chain (its generator, checks or repair ladder), as the limits below explain." },
  genre: { label: "Genre the models chose", about: "The genre the intake chose for the prompt." },
  view: { label: "View of the shipped game", about: "Side view or top view, read from the shipped game." },
  family: { label: "Open-world family", about: "City or survival, for a shipped open world." },
  references: { label: "Earlier games used as references", about: "Which reference mode the build ran with." },
  humanVerdict: { label: "A person's verdict on the reference cards", about: "The verdict recorded on the reference cards the build could read." },
  // Image models
  kind: { label: "Kind of asset", about: "The library category of the brief, or “edit” for an edit of an existing sprite." },
  jobType: { label: "Kind of sheet asked for", about: "How the library asks for this asset: poses, a sheet of objects, directions or one texture." },
  size: { label: "Image size asked for", about: "The pixel size of the request." },
  quality: { label: "Quality setting", about: "The quality setting of the request." },
  priceSource: { label: "Where the price comes from", about: "“list”: the model has a list price in the pipeline's table. “fallback”: it has none, and the named model's price was used, so its dollars are an estimate." },
  request: { label: "Change made to the request", about: "A note when the request could not be sent as the library sends it." },
  problems: { label: "Problems the checks found", about: "What the library's checks or the edit measure reported for this picture." },
  failure: { label: "Why there was no usable picture", about: "Set when the reply could not be read as an image." },
  base: { label: "Sprite that was edited", about: "The library asset the edit started from." },
  frame: { label: "Pose asked for", about: "The state picture the edit was asked to make: hurt, or the wind-up before an attack (tell)." },
  stateCheck: { label: "Which check judged the edit", about: "“product”: the product's own state-picture check. “independent”: the suite's own measure against the base." },
  stateCheckRejected: { label: "Why the product's check rejected the edit", about: "The reason the product's own state-picture check gave." },
  limbSuspect: { label: "Thin parts gained (noisy hint)", about: "Set when the edit has two or more thin parts more than its base. A noisy hint, not a verdict: it also fires on pictures the judges accept." },
  // Picking art
  labellers: { label: "How far the two labellers agree on this game", about: "The share of this game's slots where the two label sets share an acceptable asset, and Cohen's kappa." },
  fallback: { label: "Picks used when the model failed", about: "Set when the model gave no usable reply and the job's own offline picks were used." },
  asked: { label: "Slots sent and slots scored", about: "Set when the job sent a different number of slots than the suite scored." },
  stale: { label: "Gold labels out of date", about: "Set when a slot's shortlist is no longer the one its labels were written against, so it is left out of agreement." },
  // Gameplay elements
  verify: { label: "Verification of the game with the picks", about: "Whether the game built with the model's picks passed verification." },
  control: { label: "Verification of the same game without the picks", about: "Whether the control build, with no elements picked, passed verification." },
  playtests: { label: "Bot playtests", about: "The result of each bot playtest of the game with the picks." },
};

export const TALLY_LABELS: Record<string, OutcomeLabel> = {
  cuts: { label: "What the repair ladder cut or changed", about: "Each kind of cut or change the build made to ship the game, with ids and numbers taken out so the same kind counts together." },
  issues: { label: "Issues left in what shipped", about: "Verification codes left in the shipped game's report." },
  problems: { label: "Problems the checks found", about: "Each kind of problem the library's checks or the edit measure reported." },
  verifyErrors: { label: "Verification errors of games that failed", about: "The error codes of the games that did not pass verification." },
  dropped: { label: "Why picks were dropped", about: "The reason the compile step gave for each element it did not keep." },
};
