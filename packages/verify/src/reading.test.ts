import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { DT, NO_INPUT, parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { evaluateChecklist } from "./checklist";
import { isReadRule, namesReadable, readRuleId, readings } from "./reading";

const root = fileURLToPath(new URL("../../../docs/study/", import.meta.url));
const load = (p: string): GameSpec => parseSpec(JSON.parse(readFileSync(p, "utf8")).spec);
const TEXTS = ["The reactor hums at night and nobody sleeps.", "We cut the growth out and it grew back by morning.", "It moves toward heat and we are the warmest thing here.", "We sealed the lab with one of us still inside.", "We named it ourselves when we brought it aboard."];

function derelict(texts: string[] = []): GameSpec {
  const s = load(`${root}2026-12-23/bundles/derelict-nine.json`);
  s.brief.checklist = [{ id: "c", text: "Logs.", check: "text_per_item", ref: "crew log", n: 0 }];
  texts.forEach((text, i) => {
    const id = readRuleId("crew_log", i + 1);
    s.rules.push({ id, on: "item_collected", ref: "crew_log", n: 0, if: [{ test: "has_item", ref: "crew_log", op: "ge", n: i + 1 }], do: [{ do: "start_dialogue", ref: id, n: 0, at: "", text: "" }], once: true });
    s.dialogues.push({ id, starts: [{ node: "text", if: [] }], nodes: [{ id: "text", who: "narrator", text, emote: "neutral", next: "end", choices: [], do: [] }] });
  });
  return s;
}
const pass = (s: GameSpec) => evaluateChecklist(s)[0]!.pass;

describe("text_per_item: a thing that is read has words (#336)", () => {
  it("the stored station game fails it, five texts pass it, four or a repeat do not", () => {
    expect(pass(derelict())).toBe(false);
    expect(pass(derelict(TEXTS))).toBe(true);
    expect(readings(derelict(TEXTS.slice(0, 4))).unread).toEqual([{ name: "Crew Log", missing: 1, of: 5 }]);
    expect(pass(derelict([...TEXTS.slice(0, 4), TEXTS[0]!]))).toBe(false);
  });

  it("one line shown for every copy is one text", () => {
    const s = derelict();
    s.rules.push({ id: "log_toast", on: "item_collected", ref: "crew_log", n: 0, if: [], do: [{ do: "toast", ref: "", n: 0, at: "", text: TEXTS[0]! }], once: false });
    expect(readings(s).unread).toEqual([{ name: "Crew Log", missing: 4, of: 5 }]);
  });

  it("signs named for the thing count, and a game with none has none", () => {
    const s = derelict();
    s.items = s.items.filter((i) => i.id !== "crew_log");
    expect(readings(s)).toEqual({ found: 0, unread: [] });
    expect(pass(s)).toBe(false);
    s.objects.push({ ...s.objects.find((o) => o.type === "sign")!, id: "log_a", name: "Captain's Log", text: TEXTS[1]! });
    expect(pass(s)).toBe(true);
  });

  it("the simulation shows each text once, in the order the copies are found", () => {
    const s = derelict(TEXTS);
    [14, 16, 18].forEach((n, i) => s.rules.push({ id: `give_${i}`, on: "at_time", ref: "", n, if: [], do: [{ do: "give_item", ref: "crew_log", n: 1, at: "", text: "" }], once: true }));
    expect(s.rules.filter((r) => isReadRule(s, r))).toHaveLength(5);
    const sim = createSim({ spec: s, world: buildWorld(s, 7), seed: 1, autostart: true });
    const said: string[] = [];
    for (let i = 0; i < 24 / DT; i++) {
      const d = sim.state.dialogue;
      if (d?.id.startsWith("read_") && said.at(-1) !== d.text) said.push(d.text);
      sim.step(d ? { ...NO_INPUT, ui: { type: "dialogue_advance" } } : NO_INPUT);
    }
    expect(said).toEqual(TEXTS.slice(0, 3));
  });

  it.each([["Crew Log", "crew log", true], ["Captain's Logbook", "log", true], ["Torn Pages", "diary", true], ["Prologue Key", "log", false], ["Notebook", "note", false]])("%s for %s: %s", (name, thing, is) => expect(namesReadable(name as string, thing as string)).toBe(is));

  it("no fixture and no stored study game holds the check", () => {
    const bundles = readdirSync(root).filter((d) => existsSync(`${root}${d}/bundles`)).flatMap((d) => readdirSync(`${root}${d}/bundles`).filter((f) => f.endsWith(".json")).map((f) => load(`${root}${d}/bundles/${f}`)));
    expect(bundles.length).toBeGreaterThan(5);
    for (const s of [...bundles, ...(Object.values(FIXTURES) as GameSpec[])]) expect(s.brief.checklist.some((c) => c.check === "text_per_item")).toBe(false);
  });
});
