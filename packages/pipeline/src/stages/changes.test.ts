import { describe, expect, it } from "vitest";
import { parseSpec, WorldObject, type GameSpec } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { renameProtected } from "../protected";
import { creatorChanges } from "./changes";
import { namedRenames } from "./changes-lost";
import { bossFix, layoutFix, openFix, spineFix, trimFix, weaponFix } from "./fixes";

const side = (): GameSpec => parseSpec(FIXTURES.side_emberwake!);
const top = (): GameSpec => parseSpec(FIXTURES.top_lanternfox!);
const noDash = (lines: string[]) => lines.forEach((l) => expect(l).not.toMatch(/—|–/));

describe("the creator's change list names what the ladder took (issue #48)", () => {
  it("the step that opens locked ways says which way opened and what it no longer needs, once per lock", () => {
    const authored = top();
    const lines = creatorChanges(authored, openFix.apply(authored).spec);
    expect(lines).toContain('The way to "The Mill Cellars" no longer needs the Cellar Key: it was opened to make the game playable.');
    // The door object on the same way is the same lock; the cellars' own locked door (a beat, no gate) is named with its puzzle,
    // and the chest that held the key nothing needs any more goes with it (#67).
    expect(lines.filter((l) => /Cellar/.test(l) && /no longer needs/.test(l))).toHaveLength(1);
    expect(lines).toContain('"The Mill Cellars" was made simpler to make the game playable: it lost its puzzle, its treasure and its locked door.');
    // Emberwake's key door holds the way to the summit: one line for the way, none for its door or beat.
    const e = side();
    const el = creatorChanges(e, openFix.apply(e).spec);
    expect(el.filter((l) => /Beacon Key/.test(l))).toHaveLength(1);
    expect(el.some((l) => /locked door/.test(l))).toBe(false);
    noDash(lines);
  });

  it("an ability gate and an open world's tool and flag gates read in play terms", () => {
    const e = side();
    expect(creatorChanges(e, openFix.apply(e).spec)).toContain('The way to "The Frozen Stair" no longer needs the dash: it was opened to make the game playable.');
    const vale = parseSpec(OPEN_FIXTURES.open_sundered_vale!);
    const v = creatorChanges(vale, openFix.apply(vale).spec);
    expect(v).toContain('The way to "The Deepdelve" no longer needs a stronger pick: it was opened to make the game playable.');
    const salt = parseSpec(OPEN_FIXTURES.open_saltmarrow!);
    expect(creatorChanges(salt, openFix.apply(salt).spec)).toContain('The way to "Cinder Yards" no longer waits for a switch or a choice: it was opened to make the game playable.');
  });

  it("many opened locks become one line", () => {
    const authored = side();
    authored.regions[0]!.connections.push({ to: "summit", gate: { kind: "key", ref: "beacon_key", n: 1 } });
    authored.regions[2]!.connections.push({ to: "pinewood", gate: { kind: "flag", ref: "x", n: 1 } }, { to: "frozen_stair", gate: { kind: "clear", ref: "", n: 1 } });
    const lines = creatorChanges(authored, openFix.apply(authored).spec);
    expect(lines.filter((l) => /no longer need/.test(l))).toEqual([expect.stringMatching(/^\d locked ways were opened to make the game playable: /)]);
  });

  it("a name changed because it belongs to an existing game is listed without repeating it", () => {
    const written = side();
    const r = renameProtected(written, (t) => (t.includes("Rime Warden") ? ["Rime Warden"] : []));
    const names = namedRenames(written, r.spec, r.renamed);
    expect(names.map((n) => n.path)).toContain("bosses[0].name");
    const lines = creatorChanges(r.spec, r.spec, { renamed: names });
    const now = r.spec.bosses[0]!.name;
    expect(lines).toContain(`The boss now called "${now}" was renamed, because the name first written for it belongs to an existing game.`);
    expect(lines.join(" ")).not.toMatch(/Rime Warden/);
    // Running text that mentions the name is not a name change.
    expect(names.every((n) => /(name|title)$/.test(n.path))).toBe(true);
  });

  it("the trim step's lost secrets and the layouts step's simpler levels are named per place", () => {
    const e = side();
    expect(creatorChanges(e, trimFix.apply(e).spec)).toContain('"The Pinewood" was made simpler to make the game playable: it lost its secret.');
    const t = top();
    expect(creatorChanges(t, layoutFix.apply(t).spec)).toContain('"The Marsh Road" was made simpler to make the game playable: it is now a set of rooms instead of open country and is smaller.');
  });

  it("a softer boss, enemies that lost their own moves and a weapon added are each said", () => {
    const e = side();
    expect(creatorChanges(e, bossFix().apply(e).spec)).toContain('The boss "The Rime Warden" was made easier to make the game playable: it has less health and its attacks are softer.');

    // As the trim and plain steps leave it: the enemy's own behaviour is gone.
    const withMoves = side();
    withMoves.enemies[0]!.behavior = "lunge";
    const lines = creatorChanges(withMoves, side());
    expect(lines).toContain(`"${withMoves.enemies[0]!.name}" fights the plain way now: its own moves were removed to make the game playable.`);

    const unarmed = side();
    unarmed.weapons.find((w) => w.id === unarmed.player.primary)!.kind = "none";
    const armed = weaponFix.apply(unarmed).spec;
    const w = armed.weapons.find((x) => x.id === armed.player.primary)!;
    expect(creatorChanges(unarmed, armed)).toContain(`The game now has fighting: you carry "${w.name}", so the game can be won.`);
  });

  it("the spine step names the characters cut and the quest steps lost, not only what is left", () => {
    const t = top();
    const lines = creatorChanges(t, spineFix(false).apply(t).spec);
    expect(lines).toContain('The character "Sedge" was cut to make the game playable.');
    expect(lines.some((l) => l.startsWith('"The Lantern Route" lost 4 steps to make the game playable: "Deliver Fen\'s letter"'))).toBe(true);
    expect(lines.length).toBeLessThanOrEqual(12);
    noDash(lines);
  });

  it("a game the ladder did not touch has no lines", () => {
    for (const s of [side(), top(), parseSpec(OPEN_FIXTURES.open_saltmarrow!)]) expect(creatorChanges(s, s)).toEqual([]);
  });
});

const city = (): GameSpec => parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));
const vale = (): GameSpec => parseSpec(structuredClone(OPEN_FIXTURES.open_sundered_vale!));
const quest = (s: GameSpec, id: string) => s.quests.find((q) => q.id === id)!;

/** The changed game: a copy of the written one, edited the way a repair ladder does. */
function changed(authored: GameSpec, edit: (s: GameSpec) => void): string[] {
  const s = structuredClone(authored);
  edit(s);
  return creatorChanges(authored, parseSpec(s));
}

describe("open-world missions say what they lost, in plain words (round A, ringside-couriers-04)", () => {
  it("two steps that lost the same count are said once (round D, lagoon-cup)", () => {
    // Two collect steps of one mission for the same thing, both lowered: one sentence, not the same sentence twice.
    const base = city();
    const q = base.quests.find((x) => x.mission && x.stages.some((st) => ["collect", "deliver", "defeat", "gather"].includes(st.objective.type) && st.objective.n > 1));
    if (!q) throw new Error("the city fixture has no counted step to copy");
    const st = q.stages.find((x) => ["collect", "deliver", "defeat", "gather"].includes(x.objective.type) && x.objective.n > 1)!;
    q.stages.push(structuredClone(st));
    const authored = parseSpec(base);
    const after = structuredClone(authored);
    for (const x of after.quests.find((y) => y.id === q.id)!.stages) if (x.objective.type === st.objective.type && x.objective.ref === st.objective.ref) x.objective.n = 1;
    const lines = creatorChanges(authored, parseSpec(after));
    expect(lines.filter((l) => l.startsWith("You now need"))).toHaveLength(1);
    expect(new Set(lines).size).toBe(lines.length);
  });

  it("a chase that became a drive", () => {
    const lines = changed(city(), (s) => {
      const st = quest(s, "m3_runner").stages[0]!;
      Object.assign(st.objective, { type: "drive", ref: "", to: "lighthouse_point", n: 1 });
      st.fail = [];
      st.begin = [];
    });
    expect(lines).toEqual(['The chase in "Paper Trail" became a drive to Lighthouse Point: the playtest could not catch the Syndicate Runner.']);
  });

  it("an escort that became a drive, and a delivery that became a talk", () => {
    const lines = changed(city(), (s) => {
      const st = quest(s, "m4_witness").stages[1]!;
      Object.assign(st.objective, { type: "drive", ref: "", n: 1 });
      st.fail = [];
    });
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^The escort of Ines Larkspur in "The Witness" became a drive to .+: the playtest could not get Ines Larkspur there safely\.$/);
    const d = city();
    const q = d.quests.find((x) => x.stages.some((st) => st.objective.type === "deliver" && d.npcs.some((n) => n.id === st.objective.to)))!;
    const k = q.stages.findIndex((st) => st.objective.type === "deliver");
    const to = q.stages[k]!.objective.to;
    const talk = changed(d, (s) => Object.assign(quest(s, q.id).stages[k]!.objective, { type: "talk", ref: to, to: "", n: 1 }));
    expect(talk[0]).toMatch(new RegExp(`in "${q.title}" became a talk with ${d.npcs.find((n) => n.id === to)!.name}`));
  });

  it("a removed stealth step, and a removed step named by its line", () => {
    const lines = changed(city(), (s) => quest(s, "m3c_file").stages.splice(1, 1));
    expect(lines).toEqual(['The stealth step in "The Bribe File" was removed.']);
    const st = quest(city(), "m5b_ledger").stages[2]!;
    const other = changed(city(), (s) => quest(s, "m5b_ledger").stages.splice(2, 1));
    expect(other).toEqual([`The step "${st.text.replace(/[.!]+$/, "")}" in "The Ledger's Price" was removed.`]);
  });

  it("a lost time limit, and a lost fail condition", () => {
    const lines = changed(city(), (s) => {
      const st = quest(s, "m5_relays").stages[0]!;
      delete st.timer;
      st.fail = [];
    });
    expect(lines).toEqual(['"Cut the Wires" lost its time limit.']);
    const seen = changed(city(), (s) => (quest(s, "m3c_file").stages[1]!.fail = []));
    expect(seen).toEqual(['"The Bribe File" no longer fails if you are seen.']);
    const both = changed(city(), (s) => {
      const st = quest(s, "a_harbor_sprint").stages[0]!;
      delete st.timer;
      st.fail = [];
    });
    expect(both).toEqual(['"Harbor Sprint" lost its time limit.']);
  });

  it("a fail condition or time limit another step of the mission keeps is told of the step, never of the whole mission (issue #48, round C)", () => {
    // Round C, redline-canyon: "Follow Fitz no longer fails if you are seen" while its next step still did.
    // Here two steps of one mission fail when seen (as written), and the ladder softens only the first.
    const twice = (s: ReturnType<typeof city>) => {
      const st = quest(s, "m3c_file").stages;
      st[2]!.fail = [{ kind: "spotted", ref: "harbor_watch", n: 0 }];
      st[2]!.timer = 2;
      st[1]!.timer = 2;
      return s;
    };
    const base = twice(city());
    const softened = twice(city());
    quest(softened, "m3c_file").stages[1]!.fail = [];
    expect(creatorChanges(base, softened)).toEqual(['The step "Take the bribe file without being seen" in "The Bribe File" no longer fails if you are seen; another step of the mission still does.']);
    delete quest(softened, "m3c_file").stages[1]!.timer;
    expect(creatorChanges(base, softened)).toEqual(['The step "Take the bribe file without being seen" in "The Bribe File" lost its time limit and no longer fails if you are seen; other steps of the mission keep theirs.']);
    const timed = twice(city());
    delete quest(timed, "m3c_file").stages[1]!.timer;
    expect(creatorChanges(base, timed)).toEqual(['The step "Take the bribe file without being seen" in "The Bribe File" lost its time limit; another step of the mission still has one.']);
    // Lost on every step that had it: true of the whole mission, said of the mission.
    const all = twice(city());
    for (const st of quest(all, "m3c_file").stages) st.fail = (st.fail ?? []).filter((f) => f.kind !== "spotted");
    expect(creatorChanges(base, all)).toEqual(['"The Bribe File" no longer fails if you are seen.']);
  });

  it("a smaller count", () => {
    const lines = changed(city(), (s) => (quest(s, "m5_relays").stages[0]!.objective.n = 1));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^You now need 1 [A-Z][A-Za-z ]+, not 3, in "Cut the Wires"\.$/);
    const many = changed(vale(), (s) => (quest(s, "q4_iron").stages[1]!.objective.n = 4));
    expect(many).toEqual(['You now need 4 Iron Ore, not 8, in "Into the Deepdelve".']);
  });

  it("removed locks: a district crossing and a gated object", () => {
    const lines = changed(city(), (s) => delete s.regions.find((r) => r.id === "glass_mile")!.connections.find((c) => c.to === "nightjar_tower")!.gate);
    const tower = city().regions.find((r) => r.id === "nightjar_tower")!.name;
    expect(lines).toEqual([`The way to "${tower}" no longer waits for a switch or a choice: it was opened to make the game playable.`]);
    const v = vale();
    v.objects.push(WorldObject.parse({ id: "sun_door", type: "door", name: "Sun Door", region: v.regions[0]!.id, gate: { kind: "key", ref: "sunkey", n: 1 } }));
    const door = changed(parseSpec(v), (s) => delete s.objects.find((o) => o.id === "sun_door")!.gate);
    expect(door).toEqual([`"Sun Door" in "${v.regions[0]!.name}" no longer needs the Sunkey: it was opened to make the game playable.`]);
  });

  it("flattened tool tiers, a recipe input dropped, a boss made easier", () => {
    const lines = changed(vale(), (s) => {
      for (const b of s.blocks!) if (b.id === "iron_rock" || b.id === "delve_seal") b.tier = 0;
      s.blocks!.find((b) => b.id === "ash_seal")!.tier = 2;
    });
    expect(lines).toEqual(["Tools are no longer needed to mine Iron Seam and Ironroot Seal.", "Ashstone Seal now needs a weaker tool to mine."]);
    const recipe = changed(vale(), (s) => (s.recipes!.find((r) => r.id === "r_torch")!.inputs = s.recipes!.find((r) => r.id === "r_torch")!.inputs.filter((i) => i.item !== "fiber")));
    expect(recipe).toHaveLength(1);
    expect(recipe[0]).toMatch(/^Making the .+ no longer needs the .+\.$/);
    const boss = changed(vale(), (s) => s.bosses[0]!.toughness--);
    expect(boss).toEqual(['The boss "The Hollow King" was made easier to make the game playable: it has less health.']);
  });

  it("orders the most important first and keeps at most 12 lines, with no ids", () => {
    const authored = city();
    const lines = changed(authored, (s) => {
      // Counts and lost limits first in the spec, a cut mission and a changed chase later: the order is by weight.
      quest(s, "m5_relays").stages[0]!.objective.n = 1;
      delete quest(s, "m5_relays").stages[0]!.timer;
      const st = quest(s, "m3_runner").stages[0]!;
      Object.assign(st.objective, { type: "drive", ref: "", to: "lighthouse_point", n: 1 });
      st.fail = [];
      s.quests = s.quests.filter((q) => q.id !== "a_turf");
      delete s.regions.find((r) => r.id === "glass_mile")!.connections.find((c) => c.to === "nightjar_tower")!.gate;
    });
    expect(lines[0]).toMatch(/^A mission was cut to make the game playable: "Turf Trouble"\.$/);
    expect(lines[1]).toMatch(/^The chase in "Paper Trail"/);
    expect(lines[2]).toMatch(/^The way to ".+" no longer waits for a switch or a choice/);
    expect(lines[3]).toBe('"Cut the Wires" lost its time limit.');
    expect(lines[4]).toMatch(/^You now need 1 /);
    for (const l of lines) expect(l).not.toMatch(/\b[a-z]+_[a-z_]+\b/);
    const many = changed(authored, (s) => {
      for (const q of s.quests) for (const st of q.stages) if (st.objective.n > 1) st.objective.n = 1;
      for (const q of s.quests) for (const st of q.stages) (delete st.timer, (st.fail = []));
    });
    expect(many.length).toBeLessThanOrEqual(12);
  });

  it("a lock a last resort replaced says what opens it now (openWayStep, surePath)", () => {
    const authored = city();
    const lines = changed(authored, (s) => (s.regions.find((r) => r.id === "glass_mile")!.connections.find((c) => c.to === "nightjar_tower")!.gate = { kind: "quest", ref: "m5b_ledger", n: 1 }));
    const tower = authored.regions.find((r) => r.id === "nightjar_tower")!.name;
    expect(lines).toEqual([`The way to "${tower}" no longer waits for a switch or a choice: it opens when you finish "The Ledger's Price".`]);
    // A key that became a plain story item, with its lock still in place, is no lost lock.
    const key = changed(vale(), (s) => (s.items.find((i) => i.id === "sunkey")!.kind = "quest"));
    expect(key.filter((l) => /no longer needs|opened/.test(l))).toEqual([]);
  });

  it("is deterministic and empty when nothing changed", () => {
    const a = city();
    expect(creatorChanges(a, parseSpec(structuredClone(a)))).toEqual([]);
    const edit = (s: GameSpec) => quest(s, "m3c_file").stages.splice(1, 1);
    expect(changed(a, edit)).toEqual(changed(a, edit));
  });
});
