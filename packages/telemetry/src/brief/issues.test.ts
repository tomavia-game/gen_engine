import { describe, expect, it } from "vitest";
import { buildBriefIndex } from "./across";
import { buildBrief } from "./brief";
import { planIssues, readMarker, type ExistingIssue } from "./issues";
import { briefMarkdown } from "./markdown";
import { catalog, stalled, traces, winner } from "./testkit";

const G = "gameaaaa0001";
function world(games: string[], bad = true) {
  const briefs = new Map(games.map((game) => {
    const brief = buildBrief({ traces: traces(bad ? [stalled(), stalled()] : [winner(), winner(), winner()], { game }), summary: null, catalog: catalog({ game }) });
    return [game, { brief, markdown: briefMarkdown(brief) }] as const;
  }));
  return { briefs, index: buildBriefIndex([...briefs.values()].map((b) => b.brief)) };
}
const BAD = world([G]);
const GOOD = world([G], false);
const plan = (w: ReturnType<typeof world>, existing: ExistingIssue[] = []) => planIssues(w.index, w.briefs, existing);

function made(state: ExistingIssue["state"], findings?: string): ExistingIssue {
  const op = plan(BAD)[0]!;
  if (op.op !== "create") throw new Error("expected a create");
  return { number: 7, state, title: op.title, body: findings === undefined ? op.body : op.body.replace(/findings:\S*/, `findings:${findings}`) };
}

describe("planIssues", () => {
  it("creates one issue for a game with a serious finding, with its marker, title and label", () => {
    const [op, ...rest] = plan(BAD);
    expect(rest).toEqual([]);
    expect(op).toMatchObject({ op: "create", game: G, title: `Play data: The Fen Letters (${G})`, label: "play-data" });
    expect(readMarker((op as { body: string }).body)).toEqual({ game: G, findings: ["quit:letters:1", "stall:letters:1"] });
  });
  it("changes nothing when the open issue already says it, whatever the line ends", () => {
    const i = made("open");
    expect(plan(BAD, [{ ...i, body: i.body.replace(/\n/g, "\r\n") }])).toEqual([]);
  });
  it("updates an open issue whose body differs", () => {
    expect(plan(BAD, [{ ...made("open"), body: `${made("open").body}\nolder` }])).toMatchObject([{ op: "update", number: 7 }]);
  });
  it("closes the open issue of a game with no serious finding any more, with one comment", () => {
    expect(plan(GOOD, [made("open")])).toMatchObject([{ op: "close", number: 7, comment: expect.stringContaining("no serious finding") }]);
    expect(plan(GOOD, [made("closed")])).toEqual([]);
  });
  it("reopens a closed issue only for a finding it did not name", () => {
    expect(plan(BAD, [made("closed")])).toEqual([]);
    expect(plan(BAD, [made("closed", "quit:letters:1")])).toMatchObject([{ op: "reopen", number: 7, comment: expect.stringContaining("`stall:letters:1`") }]);
  });
  it("leaves issues without a marker alone", () => {
    expect(plan(world([], false), [{ number: 3, state: "open", title: "x", body: "written by hand" }])).toEqual([]);
  });
  it("stops at 20 operations a run", () => {
    expect(plan(world(Array.from({ length: 30 }, (_, i) => `game${String(i).padStart(8, "0")}`)))).toHaveLength(20);
  });
});
