import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { stageLineFits } from "@gen/verify";
import { enforcePlainText, stepPhrase } from "../../text/templates";
import { compile } from "../compile";
import { decompile } from "../decompile";
import { settleCollectedAgain } from "./again";
import { settleCollectibleHunts } from "./flesh/hunt";
import { settleNights } from "./nights";

const DIR = "docs/study/2026-12-23/bundles";
const stored = (slug: string): GameSpec => parseSpec(JSON.parse(readFileSync(`${DIR}/${slug}.json`, "utf8")).spec);
const quest = (s: GameSpec, id: string) => s.quests.find((q) => q.id === id)!;
const none = () => {};

describe("a stage line says where its foes are (#76)", () => {
  it("names the place its own begin action puts them", () => {
    const s = stored("engine-nine");
    const st = quest(s, "flares_at_the_diner").stages[1]!;
    expect(st.text).toBe("Defeat the Blaze Nest in Lantern Row");
    expect(stepPhrase(s, st.objective)).toBe("Defeat the Blaze Nest at the Corner Diner");
  });
  it("keeps a line that soaks or douses", () => {
    const s = stored("engine-nine");
    const st = quest(s, "bakery_blaze").stages[1]!;
    st.text = "Soak the Blaze Nest at the Old Bakery";
    expect(stageLineFits(s, st)).toBe(true);
    enforcePlainText(s);
    expect(st.text).toBe("Soak the Blaze Nest at the Old Bakery");
  });
});

describe("an escort is a walk with a named person (#321)", () => {
  it("replaces a line that carries someone or names people who are not there", () => {
    const s = stored("engine-nine");
    enforcePlainText(s);
    expect(quest(s, "roof_at_maple_school").stages[3]!.text).toMatch(/^Take Milo to /);
    expect(quest(s, "bakery_blaze").stages[2]!.text).toMatch(/^Take Pip to /);
  });
});

describe("a hunt counts what it names (#128)", () => {
  it("hides the badges in a new game", () => {
    const s = stored("engine-nine");
    settleCollectibleHunts(s, none, true);
    expect(s.open!.explore).toMatchObject({ collectible: "brass_badges", secrets: 1 });
    expect(quest(s, "a1_brass_badge_hunt").stages[0]!.objective).toMatchObject({ type: "discover", ref: "collectible", n: 3 });
  });
  it("says hidden stashes in a compiled game, and leaves its world alone", () => {
    const s = stored("engine-nine");
    settleCollectibleHunts(s, none);
    expect(s.open!.explore).toMatchObject({ collectible: "", secrets: 0 });
    expect(quest(s, "a1_brass_badge_hunt").stages[0]!.text).toBe("Find 3 hidden stashes");
  });
  it("does not ask twice for a note the player keeps", () => {
    const s = stored("engine-nine");
    settleCollectedAgain(s, none);
    const kinds = quest(s, "pier_six_hideout").stages.map((x) => x.objective.type);
    expect(kinds).toEqual(["reach", "defeat", "deliver"]);
    expect(JSON.stringify(quest(s, "pier_six_hideout"))).not.toContain("spawn_item");
    expect(quest(s, "van_chase").stages.some((x) => x.objective.ref === "burnt_note")).toBe(true);
  });
});

describe("a part of several is asked for again", () => {
  it("keeps the third raft part", () => {
    const s = stored("palm-castaway");
    const was = JSON.stringify(s);
    settleCollectedAgain(s, none);
    expect(JSON.stringify(s)).toBe(was);
  });
});

describe("the night a stage names is a night (#198)", () => {
  it("begins the stage at nightfall, once", () => {
    const s = stored("palm-castaway");
    settleNights(s, none);
    const st = quest(s, "roof_before_dark").stages[2]!;
    expect(st.begin?.map((a) => [a.do, a.n])).toEqual([["spawn_enemy", 4], ["set_time", 20]]);
    const again = JSON.stringify(s);
    settleNights(s, none);
    expect(JSON.stringify(s)).toBe(again);
  });
  it("leaves a survive stage that names no night", () => {
    const s = stored("palm-castaway");
    const st = quest(s, "roof_before_dark").stages[2]!;
    st.text = "Survive the crabs for 40 seconds";
    const was = JSON.stringify(s);
    settleNights(s, none);
    expect(JSON.stringify(s)).toBe(was);
  });
});

describe("a line offers only what counts (#50)", () => {
  it("drops the second choice the stage does not accept", () => {
    const s = stored("palm-castaway");
    enforcePlainText(s);
    expect(quest(s, "supper_at_tamos_hut").stages[3]!.text).not.toMatch(/ or /);
  });
});

it("a compiled game settles once and then stays", () => {
  for (const f of readdirSync(DIR).filter((x) => x.endsWith(".json") && existsSync(`${DIR}/${x}`))) {
    const src = stored(f.slice(0, -5));
    if (!src.open) continue;
    const one = compile({ ...decompile(src), seed: 7 }).spec;
    const two = compile({ ...decompile(one), seed: 7 }).spec;
    const byId = (g: GameSpec) => Object.fromEntries(g.quests.map((q) => [q.id, q]));
    expect(byId(two), f).toEqual(byId(one));
  }
}, 60000);
