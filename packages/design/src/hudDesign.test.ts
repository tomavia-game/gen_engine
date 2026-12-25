import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { HUD_MOTIF_IDS, HudDesign, type GameSpec, type HudMotif } from "@gen/spec";
import { AA_SHAPE, AA_TEXT, INK_FLOOR, contrastOf, mixHex } from "./contrast";
import { chooseHud, hudOf } from "./hud";
import { designHud, fitColours, hudDesignIssues, hudPalette, motifFor, repairHudDesign } from "./hudDesign";

const base = (name = "side_emberwake"): GameSpec => structuredClone(FIXTURES[name]!);

function about(synopsis: string, tone = "tense"): GameSpec {
  const s = base();
  return {
    ...s, meta: { ...s.meta, synopsis, tone }, brief: { ...s.brief, loop: "", fantasy: "", twist: "" },
    text: { ...s.text, goal: "" }, regions: s.regions.map((r, i) => ({ ...r, name: `Area ${i + 1}` })),
  };
}

const WORLDS: [HudMotif, string][] = [
  ["instrument", "You keep a failing submarine alive while the pressure climbs and the engine floods."],
  ["blueprint", "Four people plan to rob the vault under a bank before the museum opens."],
  ["dossier", "A detective reopens a murder case with one witness and a box of evidence."],
  ["signal", "A radio station keeps broadcasting from an abandoned satellite."],
  ["stencil", "Survivors hold a barricade against raiders after the evacuation."],
  ["ledger", "A smuggler owes a debt to the docks syndicate and trades to pay it."],
  ["carved", "A priest climbs the ruins of a temple built for an ancient god."],
  ["glass", "An android wakes up in a laboratory where dreams are tested."],
  ["poster", "Street racers carry the revolution from district to district."],
  ["thread", "A lonely walk through snow to say goodbye in silence."],
];

describe("a design from the game's own world", () => {
  it("reads the place and the story", () => {
    for (const [motif, words] of WORLDS) expect(motifFor(about(words)), words).toBe(motif);
  });

  it("follows the shape of the game when the words say nothing", () => {
    const s = about("Something happens to somebody.");
    const kase = { ...s, shape: { kind: "case", question: "Who?", suspects: [], culprit: "", hearer: "", need: 3, clues: [] } } as unknown as GameSpec;
    expect(motifFor(kase)).toBe("dossier");
  });

  it("is the same every time, does not move with a new name, and is a design the contract accepts", () => {
    for (const name of Object.keys(FIXTURES)) {
      const s = base(name);
      const d = designHud(s);
      expect(designHud(base(name))).toEqual(d);
      expect(designHud({ ...s, meta: { ...s.meta, title: "Another Name", tagline: "Other words" } })).toEqual(d);
      expect(HudDesign.safeParse(d).success).toBe(true);
      expect(hudDesignIssues(d)).toEqual([]);
    }
  });

  it("gives games of one kind different looks", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const s = about(WORLDS[0]![1]);
      const d = designHud({ ...s, meta: { ...s.meta, seed: i * 7919 } });
      seen.add([d.gauge, d.face, d.place, d.motion].join());
    }
    expect(seen.size).toBeGreaterThanOrEqual(5);
  });
});

function* colours(): Generator<{ ink: string; paper: string; accent: string }> {
  const steps = ["00", "33", "66", "99", "cc", "ff"];
  const all = steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => `#${r}${g}${b}`)));
  for (let i = 0; i < all.length; i++) yield { paper: all[i]!, ink: all[(i * 7 + 3) % all.length]!, accent: all[(i * 31 + 11) % all.length]! };
}

describe("readable by construction", () => {
  it("every colour any design can hold ends up readable on every surface", () => {
    for (const c of colours()) {
      const p = hudPalette(c);
      const at = JSON.stringify(c);
      expect(contrastOf(p.ink, p.paper), at).toBeGreaterThanOrEqual(INK_FLOOR);
      expect(contrastOf(p.accent, p.paper), at).toBeGreaterThanOrEqual(AA_SHAPE);
      expect(contrastOf(p.onAccent, p.accent), at).toBeGreaterThanOrEqual(AA_TEXT);
      for (const text of [p.ink, p.dim, p.accentText, p.good, p.warn, p.bad]) for (const paper of [p.paper, p.lift, p.sunk]) expect(contrastOf(text, paper), `${at} ${text} on ${paper}`).toBeGreaterThanOrEqual(AA_TEXT);
      for (const world of ["#000000", "#ffffff", "#808080"]) for (const text of [p.ink, p.dim, p.accentText]) expect(contrastOf(text, mixHex(world, p.paper, p.plate)), `${at} over ${world}`).toBeGreaterThanOrEqual(AA_TEXT);
    }
  });

  it("names what is wrong and mends it without changing what was right", () => {
    const good = designHud(about(WORLDS[2]![1]));
    const bad = { ...good, ink: mixHex(good.paper, good.ink, 0.2), words: { health: "Nerve", power: "$$" } };
    expect(hudDesignIssues(bad).map((i) => i.code).sort()).toEqual(["ink_contrast", "words"]);
    const fixed = repairHudDesign(bad, base());
    expect(hudDesignIssues(fixed)).toEqual([]);
    expect(fixed).toMatchObject({ motif: good.motif, gauge: good.gauge, face: good.face, place: good.place, paper: good.paper, words: { health: "Nerve" } });
    expect(repairHudDesign(good, base())).toEqual(good);
  });

  it("keeps the readable parts of a design that does not parse, and writes one when there is none", () => {
    const s = about(WORLDS[0]![1]);
    expect(repairHudDesign(undefined, s)).toEqual(designHud(s));
    expect(hudDesignIssues(undefined).map((i) => i.code)).toEqual(["missing"]);
    const half = repairHudDesign({ motif: "signal", gauge: "nonsense", ink: "red" }, s);
    expect(half.motif).toBe("signal");
    expect(hudDesignIssues(half)).toEqual([]);
  });

  it("leaves a readable colour alone", () => {
    const c = { ink: "#101010", paper: "#f4efe4", accent: "#a02818" };
    expect(fitColours(c)).toEqual(c);
  });
});

describe("the chooser can return the made kit", () => {
  it("with a design of its own, and never unasked", () => {
    const s = about(WORLDS[1]![1]);
    const hud = chooseHud(s, { kit: "made" });
    expect(hud).toMatchObject({ kit: "made", design: designHud(s) });
    expect(hudOf({ ...s, meta: { ...s.meta, hud: { kit: "made" } } }).design).toEqual(designHud(s));
    expect(chooseHud(s).kit).not.toBe("made");
  });

  it("every motif has rules", () => {
    expect(HUD_MOTIF_IDS.length).toBe(WORLDS.length);
  });
});
