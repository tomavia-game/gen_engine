/**
 * "Pearls in the Snow" version 2 (#288): the published edit, where a stand at the Long Table passed the
 * accusation's step, the owner offered four wrong names for ever and the page with the right name could not be
 * reached. The stored game is brought through the model-free mend (stages/repair.ts accusationFix, a stored
 * settle), the way an edit and a re-verify by name bring it.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { accusationFaults, runStatic, verify } from "@gen/verify";
import { accusationFix, KNOWN_IN_STORED } from "../stages/repair";
import { settleStored } from "../revise/settle";
import { SEAL_LINE, sealAccusation } from "./adopt";

const stored = (f: string): GameSpec => parseSpec(JSON.parse(readFileSync(path.join(__dirname, "../../../../docs/study/2026-12-17/data/hotel-heron", f), "utf8")).spec);
const errors = (spec: GameSpec) => runStatic(spec).issues.filter((i) => i.severity === "error" && !i.fixed).map((i) => i.code);
const question = (s: GameSpec) => s.dialogues.find((d) => d.id === "odile_dialogue")!.nodes.filter((n) => /^accuse(_\d+)?$/.test(n.id));

describe("the published edit of round D's mystery, mended", () => {
  it("as stored it is refused: the stand, the lost page", () => {
    expect([...new Set(errors(stored("bundle-v2.json")))].sort()).toEqual(["accusation.bypass", "accusation.pages"]);
  });

  it("the mend: six names in two linked pages, only Nell Ashby passes the step, the stand is gone", () => {
    const r = accusationFix.apply(stored("bundle-v2.json"));
    expect(r.changes).toContain(SEAL_LINE);
    const pages = question(r.spec);
    expect(pages.map((n) => n.id)).toEqual(["accuse", "accuse_2"]);
    expect(pages.map((n) => n.choices.find((c) => c.text === "Someone else")?.next)).toEqual(["accuse_2", "accuse"]);
    expect(pages[1]!.text).toBe(pages[0]!.text);
    const names = pages.flatMap((n) => n.choices).filter((c) => c.text.startsWith("Accuse "));
    expect(names.map((c) => c.text).sort()).toEqual(["Accuse Colonel Brask", "Accuse Dr. Ormond", "Accuse Felix Dunn", "Accuse Lady Marrow", "Accuse Nell Ashby", "Accuse Vela Hart"]);
    expect(names.filter((c) => c.do.some((a) => a.do === "set_flag" && a.ref === "accused_nell")).map((c) => c.text)).toEqual(["Accuse Nell Ashby"]);
    expect(names.filter((c) => c.do.some((a) => a.do === "lose")).length).toBe(5);
    expect(r.spec.objects.some((o) => o.id === "accuse_switch" || o.flag === "accused_nell")).toBe(false);
    expect(errors(r.spec)).toEqual([]);
    expect(accusationFaults(r.spec)).toEqual([]);
    // Mended twice it does not change again.
    expect(accusationFix.apply(r.spec).changes).toEqual([]);
  });

  it("nothing but the conversation can pass the step: without the right name's flag the game cannot be won", () => {
    const s: GameSpec = JSON.parse(JSON.stringify(accusationFix.apply(stored("bundle-v2.json")).spec));
    for (const n of question(s)) for (const c of n.choices) c.do = c.do.filter((a) => !(a.do === "set_flag" && a.ref === "accused_nell"));
    const found = errors(parseSpec(s));
    expect(found).toContain("quest.choice_flag_unset");
    expect(found).toContain("win.unreachable");
  });

  it("every playtest of the mended game wins on its seed", async () => {
    const spec = accusationFix.apply(stored("bundle-v2.json")).spec;
    const { report } = await verify(spec, { seeds: [spec.meta.seed], noBalance: true });
    expect(report.playtests.length).toBeGreaterThan(0);
    expect(report.playtests.map((p) => p.outcome)).toEqual(report.playtests.map(() => "won"));
    expect(report.issues.filter((i) => i.severity === "error" && !i.fixed).map((i) => i.code)).toEqual([]);
  }, 120_000);

  it("an edit starts from the mended game: the stored settle names both codes and gives the creator's line", async () => {
    expect(KNOWN_IN_STORED.has("accusation.bypass") && KNOWN_IN_STORED.has("accusation.pages")).toBe(true);
    const st = await settleStored(stored("bundle-v2.json"));
    expect(st.codes).toEqual(["accusation.bypass"]);
    expect(st.lines).toEqual([SEAL_LINE]);
    expect(accusationFaults(st.spec)).toEqual([]);
    expect(st.paths.some((p) => p.startsWith("objects{accuse_switch}"))).toBe(true);
  }, 60_000);

  it("version 1 (no accusation step) and a sound game are left alone", async () => {
    const v1 = stored("bundle.json");
    expect(sealAccusation(JSON.parse(JSON.stringify(v1)))).toEqual([]);
    expect((await settleStored(v1)).spec).toBe(v1);
  }, 60_000);
});
