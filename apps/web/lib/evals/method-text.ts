import { formatShare, formatUsd } from "./format";
import type { MethodFacts, RankGroup } from "./facts";
import { numberWords } from "./suite";

const list = (xs: string[], sep = ", ") => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(sep)}${sep === ", " ? "" : ";"} and ${xs[xs.length - 1]}`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const of = (a: number, b: number) => `${numberWords(a)} of ${numberWords(b)}`;

export function boardSentence(groups: RankGroup[]): string {
  return groups
    .map((g, i) => {
      if (i === 0) return g.labels.length > 1 ? `${list(g.labels)} share first place` : `${g.labels[0]} comes first`;
      return g.labels.length > 1 ? `then ${list(g.labels)} together` : `then ${g.labels[0]}`;
    })
    .join(", ");
}

export function methodIntro(f: MethodFacts): string[] {
  const image = f.image && f.ranked.image.length ? `${numberWords(f.ranked.image.length)} image models on ${numberWords(f.image.sheets)} sheets${f.image.editModels.length && f.image.edits ? `, ${f.image.editModels.length === f.ranked.image.length ? "all" : numberWords(f.image.editModels.length)} of them also on ${numberWords(f.image.edits)} sprite edits` : ""}` : "";
  const text = f.ranked.text.length ? `${numberWords(f.ranked.text.length)} text models (${list(f.ranked.text)}) on drawing, on picking art and on combining gameplay elements` : "";
  const prompts = Math.max(0, ...f.games.map((g) => Object.keys(g.byItem).length));
  const games = f.ranked.lineup.length ? `whole games on ${prompts === 1 ? "one prompt" : `${numberWords(prompts)} prompts`} for the line-up${f.ranked.lineup.length > 1 ? "s" : ""} ${list(f.ranked.lineup)}` : "";
  const ranked = [image, text, games].filter(Boolean);
  const earlier = f.earlierGames ? `${f.earlierGames.games === 1 ? "one whole game" : `${numberWords(f.earlierGames.games)} whole games`} in ${f.earlierGames.runs === 1 ? "one run" : `${numberWords(f.earlierGames.runs)} runs`} of the line-up${f.earlierGames.lineups.length > 1 ? "s" : ""} ${list(f.earlierGames.lineups)}${f.earlierGames.openWorlds ? `, ${f.earlierGames.openWorlds === 1 ? "one of them an open world" : `among them ${numberWords(f.earlierGames.openWorlds)} open worlds`}` : ""}` : "";
  const worst = [...f.games].sort((a, b) => a.shipped / a.of - b.shipped / b.of)[0];
  return [
    "Each suite is a fixed set of inputs (briefs, games, prompts) that the engine really hands to a model. A run gives every input to one model, or one line-up of models, through the same code the product uses, and records what came back.",
    "Almost every column is measured in code from the output: whether it parses, passes the library's checks or the game verifier, how many elements or colours it has, how long it took and what it cost. Two runs on the same inputs differ only where the model itself varies. A few columns are scored by blind judges (marked “judged”), and a few are counted in code against reference answers that models wrote (marked “against model-written labels”).",
    "Each number on the site is the mean per item over every repetition of the newest complete run, and n says how many values stand behind it. When a mean leaves out some results (a failed answer has nothing to judge), it says over how many of the run's items it stands. How models are ranked against each other is below.",
    `State on ${f.date ?? "the date of the newest run"}: ${numberWords(f.subjects)} models and line-ups have runs. Ranked: runs of three repetitions made on one version of the code and the art library${ranked.length ? `: ${list(ranked, "; ")}` : ""}. Listed but not ranked: runs on older code (the runs of 14 December 2026, ranked until the code changed, the single-repetition trial runs and the runs made while the suites were being built)${[...f.neverRanked, earlier].filter(Boolean).length ? `, which include ${list([...f.neverRanked, earlier].filter(Boolean))}` : ""}. Not run at all: any whole game with pictures generated for it (the whole-games suite runs with images off), and a whole-game line-up with Claude Fable 5.2 in it.${worst && worst.shipped < worst.of ? ` ${cap(numberWords(prompts))} prompts and three repetitions are a small sample: a line-up that shipped ${of(worst.shipped, worst.of)} games is not shown to be worse on every kind of game.` : ""}`,
  ];
}

export const RANKING_TEXT = [
  "A model is ranked only on a number that stands on at least three repetitions of the suite. Models vary from one run to the next, and with one or two runs a lucky or unlucky one decides the order. That is also why a suite runs fewer inputs three times rather than many inputs once.",
  "Every number shows its spread: the mean of each repetition on its own, from the lowest to the highest. On the leaderboards it is written out and drawn as a bracket over the bar.",
  "Two models next to each other whose spreads overlap are a tie and share a rank, marked “=”. The check goes down the list one neighbour at a time, so a chain of overlapping models all share the rank at the top of the chain. The next model that does not overlap the one above it takes its own position, so the ranks read like 1, =1, 3.",
  "Only runs on the same code and the same art library are ranked against each other. The newest run of a suite, made without uncommitted changes, sets which code and library count; a run on other code or another library would measure something different. The code is the version of the engine's packages, not the commit, so a commit that only changes documents or results does not split the runs.",
  "A rank compares runs over the same items and nothing else. Where a suite has sets of items that not every model ran (sprite sheets drawn from a brief, and edits of an existing sprite), each set has its own columns and its own ranking, and a run measured on a different set of items is not ranked against the others.",
  "Everything else is still shown, below the ranked rows and marked “not ranked”, with the reason: fewer than three repetitions, run on older code, run on a different art library, run with uncommitted changes, measured on a different set of items, its price is an estimate (on dollar columns), its own family wrote the labels the column scores against, a single sample (the numbers stand on one item: repetitions of one item say how much it varies, not how a model does), or nothing to rank it against on the same items: a rank needs at least two runs, so a model that is the only one left on a column gets no rank and no “best”. Runs made before the code and library were recorded count as older code.",
];

export function rankingText(f: Partial<Pick<MethodFacts, "commonGames">>): string[] {
  const games = f.commonGames ?? [];
  const names = games.length ? ` (on these runs ${games.length === 1 ? "one game" : `${numberWords(games.length)} games`}: ${list(games.map((g) => `“${g}”`))})` : "";
  const sentence = `Columns of whole games that count shipped games only are ranked over the games every compared line-up shipped${names}, named on the suite page above that table; the same columns over every game a line-up shipped are still shown.${games.length === 1 ? " One game is a single sample, so on these runs those columns are shown with their spreads and not ranked." : ""}`;
  return RANKING_TEXT.map((p, i) => (i === 4 ? `${p} ${sentence}` : p));
}

export function judgingText(f: MethodFacts): string[] {
  const top = f.vectorBoard[0]?.labels ?? [];
  const own = top.filter((l) => /^Claude/.test(l)).length;
  const verdict = !top.length
    ? " A person might judge differently."
    : own === 0
      ? " On that one board the judges did not put their own family first; one board cannot show that they are unbiased, and a person might judge differently."
      : own < top.length
        ? " That tie holds models of the judges' own family and of another, so the board neither shows nor rules out a lean towards their own; a person might judge differently."
        : " The judges' own family comes first on that board, and the board cannot show whether a person would agree.";
  const judge = f.vectorBoard.find((g) => g.labels.some((l) => /^Claude Fable/.test(l)));
  const self = judge ? ` The model the judges run on is itself one of the models compared; it stands at rank ${judge.rank}${judge.labels.length > 1 ? ", shared" : ""}.` : "";
  return [
    "Only what code cannot measure is judged: fit with the painted storybook style of the art library (image models only), readability at the size the asset is shown in play, and faithfulness to the brief. Judged columns are marked “judged” everywhere they appear.",
    "Judges are Claude Fable agents working blind, each in a session of its own that is given one repetition's folders and nothing else to read. Each brief becomes a folder with the brief exactly as the model received it and every model's output under a letter; the letters are shuffled per brief and no model name, price or measured number is in the folder. For image models three pictures of the same kind from the art library are added as style references. The judge scores each criterion from 1 to 5 against a written rubric that says what 1, 3 and 5 mean.",
    "At least two judges score every item. Every judge's score is kept with the mean, the number of judges and the spread (highest minus lowest score; 0 means they agreed). The packets, the key that maps letters back to models and the judges' answers are stored with the results in evals/judged.",
    `The judges are models, not people, and they belong to one of the families compared in the drawing suite.${top.length ? ` In that suite first place on judged readability is ${top.length > 1 ? `shared by ${list(top)}` : `held by ${top[0]}`}.` : ""}${verdict}${self}`,
    `Columns marked “against model-written labels” are counted in code, but the answers they count against were written by models, so they measure agreement with those models, not correctness.${f.agreement ? ` The picking suite's gold set was labelled by two models, ${f.agreement.labellers}, that never saw each other's answers; their acceptable sets share at least one asset on ${formatShare(f.agreement.overlap)} of ${f.agreement.slots} slots (Cohen's kappa ${f.agreement.kappa.toFixed(2)} on every accept or reject decision).` : ""} The first label set was written by an agent of the Claude family and the second by GPT-6.2 Astra. A model is not ranked or highlighted on a column scored against labels its own family wrote: the Claude models on the first labeller's column, the OpenAI models on the second labeller's. The column of picks both labellers accept is the one every model is ranked on, with the caveat that each of those two families wrote half of its labels.`,
  ];
}

export function findingsText(f: MethodFacts): string[] {
  const out: string[] = [];
  if (f.picking) {
    const p = f.picking;
    out.push(
      `Picking art from the library: on the slots both labellers accept, the ${numberWords(p.models)} ranked text models agree with the labels on ${formatShare(p.lo)} to ${formatShare(p.hi)} of slots. The labels were written by two models${f.agreement ? ` (${f.agreement.labellers})` : ""}, not checked by a person, so this is agreement with them, not a measure of right answers. The engine's own search with no model is scored against the first labeller only, on a different set of slots, so it is shown on the suite page and not compared here.${p.allTie ? " On that column the models tie, so on this evidence the cheapest one does this job as well as the dearest." : ""}`,
    );
  }
  if (f.games.length) {
    const g = f.games.map((x) => `${x.label} shipped ${of(x.shipped, x.of)}`);
    const prompts = Math.max(0, ...f.games.map((x) => Object.keys(x.byItem).length));
    const failing = f.games.filter((x) => x.failed > 0);
    const view = (id: string) => (id === "side" ? "side-view game" : id === "top" ? "top-view game" : `game from the "${id}" prompt`);
    const why = failing.map((x) => {
      const failedItems = Object.entries(x.byItem).filter(([, v]) => v.ok < v.of);
      const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${numberWords(n)} times`);
      const which = failedItems.length === 1 ? `one ${view(failedItems[0]![0])} failing ${times(x.failed)}` : `${numberWords(x.failed)} games on ${numberWords(failedItems.length)} prompts`;
      const subject = x.failed === 1 ? `The game ${x.label} did not ship was` : `The ${numberWords(x.failed)} games ${x.label} did not ship were`;
      if (x.engineCaused === x.failed)
        return `${subject} ${which}; the build stopped instead of shipping a stub. The regional stream replayed the raw records without a model (docs/feedback/streams/l-regional.md, under "Stream A's three failed side-view games: what stopped each" (the longer entry is in docs/study/ROOT-CAUSES.md)). What that shows: the climbs the failure sentence named were not the cause; common to ${x.failed === 1 ? "it" : "all of them"} was a check on a generated key door the player can get over, which the repair ladder of that code answered with cuts that could not mend it. The Milestone 2 code changes the check and the ladder, and on it the records replay to shipped games; the generator's gate tower is not changed yet. These are replays, not new builds with models, so nothing has been measured again.`;
      return `${subject} ${which}${x.engineCaused ? `, ${numberWords(x.engineCaused)} of them on the engine's own generator and checks` : ""}; the build stopped instead of shipping a stub.`;
    });
    const allEngine = failing.length > 0 && failing.every((x) => x.engineCaused === x.failed);
    out.push(
      `Whole games on ${prompts === 1 ? "one prompt" : `${numberWords(prompts)} prompts`}: ${list(g)}.${why.length ? ` ${why.join(" ")}` : ""}${allEngine ? " Why the other line-up shipped the same prompt is not known (its records were not read), so shipping is shown and not ranked, and on these prompts the suite shows no proven difference between the line-ups." : ""}`,
    );
  }
  if (f.vectorBoard.length) {
    out.push(
      `Drawing small graphics as SVG: ${f.vectorNotAllValid.length === 0 ? "every ranked model returned valid drawings every time" : f.vectorNotAllValid.length === 1 ? `every ranked model but ${f.vectorNotAllValid[0]} returned valid drawings every time` : `${list(f.vectorNotAllValid)} did not return valid drawings every time`}. On judged readability, ${boardSentence(f.vectorBoard)}.`,
    );
  }
  if (f.imageChecks || f.styleFirst.length) {
    const all = f.imageChecksBy.filter((c) => c.passed === c.of);
    const short = f.imageChecksBy.filter((c) => c.passed < c.of).sort((a, b) => b.passed / b.of - a.passed / a.of);
    const checks = !f.imageChecksBy.length
      ? ""
      : !short.length
        ? "Every ranked image model passes the art library's own checks on every sheet."
        : `The art library's own checks pass ${list([...(all.length ? [`every sheet by ${list(all.map((c) => c.label))}`] : []), ...short.map((c) => `${c.passed} of ${c.of} sheets by ${c.label}`)], "; ")}.`;
    const style = f.styleFirst.length ? `On the judged style board, ${list(f.styleFirst)} ${f.styleFirst.length > 1 ? "share first place" : "comes first"}.` : "";
    const speed = f.speed
      ? `${f.speed.fast} is ${f.speed.ratio.toFixed(1)} times as fast per image as ${f.speed.slow}${f.speed.fastUsd !== undefined && f.speed.slowUsd !== undefined ? `, at ${formatUsd(f.speed.fastUsd)} against ${formatUsd(f.speed.slowUsd)} per usable sprite` : ""}.`
      : "";
    out.push(`Image models: ${[checks, style, speed].filter(Boolean).join(" ")}`);
  }
  if (f.edits.length) {
    const worst = [...f.edits].filter((e) => e.jarHurt).sort((a, b) => a.jarHurt!.faithMax - b.jarHurt!.faithMax)[0];
    const others = f.edits.filter((e) => e !== worst && e.jarHurt);
    const range = (a: number, b: number) => (a === b ? `${a}` : `${a} to ${b}`);
    const checks = ["one figure", "a clean background", "a shape and foot line near the input's", "colours near the input's", ...(f.editSizeCheck ? ["the right size"] : []), "not an unchanged copy"];
    const parts: string[] = [];
    if (worst?.jarHurt) {
      const j = worst.jarHurt;
      parts.push(
        `Editing an existing sprite into a new pose: ${worst.label} gave an inkpot that has no arms a pair of them in its "hurt" edits. ${j.passed === j.n ? `All ${numberWords(j.n)} of those pictures passed` : `${cap(of(j.passed, j.n))} of those pictures passed`} the measured checks (${list(checks)}); the blind judges scored them ${range(j.faithMin, j.faithMax)} of 5 for faithfulness${others.length ? `, against ${others.map((o) => `${range(o.jarHurt!.faithMin, o.jarHurt!.faithMax)} for the same edits by ${o.label}`).join(" and ")}` : ""}. The judges are what caught them: a picture can pass every measured check and still be the wrong character.`,
      );
    }
    parts.push(`A count of thin parts gained against the input is reported as a noisy hint, not a check: it flagged ${list(f.edits.map((e) => `${e.flagged} of ${e.edits} edits by ${e.label}`))}, including edits the judges accepted.`);
    const usable = f.edits.filter((e) => e.usable);
    if (usable.length)
      parts.push(`An edit counts as usable only when it passes the measured checks against the input and both judges accept it: ${list(usable.map((e) => `${e.label} ${Math.round(e.usable!.mean * e.usable!.n)} of ${e.usable!.n}`))}.`);
    const refused = f.edits.filter((e) => e.stateRefused > 0);
    if (refused.length) parts.push(`The product's own check of a state picture is a separate column and is not part of that count: it refused ${list(refused.map((e) => `${e.stateRefused} of ${e.edits} edits by ${e.label}`))}.`);
    out.push(parts.join(" "));
  }
  return out;
}

export const LIVE_CONTEXT_TEXT = [
  "The whole-games suite runs the pipeline as the site does, but not on the site. On the live site on 14 December 2026, two rounds of eight games made by the study had one and two jobs end without a game, and the three open worlds that finished told their creators of two, four and five things the build had changed to make them playable; regional games were told of none or one. Until 13:06 UTC that day the live stack could not read its library of earlier games, so every live game before then was made without references to them.",
];

export const PRICES_TEXT = [
  "Spend is metered by the pipeline's own cost meter from the tokens and images each request used, at the list prices in the pipeline's price table (packages/pipeline/src/providers/prices.ts). Nothing is read from a provider's invoice.",
  "“est.” marks dollars for a run in which at least one model has no list price in that table. A text model without one is priced at the rates of a listed model of the same tier (GPT-6.1 Terra as GPT-6.2 Sol, GPT-6.3 Astra as GPT-6.2 Astra, SubQ Savant 1.5 as SubQ Savant 1.4); an image model without one at the rates of the art library's image model. An estimate can be wrong in either direction, so a run with an estimated price is shown but never ranked on a dollar column.",
  "What the evals shown here cost is the sum of the spend recorded in their result files. On 14 December 2026 the workflow that runs the Claude models also ran by accident: eleven runs went to the end on other branches of the repository, because the file that requests runs travelled with merges and the workflow listed every branch, and one more run on the integration branch was cancelled. About $42 was spent on them. That figure is not computed from files shown here: it comes from the round's spend ledger (docs/feedback/LEDGER.md, which books $42.48) and from the evals stream's notes on the workflow runs (docs/feedback/streams/a-evals.md: $38.13 for ten runs, read from each run's own result file inside the workflow run, about $3.80 for the eleventh, at most about $0.55 for the cancelled one). The results of those runs are not shown on these pages, and most of their result files were never added to the repository. Those runs used other versions of the code and the older art library, so the ranking rule would exclude them anyway. The workflow now runs a request only on the branch the request names.",
];
