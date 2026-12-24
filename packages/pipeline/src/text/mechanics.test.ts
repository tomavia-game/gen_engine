/**
 * #50: the text pass makes mechanic promises true or drops them (text/mechanics.ts, run by refreshText),
 * for certain hits of the detectors switched on only. Spec in, spec out, no model: the six shipped specs of
 * the 2026-12-14 playthrough study (../testing/study/<slug>.spec.json, the `spec` of
 * docs/study/2026-12-14/data/<slug>/bundle.json on the study branch), the four fixtures, and the
 * review's sentences (findings 1 to 12) on the Saltmarrow fixture.
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readdirSync, readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { mechanicPromiseHits, readableText, type MechanicHit, type MechanicKind } from "@gen/verify";
import { fallback, refreshText } from "./stale";
import { MECHANIC_KINDS, MECHANIC_REPAIR, MECHANIC_REPAIR_ON, loseLead, repairMechanicPromises, shippedWorld } from "./mechanics";

const study = (slug: string): GameSpec => parseSpec(JSON.parse(readFileSync(new URL(`../testing/study/${slug}.spec.json`, import.meta.url), "utf8")));
const hits = (s: GameSpec) => mechanicPromiseHits(s, shippedWorld(s));
const texts = (s: GameSpec) => Object.fromEntries(readableText(s).map((t) => [t.path, t.text]));
const ALL: ReadonlySet<MechanicKind> = new Set(MECHANIC_KINDS);

/** The text pass as finishResult runs it: the shipped spec against itself as authored. */
function passOn(s: GameSpec) {
  const before = hits(s);
  const res = refreshText(s, structuredClone(s));
  return { s, before, after: hits(s), res };
}
const pass = (slug: string) => passOn(study(slug));

type Raw = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
function salt(edit: (s: Raw) => void = () => {}): GameSpec {
  const s = structuredClone(FIXTURES.open_saltmarrow!) as unknown as Raw;
  edit(s);
  return parseSpec(s);
}
const marrowNode = (s: Raw) => s.dialogues.find((d: Raw) => d.id === "marrow_talk").nodes[0];
const addItem = (s: Raw, id: string, name: string, kind: string, desc = "") => s.items.push({ id, name, kind, desc, look: structuredClone(s.items[0].look) });

const DEFAULT = () => new Set<MechanicKind>(MECHANIC_REPAIR_ON);

describe("the repair acts only for the detectors switched on", () => {
  it("by default exactly the detectors an independent reader found without a false hit or a bad repair may repair", () => {
    expect([...MECHANIC_REPAIR.kinds].sort()).toEqual([...MECHANIC_REPAIR_ON].sort());
    expect(MECHANIC_REPAIR_ON).toEqual(expect.arrayContaining(["ability", "buy", "kill", "set", "dead", "absent", "enemy"]));
    for (const off of ["gift", "source", "guard", "effect"]) expect(MECHANIC_REPAIR_ON).not.toContain(off);
  });

  it("by default the hits of every other detector stay warnings and their text is left alone, string by string", () => {
    const on = new Set<string>(MECHANIC_REPAIR_ON);
    for (const slug of ["cannery-row", "drowned-archive", "pumpkin-watch"]) {
      const s = study(slug);
      const dflt = structuredClone(s);
      refreshText(dflt, structuredClone(s));
      const none = structuredClone(s);
      MECHANIC_REPAIR.kinds = new Set();
      try { refreshText(none, structuredClone(s)); } finally { MECHANIC_REPAIR.kinds = DEFAULT(); }
      const all = structuredClone(s);
      MECHANIC_REPAIR.kinds = ALL;
      try { refreshText(all, structuredClone(s)); } finally { MECHANIC_REPAIR.kinds = DEFAULT(); }
      const key = (h: MechanicHit) => `${h.kind}|${h.path}|${h.sentence}`;
      // With nothing on, this file's repair removes no hit; the one kind another pass mends is a pickup said to give
      // experience (`text.xp_promise` in templates.ts, stream L's).
      const leftNone = new Set(hits(none).map(key));
      expect(hits(s).filter((h) => !leftNone.has(key(h))).map((h) => h.kind).filter((k) => k !== "effect"), slug).toEqual([]);
      // By default the only hits that go beyond those are of the three detectors switched on, and only certain ones.
      const leftDflt = new Set(hits(dflt).map(key));
      const gone = hits(none).filter((h) => !leftDflt.has(key(h)));
      expect(gone.filter((h) => !on.has(h.kind) || !h.certain).map(key), slug).toEqual([]);
      // Every string that differs between the default pass and the pass with nothing on is at the path of such a hit.
      const paths = new Set(hits(s).filter((h) => on.has(h.kind) && h.certain).map((h) => h.path));
      const a = texts(dflt), b = texts(none);
      expect(Object.keys(a).filter((k) => a[k] !== b[k] && !paths.has(k)), slug).toEqual([]);
      expect(texts(none), slug).not.toEqual(texts(all));
    }
  });
});

describe("the text pass keeps mechanic promises (#50), every detector switched on", () => {
  beforeAll(() => { MECHANIC_REPAIR.kinds = ALL; });
  afterAll(() => { MECHANIC_REPAIR.kinds = DEFAULT(); });

  it.each(["ringside-couriers", "cannery-row", "sky-shepherd", "drowned-archive", "pumpkin-watch"])("%s: certain hits before, none after; the uncertain ones stay as warnings", (slug) => {
    const { before, after, res } = pass(slug);
    expect(before.filter((h) => h.certain).length).toBeGreaterThan(0);
    expect(after.filter((h) => h.certain).map((h) => `${h.kind} ${h.path}: ${h.sentence}`)).toEqual([]);
    const maybe = before.filter((h) => !h.certain).map((h) => `${h.path}\u0000${h.sentence}`);
    expect(after.map((h) => `${h.path}\u0000${h.sentence}`)).toEqual(expect.arrayContaining(maybe));
    expect(res.left.filter((i) => i.code === "text.promise_unkept").length).toBeGreaterThanOrEqual(maybe.length);
  });

  it("hotel-heron: the enemies one built world does not place are warnings; nothing is rewritten", () => {
    const s = study("hotel-heron");
    const was = texts(s);
    const { before, after } = passOn(s);
    const enemies = (hs: MechanicHit[]) => hs.filter((h) => h.kind === "enemy");
    expect(enemies(before).length).toBeGreaterThan(0);
    expect(enemies(after).length).toBe(enemies(before).length);
    expect(s.regions[1]!.intro).toBe(was["regions[1].intro"]);
    // The Snow Globes' promised "bonus line at the end" (nothing reads them) is a certain effect hit and goes.
    const others = (hs: MechanicHit[]) => hs.filter((h) => h.kind !== "gate");
    expect(others(before).length - others(after).length).toBe(1);
    expect(others(before).find((h) => !after.some((a) => a.path === h.path && a.sentence === h.sentence))!.sentence).toMatch(/Snow Globes/);
  });

  it("rewrites from what the spec knows: the real source, and drops the sentence after a hand-over that spoke of it (logged)", () => {
    const { s: da, res } = pass("drowned-archive");
    expect(da.items.find((i) => i.id === "book_shield")!.desc).toBe("Lets you block Ink Shots. Find it in a chest in Upper Stacks.");
    expect(da.items.find((i) => i.id === "vault_key")!.desc).toBe("Find it in a chest in Ink Vault.");
    // Pell's gift goes, with the sentence that spoke of the shield; the step stays. Finding 10: the second drop is in the log.
    expect(da.dialogues[2]!.nodes[0]!.text).toBe("Thank you, Miss Ada! Now talk to Ivo at Ivo's Raft in the Drowned Stacks.");
    expect(res.rewrites).toContain(`dialogues[2].nodes[0].text: dropped "It blocks Ink Shots and opens the way down." with the sentence before it`);
    // Ivo's "Take this Cork Vest so you can swim there" is not certain: it stays.
    expect(da.dialogues[3]!.nodes[0]!.text).toMatch(/Take this Cork Vest so you can swim there\./);
    const rc = pass("ringside-couriers").s;
    // Doc Ilsa's mission does give a Dart Pistol: her line stays.
    expect(rc.items.find((i) => i.id === "dart_pistol")!.desc).toMatch(/Doc Ilsa gives it to you/);
  });

  it("cuts the false clause and keeps the rest: the sneak skill, Lou Gatto once he is no faction's; leaves the uncertain buy and climb", () => {
    const was = study("cannery-row");
    const cr = pass("cannery-row").s;
    // Lou Gatto belongs to a faction of an open world: a fight with him may be real, so the line stays.
    expect(cr.quests[10]!.desc).toBe(was.quests[10]!.desc);
    const lone = study("cannery-row");
    delete lone.npcs.find((n) => n.id === "lou_gatto")!.faction;
    expect(passOn(lone).s.quests[10]!.desc).toBe("Climb the Smokestack Ladder in the Tar Yards to take the Cannery Key. The key opens the Krall Cannery.");
    expect(cr.quests[8]!.desc).not.toMatch(/sneak skill/);
    expect(cr.quests[8]!.desc).toMatch(/^Sneak past the Yard Watchmen/);
    // The Drum Machine Gun is also sold: "buy" may be true, so the mission text stays.
    expect(cr.quests[2]!.desc).toBe(was.quests[2]!.desc);
    const sky = pass("sky-shepherd").s;
    expect(sky.quests[9]!.desc).toBe(study("sky-shepherd").quests[9]!.desc);
    expect(sky.items.filter((i) => /campfire/i.test(i.desc))).toEqual([]);
  });

  it("the lose text says where the engine shows it, not who knocked the player down; the goal loses its guard clause (pumpkin-watch)", () => {
    const { s } = pass("pumpkin-watch");
    expect(loseLead(s)).toBe("You fell in Pumpkin Field.");
    expect(s.lose.text).toBe("You fell in Pumpkin Field. Stay near the pumpkins and dodge the Stag's charges inside the crowd.");
    expect(s.text.goal).toBe("Defeat the Thiadoth Vetreir Stag in Pumpkin Field.");
    // A loss told as a story ("If the Lantern Pumpkins go out, the field goes dark") is not certain: it stays.
    expect(s.text.intro.some((l) => /Lantern Pumpkins go out/.test(l))).toBe(true);
    expect(s.items.find((i) => i.id === "moon_seed")!.desc).not.toMatch(/level bar/);
  });

  it("is idempotent", () => {
    const { s } = pass("pumpkin-watch");
    const again = structuredClone(s);
    refreshText(again, structuredClone(again));
    expect(again).toEqual(s);
  });

  it("finding 12: on the four fixtures (default-path games), refreshText with every detector on ships the same text as with none, string by string", () => {
    for (const [name, raw] of Object.entries(FIXTURES)) {
      const on = parseSpec(raw);
      refreshText(on, parseSpec(raw));
      const off = parseSpec(raw);
      MECHANIC_REPAIR.kinds = new Set();
      try { refreshText(off, parseSpec(raw)); } finally { MECHANIC_REPAIR.kinds = ALL; }
      expect(texts(on), name).toEqual(texts(off));
      // The repair alone, on the fixture as stored: no rewrite, every string as it was.
      const alone = parseSpec(raw);
      expect(repairMechanicPromises(alone, fallback, shippedWorld(alone), ALL).rewrites, name).toEqual([]);
      expect(texts(alone), name).toEqual(texts(parseSpec(raw)));
    }
  });
});

describe("the review's sentences through the repair (findings 1, 2, 5, 9, 10; conditions a and d)", () => {
  beforeAll(() => { MECHANIC_REPAIR.kinds = ALL; });
  afterAll(() => { MECHANIC_REPAIR.kinds = DEFAULT(); });

  it("1 and 2: stealth and escape orders are kept word for word", () => {
    const s = salt((x) => {
      x.quests[0].desc = "Vera needs the ledger back. When you get to the docks, climb the crane and take it. Then drive home.";
      x.quests[1].desc = "Bring the crate to Rook. If you get spotted, sprint for the gate.";
      x.text.hints[0].text = "If you get cornered, sprint out of the alley.";
    });
    const was = texts(s);
    refreshText(s, structuredClone(s));
    for (const p of ["quests[0].desc", "quests[1].desc", "text.hints[0].text"]) expect(texts(s)[p], p).toBe(was[p]);
  });

  it("a: a certain hit in a required text with no rebuild keeps the original and stays a warning", () => {
    const s = salt((x) => { x.text.hints[0].text = "You get the sprint skill."; });
    expect(hits(s).map((h) => [h.path, h.certain])).toEqual([["text.hints[0].text", true]]);
    const res = refreshText(s, structuredClone(s));
    expect(s.text.hints[0]!.text).toBe("You get the sprint skill.");
    expect(res.left.filter((i) => i.code === "text.promise_unkept" && i.path === "text.hints[0].text").length).toBe(1);
  });

  it("a: the only instruction in a text is never removed, even when a certain hit is in it", () => {
    const s = salt((x) => { marrowNode(x).text = "Kill Vesper Kade in the Penthouse."; delete x.npcs.find((n: Raw) => n.id === "vesper_kade").faction; });
    expect(hits(s).filter((h) => h.certain).map((h) => h.kind)).toEqual(["kill"]);
    const { actions } = repairMechanicPromises(s, fallback, undefined, ALL);
    expect(s.dialogues.find((d) => d.id === "marrow_talk")!.nodes[0]!.text).toBe("Kill Vesper Kade in the Penthouse.");
    expect(actions.map((a) => [a.action, a.detail])).toEqual([["keep", "the only instruction in the text"]]);
  });

  it("d: a change the text check rejects is taken back, and the hit stays a warning", () => {
    const s = salt((x) => { addItem(x, "moon_key", "Moon Key", "key"); marrowNode(x).text = "Take this Moon Key."; });
    // A rebuild that trails off: the plain-text check calls it filler.
    const { rewrites, actions } = repairMechanicPromises(s, () => "Well...", undefined, ALL);
    expect(rewrites).toEqual([]);
    expect(s.dialogues.find((d) => d.id === "marrow_talk")!.nodes[0]!.text).toBe("Take this Moon Key.");
    expect(actions).toEqual([expect.objectContaining({ kind: "gift", action: "keep", detail: "taken back: the change raised text.filler_line" })]);
    // With the real rebuild the line goes and Marrow says what he is for.
    const ok = salt((x) => { addItem(x, "moon_key", "Moon Key", "key"); marrowNode(x).text = "Take this Moon Key."; });
    repairMechanicPromises(ok, fallback, undefined, ALL);
    expect(ok.dialogues.find((d) => d.id === "marrow_talk")!.nodes[0]!.text).not.toMatch(/Moon Key/);
  });

  it("5: two false hand-overs of a start item become one \"You start with it.\"", () => {
    const s = salt((x) => {
      addItem(x, "brass_token", "Brass Token", "collectible", "Rook gives it to you. A gift from Dix.");
      x.player.items.push({ item: "brass_token", n: 1 });
    });
    refreshText(s, structuredClone(s));
    expect(s.items.find((i) => i.id === "brass_token")!.desc).toBe("You start with it.");
  });

  it("10: after a dropped hand-over, a following \"It ...\" order stays", () => {
    const s = salt((x) => {
      addItem(x, "moon_key", "Moon Key", "key");
      marrowNode(x).text = `${marrowNode(x).text} Take this Moon Key. It opens the Cinder Gate, so go there next.`;
    });
    refreshText(s, structuredClone(s));
    const t = s.dialogues.find((d) => d.id === "marrow_talk")!.nodes[0]!.text;
    expect(t).not.toMatch(/Take this Moon Key/);
    expect(t).toMatch(/It opens the Cinder Gate, so go there next\.$/);
  });
});

describe("a reward promised for a set of an item nothing reads (round C), repaired", () => {
  const data = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..", "docs", "study", "2026-12-16", "data");
  const bundle = (slug: string): GameSpec => parseSpec(JSON.parse(readFileSync(join(data, slug, "bundle.json"), "utf8")).spec);
  const withSet = (s: GameSpec) => {
    const out = structuredClone(s);
    const was = MECHANIC_REPAIR.kinds;
    MECHANIC_REPAIR.kinds = new Set<MechanicKind>(["set"]);
    try { refreshText(out, structuredClone(s)); } finally { MECHANIC_REPAIR.kinds = was; }
    return out;
  };
  const desc = (s: GameSpec, name: string) => s.items.find((i) => i.name === name)!.desc;

  it("the false sentence goes and the rest of the text stays", () => {
    const k = bundle("kitchen-titans");
    expect(desc(k, "Recipe Card")).toMatch(/Odd trades the set/);
    expect(desc(withSet(k), "Recipe Card")).toBe("Collectible.");
    expect(desc(withSet(bundle("tide-knight")), "Tide Star")).toBe("Some hide behind shell paths.");
  });

  it("a text that was only the promise is rebuilt from what the item does, never left empty", () => {
    const o = withSet(bundle("oasis-keepers"));
    expect(desc(o, "Sun Shard")).toBe("The Sun Shard counts toward your collection. Enemies drop it.");
    expect(hits(o).filter((h) => h.kind === "set")).toEqual([]);
  });
});

describe("a choice whose promised result nothing pays (round C), repaired by default", () => {
  const smokeDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "smoke-results");
  const isle = (): GameSpec => {
    const d = join(smokeDir, "flesh-c");
    const f = readdirSync(d).find((x) => x.startsWith("a_survival_game_on_a_frozen_island") && x.endsWith(".json"))!;
    return parseSpec(JSON.parse(readFileSync(join(d, f), "utf8")).spec);
  };

  it("the bracket in the choice's label is cut and the reply keeps what is true", () => {
    const s = isle();
    const out = structuredClone(s);
    refreshText(out, structuredClone(s));
    const all = (x: GameSpec) => x.dialogues.flatMap((d) => d.nodes.flatMap((n) => [n.text, ...n.choices.map((c) => c.text)]));
    expect(all(s)).toContain("Ask her to fight beside you (she heals you in the Vault)");
    expect(all(out)).toContain("Ask her to fight beside you.");
    expect(all(out).join(" ")).not.toMatch(/I will heal you in the Vault/);
    expect(all(out)).toContain("Stay close, Rook.");
  });
});

describe("a name the game does not hold (round C), repaired by default", () => {
  const read = (...p: string[]): GameSpec => parseSpec(JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), ...p), "utf8")).spec);
  const pass = (s: GameSpec) => { const out = structuredClone(s); refreshText(out, structuredClone(s)); return out; };
  const desc = (s: GameSpec, name: string) => s.items.find((i) => i.name === name)!.desc;

  it("the camel that was cut is no longer promised; the true sentence stays", () => {
    const o = read("..", "..", "..", "..", "docs", "study", "2026-12-16", "data", "oasis-keepers", "bundle.json");
    expect(desc(o, "Melon")).toMatch(/Tub the camel/);
    expect(desc(pass(o), "Melon")).toBe("Restores health when eaten.");
  });

  it("no text of a game cut to one room still names its cut places and shopkeeper", () => {
    const d = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "smoke-results", "reliability-a");
    const f = readdirSync(d).find((x) => x.startsWith("a_paper_boat_saves") && x.endsWith(".json"))!;
    const s = parseSpec(JSON.parse(readFileSync(join(d, f), "utf8")).spec);
    const items = (x: GameSpec) => x.items.map((i) => i.desc).join(" ");
    expect(items(s)).toMatch(/Map Tower/);
    const after = items(pass(s));
    expect(after).not.toMatch(/Map Tower|Drowned Stacks|Old Quill/);
    expect(after).toMatch(/Lets you double jump\./);
    expect(pass(s).items.every((i) => i.desc.trim().length > 0)).toBe(true);
  });
});
