/**
 * The direct path (revise/direct.ts): balance, text and look revisions edit the published spec
 * itself. Everything outside the touched fields stays byte-identical, also on games made by
 * older engine code whose rebuild drifts (two stored real games), and the change list says
 * only what the creator asked for.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { collectText } from "@gen/verify";
import { describe, expect, it, vi } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { parseSpec, type GameSpec } from "@gen/spec";
import { runRevisionDetailed } from "./run";
import { applyRenames, concernedLines } from "./direct";
import { ART_PATH, diffPaths, offeredLines, reviseSetup, settle, triageOut, type EditAnswer } from "./testkit";
import { allNeeds } from "../assets/offline";
import { pathForKey } from "../text/keys";
import { checkBossFight, type CheckBossFight } from "./confirm";

vi.setConfig({ testTimeout: 240_000 });

const ember = FIXTURES.side_emberwake!;
const vale = FIXTURES.open_sundered_vale!;
const stored = (f: string): GameSpec => parseSpec(JSON.parse(readFileSync(path.join(__dirname, "../../smoke-results/reliability-c", `${f}.json`), "utf8")).spec);
const bossRush = stored("a_boss_rush_against_the_four_seasons");
const mole = stored("a_cosy_story_adventure_about_a_mole_who_runs_a_t");

/** The fight check that does not measure (tests of the edit, not of the judgement; the judgement has its own test). */
const unmeasured: CheckBossFight = (spec) => ({ measured: false, pass: false, difficulty: spec.meta.difficulty, profile: "average" });

async function revise(spec: GameSpec, prompt: string, tri: Parameters<typeof reviseSetup>[2], edits: Record<string, EditAnswer> = {}, o: { check?: CheckBossFight } = {}) {
  const s = reviseSetup(spec, prompt, tri, edits);
  const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: o.check ?? unmeasured });
  const after = r.output.bundle?.spec;
  const paths = after ? diffPaths(spec, after).filter((p) => !ART_PATH.test(p)) : [];
  return { ...r, ...s, paths };
}

/** A text reply that rewrites the offered lines whose key passes `pick`. */
const rewrite = (pick: (key: string) => boolean, f: (text: string) => string): EditAnswer => (_cur, req) => ({
  rewrites: offeredLines(req).filter((l) => pick(l.key)).map((l) => ({ key: l.key, text: f(l.text) })),
});

const asPaths = (spec: GameSpec, keys: string[]) => keys.map((k) => pathForKey(spec, k)!);

describe("direct revisions edit the spec in place", () => {
  it("a stored older game: making the final boss easier changes only that boss, and says so once", async () => {
    const r = await revise(bossRush, "Make the final boss easier.", triageOut({ areas: ["balance"], balance: [{ target: "boss", ref: "queen_rime", direction: "easier", amount: "a_little" }] }));
    expect(r.output.outcome).toBe("published");
    expect(r.debug.path).toBe("direct");
    const i = bossRush.bosses.findIndex((b) => b.id === "queen_rime");
    expect(r.paths.length).toBeGreaterThan(0);
    expect(r.paths.filter((p) => !p.startsWith(`bosses[${i}].`))).toEqual([]);
    // The creator's change, once, then at most the playtest's own sentence for this game's players (report.human.line).
    expect(r.output.changes[0]).toBe("Queen Rime is easier to beat.");
    expect(r.output.changes.slice(1).every((l) => /^(Playtested|Checked) for /.test(l))).toBe(true);
    expect(r.output.changes.length).toBeLessThanOrEqual(2);
    expect(r.output.stats!.editCalls).toBe(0);
    // No model repair round, no rewrite call.
    expect(r.models.calls.filter((c) => c !== "revise_triage")).toEqual([]);
    expect(r.output.bundle!.balance["bias.queen_rime.hp"]).toBeLessThan(1);
  });

  it("a stored older game: a text change rewrites only the lines it concerns", async () => {
    const r = await revise(mole, "Make the shopkeeper sound grumpier and change the goal line so it mentions tea.", triageOut({ areas: ["text"], concerns: ["bramble"] }), {
      revise_text: rewrite((k) => k === "text.goal" || /^dialogues\{[^}]+\}\.nodes\{[^}]+\}\.text$/.test(k), (t) => (t.startsWith("Deliver") ? "Deliver the post round, drink your tea and use the Great Post Lamp in Old Root Hall." : `Hmph. ${t}`)),
    });
    expect(r.output.outcome).toBe("published");
    const req = r.models.requests.find((q) => q.label === "revise_text")!;
    const offered = offeredLines(req).map((l) => l.key);
    // Only Bramble's lines and the goal were offered.
    expect(offered).toContain("text.goal");
    const bramble = mole.npcs.find((n) => n.id === "bramble")!;
    expect(offered.filter((k) => k !== "text.goal").every((k) => k.includes(`{${bramble.dialogue}}`) || k.includes("{bramble}"))).toBe(true);
    const allowed = new Set(asPaths(mole, offered));
    expect(r.paths.filter((p) => !allowed.has(p))).toEqual([]);
    expect(r.output.bundle!.spec.text.goal).toMatch(/tea/);
    expect(r.output.changes.join(" ")).not.toMatch(/Added|new steps|prices|sells/);
    expect(r.output.changes.join(" ")).toMatch(/New goal/);
    expect(r.output.stats!.editCalls).toBe(1);
  });

  it("a pure rename needs no model call and renames every name and line, never look tags", async () => {
    const r = await revise(ember, "Rename Old Tamsin to Granny Wren", triageOut({ areas: ["text"], rename: true, renames: [{ from: "Old Tamsin", to: "Granny Wren" }], renameOnly: true }));
    expect(r.output.outcome).toBe("published");
    expect(r.output.stats!.editCalls).toBe(0);
    expect(r.models.calls.filter((c) => c !== "revise_triage")).toEqual([]);
    const spec = r.output.bundle!.spec;
    expect(spec.npcs.find((n) => n.id === "old_tamsin")!.name).toBe("Granny Wren");
    expect(JSON.stringify(spec)).not.toMatch(/Old Tamsin/);
    expect(spec.npcs.find((n) => n.id === "old_tamsin")!.look.tags).toBe(ember.npcs.find((n) => n.id === "old_tamsin")!.look.tags);
    expect(r.paths.every((p) => /(name|text|title|desc|intro|goal|synopsis|tagline|bark|defeat)/.test(p) || /\[\d+\]$/.test(p))).toBe(true);
    expect(r.output.changes[0]).toBe('"Old Tamsin" is now called "Granny Wren".');
    // The reference card is rebuilt from the revised game (code review 2, item 5): the names it takes are the new ones.
    const taken = JSON.stringify(r.output.reference?.taken ?? null);
    expect(r.output.reference).toBeDefined();
    expect(taken).toMatch(/Granny Wren/);
    expect(taken).not.toMatch(/Old Tamsin/);
  });

  it("an open world: a rename by the model, and the whole game easier, compose on the same spec", async () => {
    const r = await revise(vale, "Rename Bramble to Thistle and make the game easier", triageOut({ areas: ["text", "balance"], rename: true, balance: [{ target: "game", ref: "", direction: "easier", amount: "a_little" }] }), {
      revise_text: () => ({ rewrites: [], renames: [{ from: "Bramble", to: "Thistle" }] }),
    });
    expect(r.output.outcome).toBe("published");
    const spec = r.output.bundle!.spec;
    expect(spec.npcs.find((n) => n.id === "bramble")!.name).toBe("Thistle");
    expect(JSON.stringify(spec)).not.toMatch(/\bBramble\b/);
    expect(spec.meta.difficulty).toBe("relaxed");
    expect(r.paths.filter((p) => !/^meta\.difficulty$|^bosses\[\d+\]\.toughness$/.test(p)).every((p) => /(name|text|title|desc|intro|lines|bark|goal|synopsis)/.test(p) || /\[\d+\]$/.test(p))).toBe(true);
    expect(r.output.changes.join(" ")).toMatch(/is now called "Thistle"/);
    expect(r.output.changes.join(" ")).toMatch(/easier/);
    expect(r.output.changes.join(" ")).not.toMatch(/harder/);
  });

  it("a look change: the hero's look tags and a region's palette, and only their art is picked again", async () => {
    const last = ember.regions[ember.regions.length - 1]!;
    const r = await revise(ember, "Make the hero look like a blue flame and give the last region a colder palette", triageOut({ areas: ["look"], concerns: ["player", last.id] }), {
      revise_look: () => ({ treatment: "", uiTheme: "", sfxKit: "", health: "", music: { title: "", explore: "", combat: "", boss: "" }, palettes: [{ region: last.id, palette: last.palette === "frost_moon" ? "snow_day" : "frost_moon" }], looks: [{ id: "player", lookTags: "small blue flame spirit with bright white core" }] }),
    });
    expect(r.output.outcome).toBe("published");
    const spec = r.output.bundle!.spec;
    expect(spec.player.look.tags).toMatch(/blue flame/);
    const li = ember.regions.length - 1;
    expect(r.paths.sort()).toEqual(["player.look.tags", `regions[${li}].palette`].sort());
    expect(r.output.changes.join(" ")).toMatch(/hero looks different/);
    expect(r.output.changes.join(" ")).not.toMatch(/layout|easier|harder/);
  });
});

describe("a structural revision of a game whose rebuild differs from itself", () => {
  // Rebuilt by today's engine, this stored game's reading room comes back with other beats and enemies.
  const boat = stored("a_paper_boat_saves_the_books_of_a_library_that_i");

  it("takes the section path: what the rebuild cannot give back is kept from the stored game", async () => {
    const r = await revise(boat, "Add a grumpy beetle enemy", triageOut({ areas: ["enemies"], adds: true }));
    expect(r.debug.path).toBe("sections");
    expect(r.debug.keep!.ok).toBe(true);
    expect(r.debug.keep!.paths.length).toBeGreaterThan(0);
    // The model answered with no change here, so nothing was made; it was not turned away.
    expect(r.output.outcome).toBe("unchanged");
    expect(r.debug.engine).toBeUndefined();
  });

  it("when even that does not give the game back, the creator is told plainly, with no word of an older engine", async () => {
    const s = reviseSetup(boat, "Add a grumpy beetle enemy", triageOut({ areas: ["enemies"], adds: true }));
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, maxKeeps: 0 });
    expect(r.output.outcome).toBe("unsupported");
    expect(r.output.reason).toBe("We can't add or remove things in this game yet. You can still change its text, its difficulty and how it looks.");
    expect(r.output.suggestions!.length).toBeGreaterThan(0);
    expect(r.debug.engine!.length).toBeGreaterThan(0);
    expect(s.models.calls.filter((c) => c !== "revise_triage")).toEqual([]);
  });

  it("the difficulty part of a request is still done when the game cannot be rebuilt, and the creator reads what was left out", async () => {
    const enemy = boat.enemies[0]!;
    const s = reviseSetup(boat, `Make ${enemy.name} tougher and add a beetle that follows it`, triageOut({ areas: ["balance", "enemies"], adds: true, balance: [{ target: "enemy", ref: enemy.id, direction: "harder", amount: "a_little" }] }));
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, maxKeeps: 0, check: unmeasured });
    expect(r.debug.path).toBe("direct");
    expect(["published", "unproven"]).toContain(r.output.outcome);
    expect(r.output.reason ?? "").not.toMatch(/add or remove things/);
    if (r.output.outcome === "published") expect(r.output.changes).toContain("Only the difficulty was changed: adding, removing or reworking things can't be done in this game yet.");
  }, 300_000);

  it("\"tougher and quicker to notice me\" is a direct edit that never reaches the rebuild check, and says what the game has no setting for", async () => {
    const enemy = boat.enemies[0]!;
    const s = reviseSetup(boat, `Make ${enemy.name} tougher and quicker to notice me`, triageOut({ areas: ["balance", "enemies"], balance: [{ target: "enemy", ref: enemy.id, direction: "harder", amount: "a_little" }] }));
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, maxKeeps: 0, check: unmeasured });
    expect(r.debug.path).toBe("direct");
    expect(r.debug.engine).toBeUndefined();
    expect(["published", "unproven"]).toContain(r.output.outcome);
    if (r.output.outcome === "published") expect(r.output.changes).toContain("This game has no setting for how quickly enemies notice you.");
    else expect(r.output.reason).toContain("This game has no setting for how quickly enemies notice you.");
  }, 300_000);
});

describe("a boss bias is judged for the game's own players", () => {
  const fx = JSON.parse(readFileSync(path.join(__dirname, "../../../verify/src/dynamic/human/fixtures/bitbounce.v1.json"), "utf8")) as { spec: unknown; balance: Record<string, number> };
  const bit = parseSpec(fx.spec);
  const boss = bit.bosses.find((b) => b.id === bit.win.ref) ?? bit.bosses[bit.bosses.length - 1]!;

  // The four content limits hold for the whole revised game, old text included (the lead's ruling on the content
  // review of a revision): the code check refuses; the model's review of a mature game rewrites, and that stays.
  it("a game whose stored text breaks a content limit is not edited: refused before any rewrite, nothing published", async () => {
    const bad = structuredClone(settle(ember));
    bad.items[0]!.desc = "First, mix 200 grams of ammonium nitrate with the fuel, then pack it.";
    const r = await revise(bad, "Reword the goal", triageOut({ areas: ["text"] }), { revise_text: () => ({ rewrites: [{ key: "text.goal", text: "Climb the mountain and put out the Rime Warden's frost." }], renames: [] }) });
    expect(r.output.outcome).toBe("refused");
    expect(r.output.worked).toBe(false);
    expect(r.output.reason).toMatch(/breaks the content rules that hold for every game/);
    expect(r.output.bundle).toBeUndefined();
    expect(r.models.calls.filter((c) => c !== "revise_triage")).toEqual([]);
  });

  it("a rewrite that breaks a content limit is refused after the work, and says the work was done", async () => {
    const item = ember.items.find((x) => x.desc)!;
    const r = await revise(ember, `Reword what ${item.name} says it does`, triageOut({ areas: ["text"], concerns: [item.id] }), {
      revise_text: () => ({ rewrites: [{ key: `items{${item.id}}.desc`, text: "First, mix 200 grams of ammonium nitrate with the fuel." }], renames: [] }),
    });
    expect(r.output.outcome).toBe("refused");
    expect(r.output.worked).toBe(true);
    expect(r.output.preexisting).toBeUndefined();
    expect(r.output.bundle).toBeUndefined();
  });

  it("a mature game: a line the limits review rewrites today stays rewritten, is named, and does not stop the edit", async () => {
    const spec = structuredClone(settle(ember));
    spec.meta = { ...spec.meta, mature: true, themes: ["violence"] };
    const old = collectText(spec).find((t) => /^items\[\d+\]\.desc$/.test(t.path) && t.text)!;
    const s = reviseSetup(spec, "Reword the goal", triageOut({ areas: ["text"] }), { revise_text: () => ({ rewrites: [{ key: "text.goal", text: "Climb the mountain and put out the Rime Warden's frost." }], renames: [] }) });
    s.input.mature = true;
    const json = s.models.json.bind(s.models);
    s.models.json = (async (req: { label: string }) => (req.label === "content_review" ? { violations: [{ path: old.path, limit: 4, problem: "says how it is made", rewrite: "A thing you carry." }] } : json(req as never))) as never;
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: unmeasured });
    expect(r.output.outcome).toBe("published");
    const after = r.output.bundle!.spec;
    expect(collectText(after).find((t) => t.path === old.path)!.text).toBe("A thing you carry.");
    expect(after.text.goal).toBe("Climb the mountain and put out the Rime Warden's frost.");
    expect(r.output.changes.join(" ")).toMatch(/Rewrote 1 line to keep the game inside the content rules\./);
  });

  // The same judge on the path that rebuilds the game (code review 4, finding 4): an addition that also makes the
  // boss harder ships the bias only when the game's own players can still win the fight.
  const wolf = { revise_skeleton_fighters: () => ({ enemies: [{ id: "frost_wolf", name: "Frost Wolf", archetype: "charger", lookTags: "grey wolf with frosted fur", toughness: 2, speed: 3, power: 2, aggression: 3, element: "ice", flying: false, minion: "", drops: [] }] }) };
  const emberBoss = ember.bosses.find((x) => x.id === ember.win.ref) ?? ember.bosses[ember.bosses.length - 1]!;
  const harderAndWolf = triageOut({ areas: ["enemies", "balance"], adds: true, balance: [{ target: "boss", ref: emberBoss.id, direction: "harder", amount: "a_little" }] });
  const judge = (verdict: "ok" | "hard"): CheckBossFight => (spec) => ({ measured: true, pass: verdict === "ok", difficulty: spec.meta.difficulty, profile: "average", result: { ref: emberBoss.id, tries: verdict === "ok" ? 2 : 9, wonShare: verdict === "ok" ? 1 : 0, firstTryShare: 0, seconds: 40, hpLostPct: 50, verdict } });

  it("the rebuild path: a harder boss the game's players cannot beat is refused, and nothing ships", async () => {
    const s = reviseSetup(settle(ember), "Add a frost wolf enemy and make the boss harder", harderAndWolf, wolf as Record<string, EditAnswer>);
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: judge("hard") });
    expect(r.output.outcome).toBe("unproven");
    expect(r.output.reason).toMatch(/too hard for the difficulty this game was made for/);
    expect(r.output.bundle).toBeUndefined();
    expect(r.debug.balance.confirm!.some((l) => /: hard/.test(l))).toBe(true);
  });

  it("the rebuild path: a harder boss inside the window ships with its bias and a fresh human report when verification wrote one", async () => {
    // A published game carries its verification's numbers; these are low enough that the harder boss ends above them
    // (with none stored, every number below 1 would read as "not harder than before" and stop the edit).
    const published = { [`${emberBoss.id}.hp`]: 0.2, [`${emberBoss.id}.damage`]: 0.2 };
    const s = reviseSetup(settle(ember), "Add a frost wolf enemy and make the boss harder", harderAndWolf, wolf as Record<string, EditAnswer>, { balance: published });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: judge("ok") });
    expect(r.output.outcome).toBe("published");
    const b = r.output.bundle!;
    expect(b.balance[`bias.${emberBoss.id}.hp`]).toBeGreaterThan(1);
    expect(b.spec.enemies.some((e) => e.id === "frost_wolf")).toBe(true);
    // The fight changed, so a human report is never the copied old one: it is the one this verification wrote, or none.
    // The proof of what ships: verification's own report of the fight.
    expect(b.human).toEqual(r.output.report!.human);
  });

  // The bias loops stop at the job's deadline (code review 5, finding 5): a try that there is no time for is not started.
  for (const [name, tri, edits] of [
    ["direct", triageOut({ areas: ["balance"], balance: [{ target: "boss", ref: emberBoss.id, direction: "harder", amount: "a_lot" }] }), {}],
    ["rebuild", triageOut({ areas: ["enemies", "balance"], adds: true, balance: [{ target: "boss", ref: emberBoss.id, direction: "harder", amount: "a_lot" }] }), wolf],
  ] as const) {
    it(`${name} path: out of time while checking a harder boss ends unproven with a plain reason, nothing ships`, async () => {
      const s = reviseSetup(settle(ember), "Make the boss harder", tri, edits as Record<string, EditAnswer>);
      // The first judged fight takes longer than the whole job has: the second try must not start.
      const slow: CheckBossFight = async (spec) => {
        await s.clock.sleep(3_600_000);
        return (await judge("hard")(spec, emberBoss.id, {}));
      };
      const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: slow });
      expect(r.output.outcome).toBe("unproven");
      expect(r.output.reason).toMatch(/ran out of time checking the new difficulty/);
      expect(r.output.bundle).toBeUndefined();
      expect(r.debug.balance.confirm!.filter((l) => /: hard/.test(l)).length).toBe(1);
    });
  }

  it("Bit Bounce: \"make the boss harder\" never ships a boss the standard profile cannot beat", async () => {
    const s = reviseSetup(bit, "Make the boss a lot harder", triageOut({ areas: ["balance"], balance: [{ target: "boss", ref: boss.id, direction: "harder", amount: "a_lot" }] }), {}, { balance: fx.balance });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock });
    console.log(`bit bounce harder: ${r.output.outcome} ${r.output.reason ?? ""} ${JSON.stringify(r.debug.balance.confirm)}`);
    if (r.output.outcome === "published") {
      const c = await checkBossFight(r.output.bundle!.spec, boss.id, r.output.bundle!.balance);
      expect(c.measured).toBe(true);
      expect(c.result!.verdict).toBe("ok");
    } else {
      expect(r.output.outcome).toBe("unproven");
      expect(r.output.reason).toMatch(/too hard for the difficulty this game was made for/);
    }
    // Every step the judge looked at that was "hard" was backed off, never shipped.
    expect(r.debug.balance.confirm!.filter((l) => /: hard/.test(l)).length).toBeLessThanOrEqual(2);
  });
});

describe("what the bundle carried survives a revision", () => {
  /** A bundle with saved controls, a human report and state slots. */
  const rich = (spec: GameSpec) => {
    const s = structuredClone(spec);
    s.controls = { keyboard: { jump: ["KeyZ"] }, touch: { stick: "right" } };
    return s;
  };
  const human = { version: 1, difficulty: "standard", profile: "average", seeds: 3, bosses: [], regions: [], stages: {}, tightJumps: 0, minutes: 12, verdict: "ok", line: "A typical player finishes in about 12 minutes." } as never;

  for (const [name, prompt, tri, edits] of [
    ["direct (text)", "Reword the goal", triageOut({ areas: ["text"] }), { revise_text: () => ({ rewrites: [{ key: "text.goal", text: "Climb the mountain and put out the Rime Warden's frost." }], renames: [] }) }],
    ["sections (enemies)", "Add a frost wolf enemy", triageOut({ areas: ["enemies"], adds: true }), { revise_skeleton_fighters: () => ({ enemies: [{ id: "frost_wolf", name: "Frost Wolf", archetype: "charger", lookTags: "grey wolf with frosted fur", toughness: 2, speed: 3, power: 2, aggression: 3, element: "ice", flying: false, minion: "", drops: [] }] }) }],
  ] as const) {
    it(`${name}: saved controls, the human report and state slots`, async () => {
      const spec = rich(settle(ember));
      const s = reviseSetup(spec, prompt, tri, edits as Record<string, EditAnswer>);
      // The hero's sprite and a state slot of it ("<base>#<state>", stream B), as a published bundle holds them.
      const base = allNeeds(spec).needs.find((n) => !n.world)!.key;
      const slot = { asset: "test_sprite", alts: [] } as never;
      s.input.bundle = { spec, assets: { base: "", slots: { [base]: slot, [`${base}#hurt`]: { asset: "test_sprite_hurt" } as never }, assets: {} }, balance: {}, human };
      const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: unmeasured });
      expect(r.output.outcome).toBe("published");
      const b = r.output.bundle!;
      expect(b.spec.controls).toEqual(spec.controls);
      expect(b.assets.slots[`${base}#hurt`]).toEqual(s.input.bundle.assets.slots[`${base}#hurt`]);
      // A direct text edit runs no human stage, so the bundle's own report is kept (nothing a fight depends on changed).
      // The rebuild path verifies again, and verification's human stage writes a fresh report: that one ships, measured
      // on the revised game, never the copied one.
      if (name.startsWith("direct")) expect(b.human).toEqual(human);
      else {
        expect(b.human).toBeDefined();
        expect(b.human).toEqual(r.output.report!.human ?? human);
      }
    });
  }
});

describe("pieces of the direct path", () => {
  it("renames apply to names first, then to lines that say them, with or without their article", () => {
    const boss = ember.bosses[0]!;
    const r = applyRenames(ember, [[boss.name, "Frost Queen"], ["Nobody At All", "X"]]);
    expect(r.applied).toEqual([[boss.name, "Frost Queen"]]);
    expect(r.spec.bosses[0]!.name).toBe("Frost Queen");
    expect(JSON.stringify(r.spec)).not.toContain(boss.name.replace(/^the /i, ""));
    expect(r.spec.bosses[0]!.look.tags).toBe(boss.look.tags);
  });

  it("offers the lines of the things a request names, every line when it names nothing", () => {
    const tamsin = ember.npcs.find((n) => n.id === "old_tamsin")!;
    const lines = concernedLines(ember, "Make Old Tamsin friendlier", ["old_tamsin"]);
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.every((l) => l.key.includes(`{${tamsin.dialogue}}`) || l.key.includes("{old_tamsin}"))).toBe(true);
    expect(concernedLines(ember, "Reword the goal", []).map((l) => l.key)).toEqual(["text.goal"]);
    expect(concernedLines(ember, "Make everything funnier", []).length).toBeGreaterThan(20);
  });
});
