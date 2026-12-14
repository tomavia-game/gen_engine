import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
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
    // The door object on the same way is the same lock; the cellars' own locked door (a beat, no gate) is named with its puzzle.
    expect(lines.filter((l) => /Cellar/.test(l) && /no longer needs/.test(l))).toHaveLength(1);
    // The Wax Key's only lock was that door, so its chest goes with it (deadLocks, #67).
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
