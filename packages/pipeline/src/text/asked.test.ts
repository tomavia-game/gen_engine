import { describe, expect, it } from "vitest";
import { TEXT_RULES, wholeSentences, type GameSpec } from "@gen/spec";
import { factLines } from "@gen/verify";
import { compile } from "../compile/compile";
import { decompile } from "../compile/decompile";
import { withReadPromise } from "../stages/reading";
import { withFactPromise } from "../stages/teach";
import { closeCards, openCards } from "./cards";
import { problemsOf, rowsOf } from "./editor";
import { readingLines } from "./readings";
import { refreshText } from "./stale";
import { enforcePlainText } from "./templates";
import { settleVisits } from "./visits";
import { settleWhole, spareSlots } from "./whole";
import { bundle } from "./written.testkit";

const STYLE = { voice: "plain", density: "lean", rules: TEXT_RULES } as const;
const FACTS_OUT = [
  { region: "sand_gate", fact: "The Great Pyramid of Giza was built as a tomb for a king." },
  { region: "hall_of_writing", fact: "The ancient Egyptians wrote with picture signs called hieroglyphs." },
  { region: "dark_tombs", fact: "The ancient Egyptians made mummies to keep the bodies of the dead." },
  { region: "hall_of_the_sun", fact: "Ra was the ancient Egyptian god of the sun." },
];
const LOGS = [
  "Day 212. The reactor hums at night now. Nobody on the crew sleeps well.",
  "Bolt found something soft growing in the coolant pipes. We cut it out and it grew back.",
  "The growth reached the Cargo Shaft. It moves toward heat, and toward us.",
  "We sealed the lab with Dr. Hale inside. Hale asked us to do it.",
  "The Hive Heart began as a sample we brought aboard. We named it ourselves.",
];

function taught(): GameSpec {
  const d = decompile(bundle("2026-12-23/bundles/pharaoh-tiles"));
  return compile({ ...d, brief: withFactPromise(d.brief, "Egypt"), skeleton: { ...d.skeleton, facts: FACTS_OUT }, seed: 7 }).spec;
}
function read(): GameSpec {
  const d = decompile(bundle("2026-12-23/bundles/derelict-nine"));
  return compile({ ...d, brief: withReadPromise(d.brief, "crew log"), skeleton: { ...d.skeleton, readings: [{ item: "crew_log", texts: LOGS }] }, seed: 7 }).spec;
}

function throughTheTextPass(authored: GameSpec): GameSpec {
  const s = structuredClone(authored);
  s.meta.text = { ...STYLE };
  expect(wholeSentences(s.meta.text)).toBe(true);
  spareSlots(s);
  settleVisits(s);
  openCards(s);
  settleWhole(s);
  closeCards(s);
  enforcePlainText(s);
  refreshText(s, authored);
  return s;
}

const asked = (s: GameSpec): string[] => [
  ...s.rules.flatMap((r, i) => (/^(fact|read)_/.test(r.id) ? [`rules[${i}]`] : [])),
  ...s.dialogues.flatMap((d, i) => (d.id.startsWith("read_") ? [`dialogues[${i}]`] : [])),
];
const handedToAWriter = (s: GameSpec): string[] =>
  [...rowsOf(s).map((r) => r.line.path), ...problemsOf(s).keys()].filter((p) => asked(s).some((a) => p.startsWith(a)));

describe("what the prompt asked to be taught or read, in a game of whole sentences", () => {
  it("every taught fact comes out of the text pass as it was written, and no writer is asked to change one", () => {
    const s = throughTheTextPass(taught());
    expect(Object.fromEntries(factLines(s))).toEqual(Object.fromEntries(FACTS_OUT.map((f) => [f.region, f.fact])));
    expect(handedToAWriter(s)).toEqual([]);
  });

  it("every readable text comes out of the text pass as it was written, and no writer is asked to change one", () => {
    const before = read();
    const s = throughTheTextPass(before);
    expect([...readingLines(s).values()]).toEqual([...readingLines(before).values()]);
    expect(readingLines(s).size).toBe(LOGS.length);
    expect(handedToAWriter(s)).toEqual([]);
  });
});
