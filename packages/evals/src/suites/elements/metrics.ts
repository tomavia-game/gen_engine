import type { MetricDef } from "../../record";

/** The columns of the "elements" suite. Pure data: the site's index is built from it without loading the suite's code. */
export const METRICS: MetricDef[] = [
  { id: "validPicks", label: "Valid picks", about: "Share of the library elements the model chose whose id is exactly an element of the library.", unit: "share", better: "higher", kind: "measured", category: "validity" },
  { id: "picks", label: "Picks", about: "Library elements the model chose (behaviour entries with no states of their own).", unit: "count", better: "none", kind: "measured" },
  { id: "archetypeFit", label: "On a fitting enemy", about: "Share of picks placed on an enemy of the game whose archetype the element lists, in a view it is proven in.", unit: "share", better: "higher", kind: "measured" },
  { id: "picksKept", label: "Kept by compile", about: "Share of picks that compile turned into the element's proven states (the rest were dropped).", unit: "share", better: "higher", kind: "measured" },
  { id: "verified", label: "Game verified", about: "1 when the game with the model's answer passed verification, bot playtests included.", unit: "share", better: "higher", kind: "measured" },
  { id: "controlVerified", label: "Control verified", about: "1 when the same game with the picks removed passed verification: the baseline the picks are judged against.", unit: "share", better: "none", kind: "measured" },
  { id: "unproven", label: "Games the picks broke", about: "Share of games where the game with the model's element picks failed verification while the same game without them passed: a bug the picks brought in.", unit: "share", better: "lower", kind: "measured", category: "bugs" },
  { id: "picksProven", label: "Picks proven", about: "Library behaviours still in the game after a verification it passed: picks the bots played through.", unit: "count", better: "higher", kind: "measured" },
  { id: "customBehaviors", label: "Own behaviours", about: "Behaviour entries the model wrote with states of its own instead of a library pick.", unit: "count", better: "none", kind: "measured" },
  { id: "offered", label: "Offered", about: "Library elements shown to the model for this game.", unit: "count", better: "none", kind: "measured" },
  { id: "schemaValid", label: "Schema first time", about: "1 when the encounters reply had the schema's shape at the first attempt, with no retry or correction.", unit: "share", better: "higher", kind: "measured" },
  { id: "genSeconds", label: "Model seconds", about: "Seconds of the encounters call, retries included.", unit: "seconds", better: "lower", kind: "measured" },
  { id: "dollars", label: "Dollars", about: "Metered spend of the call at list prices (the run's usd column, repeated so the cost leaderboard can rank it).", unit: "usd", better: "lower", kind: "measured", category: "cost" },
];
