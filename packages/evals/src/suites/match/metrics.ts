import type { MetricDef } from "../../record";

/** The columns of the "match" suite. Pure data: the site's index is built from it without loading the suite's code. */
export const METRICS: MetricDef[] = [
  { id: "validIds", label: "Valid ids", about: "Share of the slots sent to the model that its reply answers with an asset id from that slot's shortlist and of the slot's kind.", unit: "share", better: "higher", kind: "measured", category: "validity" },
  { id: "goldAgreement", label: "Gold agreement", about: "Share of gold-labelled slots whose final asset is one of the ids the gold set accepts.", unit: "share", better: "higher", kind: "measured" },
  { id: "goldAgreementSecond", label: "Second labeller agreement", about: "The same agreement against the second labeller's gold set (an OpenAI model, not Claude, labelling the same slots blind), over the slots it found an acceptable asset for.", unit: "share", better: "higher", kind: "measured" },
  { id: "goldAgreementBoth", label: "Both labellers agreement", about: "Share of slots, among those where the two labellers share an acceptable asset, whose final asset both labellers accept: the strictest reading of the gold set.", unit: "share", better: "higher", kind: "measured" },
  { id: "baselineAgreement", label: "No-model agreement", about: "The same agreement for the asset job's own offline picks on the same game, so the model can be compared with using no model at all.", unit: "share", better: "none", kind: "measured" },
  { id: "tagOverlap", label: "Tag overlap", about: "Mean Jaccard overlap between the words of each slot's look and the words of its final asset's tags.", unit: "ratio", better: "higher", kind: "measured" },
  { id: "duplicateSprites", label: "Shared sprites", about: "Count of named characters (the hero and NPCs) whose final sprite another named character also uses.", unit: "count", better: "lower", kind: "measured" },
  { id: "eraMismatch", label: "Wrong era or place", about: "Count of final assets whose era tags or biomes fit none of the game's accepted ones (a modern police officer in a fairy-tale village).", unit: "count", better: "lower", kind: "measured" },
  { id: "mismatches", label: "Wrong picks a player would notice", about: "Count per game of picks a player would notice as a mistake: named characters sharing one sprite plus assets from the wrong era or place (the two columns above added up).", unit: "count", better: "lower", kind: "measured", category: "bugs" },
  { id: "changed", label: "Changed", about: "Count of slots whose final asset differs from the offline pick the job would use without a model.", unit: "count", better: "none", kind: "measured" },
  { id: "schemaValid", label: "Schema first time", about: "1 when the matching reply had the schema's shape at the first attempt, with no retry or correction.", unit: "share", better: "higher", kind: "measured" },
  { id: "modelSeconds", label: "Matching seconds", about: "Seconds of the matching call itself, retries included: the speed of combining existing art.", unit: "seconds", better: "lower", kind: "measured", category: "speed_combination" },
  { id: "slots", label: "Slots asked", about: "How many slots the job sent to the model for this game.", unit: "count", better: "none", kind: "measured" },
  { id: "dollars", label: "Dollars", about: "Metered spend of the matching call at list prices (the same number as the run's usd column, repeated here so the cost leaderboard can rank it).", unit: "usd", better: "lower", kind: "measured", category: "cost" },
];
