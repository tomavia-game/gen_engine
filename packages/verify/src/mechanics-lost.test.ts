/**
 * "The game is lost when X falls" in a game where nothing can end on X (round B: the third version of
 * Straw Sentinel, an edit that wrote the rule into the text and gave the game only a defend stage). The
 * bundle is the published one, docs/study/2026-12-14-b/data/pumpkin-watch/bundle-v3.json.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { mechanicPromiseHits } from "./mechanics";

const data = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "docs", "study", "2026-12-14-b", "data");
const bundle = (slug: string, file: string): GameSpec => parseSpec(JSON.parse(readFileSync(join(data, slug, `${file}.json`), "utf8")).spec);
const lost = (s: GameSpec) => mechanicPromiseHits(s).filter((h) => h.kind === "guard" && /says the game is lost/.test(h.why));

describe("a game said to be lost on something nothing can end it on", () => {
  it("flags the edit's promise as certain: the intro and the quest description", () => {
    const h = lost(bundle("pumpkin-watch", "bundle-v3"));
    expect(h.map((x) => [x.path, x.sentence, x.certain])).toEqual([
      ["quests[1].desc", "If every pumpkin is smashed, the night is lost.", true],
      ["text.intro[2]", "If all the pumpkins are smashed, you lose.", true],
    ]);
  });

  it("is quiet on the two versions before the edit, on the other edited games and on every fixture", () => {
    for (const [slug, file] of [["pumpkin-watch", "bundle"], ["pumpkin-watch", "bundle-v2"], ["clockwork-mouse", "bundle"], ["clockwork-mouse", "bundle-v2"], ["clockwork-mouse", "bundle-v3"], ["cannery-row", "bundle"], ["cannery-row", "bundle-v2"]] as const) {
      expect(lost(bundle(slug, file)), `${slug} ${file}`).toEqual([]);
    }
    for (const s of [...Object.values(FIXTURES), ...Object.values(OPEN_FIXTURES)]) expect(lost(parseSpec(s))).toEqual([]);
  });

  it("is quiet when a rule of the game can make the player lose", () => {
    const s = bundle("pumpkin-watch", "bundle-v3");
    s.rules[0]!.do.push({ ...s.rules[0]!.do[0]!, do: "lose" } as never);
    expect(lost(s)).toEqual([]);
  });

  it("does not read a place's name, a question, a denial or an order to guard as the promise", () => {
    const s = bundle("pumpkin-watch", "bundle-v3");
    const say = (line: string) => {
      const c = structuredClone(s);
      c.text.intro[2] = line;
      c.quests[1]!.desc = "Defend the Garden Pumpkins.";
      return lost(c).map((x) => x.sentence);
    };
    expect(say("If you fall in the Pumpkin Patch, the night is lost.")).toEqual([]);
    expect(say("If the pumpkins are smashed, do you lose?")).toEqual([]);
    expect(say("You do not lose if a pumpkin is smashed.")).toEqual([]);
    expect(say("Guard the Garden Pumpkins and keep the beetles off them.")).toEqual([]);
    expect(say("You lose a heart when a beetle bursts.")).toEqual([]);
    // The promise itself, in other words.
    expect(say("Game over if the Garden Pumpkins fall.")).toEqual(["Game over if the Garden Pumpkins fall."]);
  });

  it("keeps a true line about a mission's defend stage in an open world: the mission can be lost there", () => {
    const s = parseSpec(OPEN_FIXTURES.open_saltmarrow!);
    const q = s.quests.find((x) => x.mission)!;
    const region = s.regions[0]!;
    s.objects.push({ ...structuredClone(s.objects[0]!), id: "depot_gate", type: "pylon", name: "Depot", region: region.id } as never);
    q.stages[0]!.objective = { type: "defend", ref: "depot_gate", to: "", n: 60 };
    q.stages[0]!.fail = [{ kind: s.quests.flatMap((x) => x.stages).flatMap((st) => st.fail ?? [])[0]?.kind ?? "timeout", ref: "", n: 0 }] as never;
    for (const line of ["If the Depot falls, the mission is lost.", "If the Depot falls, you lose.", "Hold the Depot or the job is over."]) {
      const c = structuredClone(s);
      c.quests.find((x) => x.id === q.id)!.desc = line;
      expect(lost(parseSpec(c)), line).toEqual([]);
    }
  });

  it("does not read a mission or a stage said to be lost as the game, even about an undefended thing", () => {
    const s = bundle("pumpkin-watch", "bundle-v3");
    s.text.intro[2] = "If all the pumpkins are smashed, the mission is lost.";
    s.quests[1]!.desc = "Defend the Garden Pumpkins.";
    expect(lost(s)).toEqual([]);
  });
});
