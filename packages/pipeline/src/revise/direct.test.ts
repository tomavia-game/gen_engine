/**
 * The direct path (revise/direct.ts): balance, text and look revisions edit the published spec
 * itself. Everything outside the touched fields stays byte-identical, also on games made by
 * older engine code whose rebuild drifts (two stored real games), and the change list says
 * only what the creator asked for.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { parseSpec, type GameSpec } from "@gen/spec";
import { runRevisionDetailed } from "./run";
import { applyRenames, concernedLines } from "./direct";
import { ART_PATH, diffPaths, offeredLines, reviseSetup, triageOut, type EditAnswer } from "./testkit";
import { pathForKey } from "../text/keys";

vi.setConfig({ testTimeout: 240_000 });

const ember = FIXTURES.side_emberwake!;
const vale = FIXTURES.open_sundered_vale!;
const stored = (f: string): GameSpec => parseSpec(JSON.parse(readFileSync(path.join(__dirname, "../../smoke-results/reliability-c", `${f}.json`), "utf8")).spec);
const bossRush = stored("a_boss_rush_against_the_four_seasons");
const mole = stored("a_cosy_story_adventure_about_a_mole_who_runs_a_t");

async function revise(spec: GameSpec, prompt: string, tri: Parameters<typeof reviseSetup>[2], edits: Record<string, EditAnswer> = {}) {
  const s = reviseSetup(spec, prompt, tri, edits);
  const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock });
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
    expect(r.output.changes).toEqual(["Queen Rime is easier to beat."]);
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

describe("a structural revision of an older game", () => {
  it("says once that the engine's own fixes came along, and lists the creator's change apart from them", async () => {
    const base = bossRush.enemies[0]!;
    const r = await revise(bossRush, "Add a frost bat enemy", triageOut({ areas: ["enemies"], adds: true }), {
      revise_skeleton_fighters: () => ({ enemies: [{ id: "frost_bat", name: "Frost Bat", archetype: base.archetype, lookTags: "small pale blue bat", toughness: 1, speed: 3, power: 1, aggression: 2, element: "ice", flying: true, minion: "", drops: [] }] }),
    });
    expect(r.debug.path).toBe("sections");
    expect(r.output.outcome).toBe("published");
    const changes = r.output.changes;
    expect(changes.some((l) => /Frost Bat/.test(l))).toBe(true);
    // This game's numbers are retuned by today's auto-balance: said once, first, and not again as the creator's change.
    expect(r.debug.engine?.length).toBeGreaterThan(0);
    expect(changes[0]).toMatch(/^This game was made with an older version of the engine/);
    for (const l of r.debug.engine!) expect(changes.slice(1)).not.toContain(l);
    expect(changes[1]).toBe("Added an enemy: the Frost Bat.");
    console.log(`engine fixes on the stored boss rush: ${JSON.stringify(r.debug.engine ?? [])}; changes ${JSON.stringify(changes)}`);
  });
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
