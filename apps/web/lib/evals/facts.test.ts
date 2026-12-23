import { describe, expect, it } from "vitest";
import type { EvalIndex, EvalItem, EvalRun, IndexEntry, MetricDef, Stat, SuiteInfo } from "@gen/evals/record";
import { methodFacts } from "./facts";
import { boardSentence, findingsText, judgingText, methodIntro, PRICES_TEXT, RANKING_TEXT, rankingText } from "./method-text";

const st = (mean: number, n = 24, spread = 0): Stat => ({ mean, min: mean, max: mean, n, reps: 3, repMin: mean - spread, repMax: mean + spread });
const md = (id: string, extra: Partial<MetricDef> = {}): MetricDef => ({ id, label: id, about: "", unit: "score", better: "higher", kind: "measured", ...extra });
const vector: SuiteInfo = { id: "vector", title: "Vector", about: "", subjectKind: "text", items: [{ id: "a", label: "A" }], metrics: [md("validRenders", { unit: "share", category: "validity" }), md("judged.readability", { kind: "judged" })], limits: [] };
const games: SuiteInfo = { id: "games", title: "Games", about: "", subjectKind: "lineup", items: [{ id: "side", label: "Side" }, { id: "top", label: "Top" }, { id: "city", label: "Open world: city" }], metrics: [md("shipped", { unit: "share" })], limits: [] };

const entry = (suite: "vector" | "games", subject: string, label: string, summary: Record<string, Stat>, extra: Partial<IndexEntry> = {}): IndexEntry => ({
  id: `${suite}--${subject}${extra.latest === false ? "-old" : ""}`, file: "", suite, subject: { kind: suite === "games" ? "lineup" : "text", id: subject, label, provider: "openai", models: { model: subject } },
  date: "2026-12-14T10:00:00.000Z", commit: "c", code: "t", library: "l", runner: "dry", reps: 3, items: 6, okItems: 6, spendUsd: 0, latest: true, summary, ...extra,
});
const item = (i: string, ok: boolean, flags?: Record<string, string>): EvalItem => ({ item: i, rep: 1, ok, seconds: 1, usd: 0, metrics: {}, ...(flags ? { flags } : {}) });

const index: EvalIndex = {
  schema: 1, suites: [vector, games], totalSpendUsd: 0,
  runs: [
    entry("vector", "astra", "Astra", { validRenders: st(1), "judged.readability": st(4.6, 24, 0.2) }),
    entry("vector", "opus", "Claude Opus", { validRenders: st(1), "judged.readability": st(4.3, 24, 0.15) }),
    entry("vector", "haiku", "Claude Haiku", { validRenders: st(0.8, 20), "judged.readability": st(3.3, 20, 0.1) }),
    entry("games", "lu-a", "Line-up A", { shipped: st(1, 6) }),
    entry("games", "lu-b", "Line-up B", { shipped: st(0.5, 6) }),
    entry("games", "lu-b", "Line-up B", { shipped: st(1, 1) }, { latest: false, reps: 1 }),
  ],
};
const runs: Record<string, Partial<EvalRun>> = {
  "games--lu-a": { items: [item("side", true), item("side", true), item("side", true), item("top", true), item("top", true), item("top", true)] },
  "games--lu-b": { items: [item("side", false, { cause: "engine" }), item("side", false, { cause: "engine" }), item("side", false, { cause: "engine" }), item("top", true), item("top", true), item("top", true)] },
  "games--lu-b-old": { items: [item("side", true), item("city", true)] },
};
const load = (e: IndexEntry) => ({ items: [], notes: [], limits: [], ...runs[e.id] }) as unknown as EvalRun;

describe("method facts", () => {
  const f = methodFacts(index, load, { first: "agent, from library descriptions", second: "openai:astra, from library descriptions", overall: { slots: 206, overlap: 0.951, kappa: 0.802 } });

  it("computes the figures from the files", () => {
    expect(f.subjects).toBe(5);
    expect(f.date).toBe("14 December 2026");
    expect(f.vectorBoard).toEqual([{ rank: 1, labels: ["Astra", "Claude Opus"] }, { rank: 3, labels: ["Claude Haiku"] }]);
    expect(f.vectorNotAllValid).toEqual(["Claude Haiku"]);
    expect(f.games.map((g) => [g.label, g.shipped, g.of, g.engineCaused])).toEqual([["Line-up A", 6, 6, 0], ["Line-up B", 3, 6, 3]]);
    expect(f.earlierGames).toEqual({ runs: 1, games: 2, openWorlds: 1, lineups: ["Line-up B"] });
    expect(f.agreement).toEqual({ overlap: 0.951, kappa: 0.802, slots: 206, labellers: "an agent and Astra" });
  });

  it("writes ties as ties and never the stale sentences", () => {
    expect(boardSentence(f.vectorBoard)).toBe("Astra and Claude Opus share first place, then Claude Haiku");
    const all = [...methodIntro(f), ...judgingText(f), ...findingsText(f), ...PRICES_TEXT].join("\n");
    expect(all).not.toMatch(/ten other branches|three times as fast|ten different versions|five whole games/);
    expect(all).toMatch(/no proven difference between the line-ups/);
    expect(all).toMatch(/Cohen's kappa 0\.80/);
    expect(all).toMatch(/About \$42/);
  });

  it("names the games every compared line-up shipped in the ranking text, and changes no other sentence", () => {
    expect(f.commonGames).toEqual(["Top"]);
    const text = rankingText(f);
    expect(text[4]).toMatch(/^A rank compares runs over the same items and nothing else\./);
    expect(text[4]).toMatch(/Columns of whole games that count shipped games only are ranked over the games every compared line-up shipped \(on these runs one game: “Top”\), named on the suite page above that table;/);
    expect(text.filter((_, i) => i !== 4)).toEqual(RANKING_TEXT.filter((_, i) => i !== 4));
    expect(rankingText({ commonGames: [] })[4]).toMatch(/line-up shipped, named on the suite page/);
    expect(text.join("\n")).not.toMatch(/by chance of layout|not on what the models wrote/);
  });

  it("says what a first place shared with the judges' own family does and does not show", () => {
    expect(judgingText(f).join("\n")).toMatch(/That tie holds models of the judges' own family and of another/);
    expect(judgingText(f).join("\n")).not.toMatch(/did not put their own family first/);
    const other = { ...f, vectorBoard: [{ rank: 1, labels: ["Astra"] }, { rank: 2, labels: ["Claude Fable 5.2", "Claude Opus"] }] };
    expect(judgingText(other).join("\n")).toMatch(/did not put their own family first.*The model the judges run on is itself one of the models compared; it stands at rank 2, shared\./);
    const own = { ...f, vectorBoard: [{ rank: 1, labels: ["Claude Opus"] }] };
    expect(judgingText(own).join("\n")).toMatch(/The judges' own family comes first on that board/);
  });

  it("names every image model that fails the library's checks, and keeps the product's check apart from usable edits", () => {
    const img = {
      ...f,
      imageChecks: { passed: 3, of: 27 },
      imageChecksBy: [{ label: "Sun", passed: 27, of: 27 }, { label: "Old", passed: 3, of: 27 }, { label: "Flare", passed: 26, of: 27 }],
      edits: [
        { label: "Flare", flagged: 12, edits: 18, stateRefused: 3, usable: { mean: 1, n: 18 } },
        { label: "Sun", flagged: 7, edits: 18, stateRefused: 0, usable: { mean: 17 / 18, n: 18 } },
      ],
    };
    const text = findingsText(img).join("\n");
    expect(text).toMatch(/The art library's own checks pass every sheet by Sun; 26 of 27 sheets by Flare; and 3 of 27 sheets by Old\./);
    expect(text).toMatch(/Flare 18 of 18 and Sun 17 of 18\. The product's own check of a state picture is a separate column and is not part of that count: it refused 3 of 18 edits by Flare\./);
    expect(findingsText({ ...img, imageChecksBy: [{ label: "Sun", passed: 27, of: 27 }] }).join("\n")).toMatch(/Every ranked image model passes the art library's own checks on every sheet\./);
  });
});
