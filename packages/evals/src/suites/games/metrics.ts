import type { MetricDef } from "../../record";

/** The columns of the "games" suite. Pure data: the site's index is built from it without loading the suite's code. */
const m = (id: string, label: string, unit: MetricDef["unit"], better: MetricDef["better"], about: string, category?: MetricDef["category"]): MetricDef => ({
  id, label, about, unit, better, kind: "measured", ...(category ? { category } : {}),
});

export const METRICS: MetricDef[] = [
  // Overview entries.
  m("shipped", "Verified game shipped", "share", "higher", "Share of prompts that ended in a game the pipeline's own playtest bots finished and shipped; refusals, deadlines and failed repair ladders count as 0. A game that did not ship may have failed on the engine (its generator or checks) rather than on what the models wrote; the item's cause flag says so where it is known, so a difference here is not by itself a difference between line-ups.", "validity"),
  m("gameUsd", "Dollars per game", "usd", "lower", "Metered model spend for the intake and the whole pipeline of one prompt at list prices, failed games included (the same number as the usd column, as this suite's cost entry).", "cost"),
  m("gameSeconds", "Seconds per game", "seconds", "lower", "Wall-clock seconds from the intake call to the finished bundle or the failure, failed games included (the same number as the seconds column, as this suite's speed entry).", "speed_generation"),
  m("errorsBefore", "Bugs in what the models wrote (before repair)", "count", "lower", "Blocking errors in the game as the models wrote it, before any repair: static checks run again on the authored sections, plus the errors the first playtest run listed (at most three); a lower bound when a model repair round rewrote the sections before the playtests.", "bugs"),
  m("issuesShipped", "Bugs left in what ships", "count", "lower", "Errors plus warnings left in the shipped game's report and not fixed by code (errors shipped + warnings shipped). A game that failed ships nothing and reports no value here, so this mean covers shipped games only and n says how many; whether a game shipped at all is the \"Verified game shipped\" column.", "bugs"),
  m("worldComplexity", "Visual complexity", "score", "higher", "Distinct library assets the bundle uses (alternates included) + distinct decor slots in the built world + entity kinds (enemy, person and boss types and distinct object types) + decor pieces per 1000 tiles, rounded; shipped games only.", "complexity"),

  // Time.
  m("pipelineSeconds", "Pipeline seconds", "seconds", "lower", "Seconds on the pipeline's own deadline clock, from the brief to the bundle (no intake); shipped games only."),

  // How verification went.
  m("passedFirstTime", "Passed first time", "share", "higher", "1 when the first full verification (playtests included) passed with no ladder step; static code fixes and static model repairs before it do not count against it."),
  m("fullRuns", "Full verification runs", "count", "lower", "Full verifications (static checks, playtests, balance) the repair ladder ran, the first included."),
  m("ladderSteps", "Ladder steps", "count", "lower", "Simplification steps the repair ladder took (trim, open, layouts, softer, bare, spine, single, or the open-world mission steps)."),
  m("repairRounds", "Model repair rounds", "count", "lower", "Rounds in which a model was asked to repair what verification found."),
  m("compileRepairs", "Compile repairs", "count", "lower", "Things the compiler fixed or filled in code while turning the models' sections into a game (dropped dead rules, added recipes, stage lines from templates)."),
  m("firstRunErrors", "Errors in the first playtest run", "count", "lower", "Blocking errors the first full verification listed (it lists at most three); 0 when it passed."),
  m("warnsBefore", "Warnings before repair", "count", "lower", "Warnings when the game as written is checked statically again (text, unused flags, unreachable dialogue)."),
  m("errorsShipped", "Errors shipped", "count", "lower", "Blocking errors left in the shipped game's report, not fixed by code; shipped games only (should be 0)."),
  m("warnsShipped", "Warnings shipped", "count", "lower", "Warnings left in the shipped game's report and not fixed by code; shipped games only."),

  // What was cut.
  m("cuts", "Things cut", "count", "lower", "Lines in the repair ladder's list of what it cut or changed to make the game playable, plus things static degradation removed before the playtests."),
  m("changesTold", "Changes the creator is told", "count", "lower", "Lines the build told the creator it changed from the game as written (the job's list of changes: places, missions or steps cut, missions made simpler, gates opened, a game shorter than asked, an open world made regional); 0 when there were none; shipped games only, since a failed game ships nothing. The column was added after some runs and backfilled from their raw records; an empty cell means that run's raw records were not available for the backfill, not that nothing changed."),
  m("staticRemovals", "Removed before playtests", "count", "lower", "Broken pieces (a quest, a rule, a shop row) static degradation removed before any playtest because no repair fixed them."),
  m("regionsAuthored", "Regions written", "count", "none", "Regions (districts in an open world) of the game as the models wrote it."),
  m("regionsKept", "Regions shipped", "count", "none", "Regions of the shipped game; shipped games only."),
  m("regionsKeptShare", "Regions kept", "share", "higher", "Regions shipped divided by regions written; shipped games only."),
  m("storyMissionsAuthored", "Story missions written", "count", "none", "Story missions and the finale of an open world as written (the authored sections compiled again); open worlds only."),
  m("storyMissionsKept", "Story missions shipped", "count", "none", "Story missions and the finale of the shipped open world; open worlds only."),

  // Text.
  m("textIssuesBefore", "Text problems before", "count", "lower", "Plain-text check problems (no verb, too wordy, cryptic) in the models' game text before the text pass repaired it."),
  m("textIssuesAfter", "Text problems after", "count", "lower", "Plain-text check problems left after the text pass's rewrites and templates."),
  { ...m("comprehensionPassed", "Comprehension passed", "share", "higher", "A small model's verdict, not a measurement: share of the text pass's comprehension checks that passed, where a small model reads the game's opening cold and answers three questions (the goal, the first step, the place). It is the pipeline's own check, not a blind judge; usually a first look and, after a repair, a second."), kind: "judged", judgedBy: "the line-up's own small model, inside the pipeline's text pass (not a blind judge)" },

  // Model calls.
  m("calls", "Model calls", "count", "none", "Text, vision and moderation calls the intake and the pipeline made, retries included."),
  m("tokensOut", "Output tokens", "count", "none", "Output tokens of every call (thinking included where the provider counts it)."),
  m("failedCalls", "Failed calls", "count", "lower", "Calls that ended in an error (timeout, HTTP error, unparsable reply, refusal)."),
  m("schemaSlips", "Schema slips", "count", "lower", "Replies that did not match the requested JSON schema (router notes \"did not match\"), schemas a provider's strict mode rejected at every level, and failed calls whose error names JSON or the schema."),
  m("retries", "Corrective retries", "count", "lower", "Calls asked again: after a reply that did not match its schema (\"asked again\"), or after a failed call followed by another call with the same label."),
  m("truncatedCalls", "Replies cut off", "count", "lower", "Calls that stopped at their output allowance (stop reason max_tokens, length or incomplete)."),
  m("degradedStages", "Stages on defaults", "count", "lower", "Pipeline stages that fell back to code defaults or a weaker path, by the pipeline's own notes (a fill stage failed, a skeleton part failed, a brief by the fallback model, asset matching by offline search)."),

  // Art.
  m("slotsResolved", "Art slots filled", "count", "none", "Art slots in the shipped bundle that have an asset; shipped games only."),
  m("slotsGenerated", "Art slots generated", "count", "none", "Art slots filled by an image generated for this game (0 here: images are off); shipped games only."),
  m("slotsMissing", "Art slots missing", "count", "lower", "Slots the shipped game needs art for (the pipeline's own slot list) with no asset in the bundle; shipped games only."),
  m("distinctAssets", "Distinct assets", "count", "higher", "Different library assets the bundle uses, alternates included; shipped games only."),

  // The built world.
  m("decorCount", "Decor pieces", "count", "none", "Decor placed in the shipped game's built world (every area, on the spec's own seed); shipped games only."),
  m("decorPer1000Tiles", "Decor density", "ratio", "higher", "Decor pieces per 1000 tiles of the built world's areas; shipped games only."),
  m("distinctDecorSlots", "Decor kinds", "count", "higher", "Distinct decor slot keys in the built world; shipped games only."),
  m("entityKinds", "Entity kinds", "count", "higher", "Enemy, person and boss types plus distinct object types in the shipped spec; shipped games only."),
  // References (stream F; refs.ts). Real runs since references existed only: absent from dry runs and older results.
  m("refsLibrary", "Reference library", "count", "none", "Reference cards in the folder the run was given (EVALS_REFS); 0 without one. The flag \"references\" says what the switch PIPELINE_REFERENCES was (\"default\" when unset)."),
  m("referencesOffered", "Reference cards offered", "count", "none", "Cards the host handed the pipeline's reference check; 0 when it never asked (PIPELINE_REFERENCES=0) or had no library."),
  m("reuseGames", "Similar games used", "count", "none", "Earlier games close enough that the pipeline drew on them (its reuse note); 0 when none was close enough."),
  m("reusedArt", "Art reused", "count", "none", "Art choices (library assets for characters, objects, world slots) the pipeline took from similar games, by its reuse note."),
  m("reusedWorldArt", "World art reused", "count", "none", "World slots (ground and scenery) whose art the pipeline took from similar games, read from its reuse note's line about them."),
  m("reusedSprites", "Sprites reused", "count", "none", "Sprites generated for earlier games that this game reused as they were, by the pipeline's reuse note (0 here while images are off and the library pass makes none)."),
  m("setupsOffered", "Proven set-ups offered", "count", "none", "Proven set-ups (enemies, bosses, regions) offered to the writing stages in the \"Proven in similar games\" block, by the reuse note; only PIPELINE_REFERENCES=all offers them, and only from games whose human check said \"ok\"."),
  m("humanOk", "Human check ok", "share", "higher", "1 when the human profile of the game's difficulty found it right (verdict \"ok\"; the flag humanVerdict has the verdict: ok, hard, trivial or unproven); games whose bundle carries the human report only."),

  m("checklistPassed", "Design checklist", "share", "higher", "Share of the brief's design checklist items the shipped game meets; shipped games only."),
];

/**
 * The columns a failed game reports no value on ("shipped games only"): each covers only the games a line-up shipped,
 * so two line-ups that shipped different games are measured on different items. The index adds a `common.<id>` copy
 * of each, over the games every compared line-up shipped (see `src/common.ts`), and that copy is the one ranked.
 */
export const SHIPPED_ONLY: readonly string[] = [
  "issuesShipped", "worldComplexity", "pipelineSeconds", "errorsShipped", "warnsShipped", "changesTold",
  "regionsKept", "regionsKeptShare", "slotsResolved", "slotsGenerated", "slotsMissing", "distinctAssets",
  "decorCount", "decorPer1000Tiles", "distinctDecorSlots", "entityKinds", "checklistPassed",
];
