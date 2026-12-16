/**
 * The change list is complete (cover.ts): for each stored live edit of the study of 2026-12-14-b (v1 to v2 and v2
 * to v3 of Tick Tock Climb, Fog and Rye and Straw Sentinel), the list built fresh from the two bundles leaves no
 * differing path silent, and the changes the old build never said (#204, #205, #206) now have a line.
 */
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { capChangeLines, parseSpec, REVISION_LIMITS, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { diffSpecs } from "./diff";
import { changesOf, coverLines, coverParts, silentPaths } from "./cover";

const DATA = new URL("../../../../docs/study/2026-12-14-b/data/", import.meta.url).pathname;
interface Stored { spec: GameSpec; balance: Record<string, number> }
const load = (game: string, file: string): Stored => {
  const b = JSON.parse(readFileSync(`${DATA}${game}/${file}`, "utf8"));
  return { spec: parseSpec(b.spec), balance: b.balance ?? {} };
};
const EDITS = ["clockwork-mouse", "cannery-row", "pumpkin-watch"].flatMap((g) => {
  const vs = ["bundle.json", "bundle-v2.json", "bundle-v3.json"].filter((f) => existsSync(`${DATA}${g}/${f}`));
  return vs.slice(1).map((v, i) => ({ game: g, from: vs[i]!, to: v }));
});
const listFor = (a: Stored, b: Stored) => {
  const o = { balanceBefore: a.balance, balanceAfter: b.balance };
  const own = diffSpecs(a.spec, b.spec);
  return { own, extra: coverLines(a.spec, b.spec, own, o), o };
};

describe("every stored edit's change list covers every differing path", () => {
  it("finds the five stored edits", () => expect(EDITS.length).toBe(5));
  for (const e of EDITS) {
    it(`${e.game} ${e.from} -> ${e.to}`, () => {
      const a = load(e.game, e.from);
      const b = load(e.game, e.to);
      const { own, extra, o } = listFor(a, b);
      expect(changesOf(a.spec, b.spec, o).length).toBeGreaterThan(0);
      expect(silentPaths(a.spec, b.spec, [...own, ...extra], o)).toEqual([]);
      // Directions, counts and names, never figures.
      for (const l of extra) expect(l).not.toMatch(/\d+\.\d|x\d|%/);
    });
  }
});

describe("the silent changes of the study now have a line", () => {
  it("Tick Tock Climb v2: hazards in the old rooms and the owl's and beetles' lower damage (#204, #205)", () => {
    const { own, extra } = listFor(load("clockwork-mouse", "bundle.json"), load("clockwork-mouse", "bundle-v2.json"));
    expect(own).toEqual(["Added 2 places: Escapement Hall and the Mainspring Loft."]);
    expect(extra).toContain("The Brass Owl: damage lower.");
    expect(extra).toContain("The Tick Beetle: damage lower.");
    expect(extra.find((l) => /Gear Works: .*hazard.*added/.test(l))).toBeTruthy();
    expect(extra.find((l) => /^Pendulum Shaft: 2 hazards and 2 platforms added\.$/.test(l))).toBeTruthy();
  });

  it("Tick Tock Climb v3: 'easier' does not hide the owl's higher damage multiplier (#206)", () => {
    const { own, extra } = listFor(load("clockwork-mouse", "bundle-v2.json"), load("clockwork-mouse", "bundle-v3.json"));
    expect(own).toContain("The Brass Owl is easier to beat.");
    expect(extra).toEqual(["The Brass Owl: damage higher."]);
  });

  it("Straw Sentinel v3: the pumpkins added to the Pumpkin Patch are named", () => {
    const { extra } = listFor(load("pumpkin-watch", "bundle-v2.json"), load("pumpkin-watch", "bundle-v3.json"));
    expect(extra).toEqual(["Pumpkin Patch: 3 objects added."]);
  });

  it("Fog and Rye v2: what the old lines said covers it, so nothing generic is added", () => {
    const { extra } = listFor(load("cannery-row", "bundle.json"), load("cannery-row", "bundle-v2.json"));
    expect(extra).toEqual([]);
  });

  it("an unknown kind of change still gets a line naming the thing and the direction", () => {
    const before = FIXTURES.side_emberwake!;
    const after = structuredClone(before) as GameSpec;
    const it0 = after.items.find((i) => i.n > 0) ?? after.items[0]!;
    it0.n = it0.n + 5;
    const lines = coverLines(before, after, diffSpecs(before, after));
    expect(silentPaths(before, after, [...diffSpecs(before, after), ...lines])).toEqual([]);
    expect(lines.join(" ")).toContain(it0.name);
    expect(lines.join(" ")).not.toMatch(/\d/);
  });
});

describe("the cap says how many changes it left out (#203)", () => {
  it("keeps short lists and counts the rest in the last line", () => {
    const max = REVISION_LIMITS.changeLines;
    expect(capChangeLines(["A.", "B.", "A."])).toEqual(["A.", "B."]);
    const many = Array.from({ length: max + 3 }, (_, i) => `Line ${String.fromCharCode(65 + i)}.`);
    const capped = capChangeLines(many);
    expect(capped.length).toBe(max);
    expect(capped[max - 1]).toBe("And 4 more changes.");
    expect(capChangeLines(capped)).toEqual(capped);
    expect(capChangeLines(["x".repeat(400)])[0]!.length).toBeLessThanOrEqual(REVISION_LIMITS.changeChars);
  });
});

describe("the cap keeps every line that says what was not done, first, and folds only ordinary lines (review B2)", () => {
  it("12 ordinary lines and one of each kind that is never folded", () => {
    const always = [
      "Brass Owl already has that name, so nothing was renamed.",
      "This game has no setting for how far enemies see you.",
      "Only the difficulty was changed: adding, removing or reworking things can't be done in this game yet.",
      "Changed the number of waves from 8 to 9 in the Pumpkin Patch.",
      "Our playtest also re-balanced Brass Owl, so the game can still be finished.",
      "The Brass Owl: damage higher.",
      "The map was laid out again.",
      "Settled a fault the stored game had: the last district is locked until the story opens it.",
    ];
    const ordinary = Array.from({ length: 12 }, (_, i) => `Ordinary change ${String.fromCharCode(65 + i)}.`);
    const out = capChangeLines(ordinary, { always });
    expect(out.slice(0, always.length)).toEqual(always);
    // Eight always lines fill the limit: one slot is still kept, for the fold, which counts ordinary lines only.
    expect(out.slice(always.length)).toEqual(["And 12 more changes."]);
    const few = capChangeLines(ordinary, { always: always.slice(0, 3) });
    expect(few.length).toBe(REVISION_LIMITS.changeLines);
    expect(few.slice(0, 3)).toEqual(always.slice(0, 3));
    expect(few.slice(3, -1)).toEqual(ordinary.slice(0, REVISION_LIMITS.changeLines - 4));
    expect(few[few.length - 1]).toBe(`And ${12 - (REVISION_LIMITS.changeLines - 4)} more changes.`);
    // More always lines than the limit: all kept, and the server's bound is above them.
    const many = Array.from({ length: 10 }, (_, i) => `Not done ${i}.`);
    expect(capChangeLines([], { always: many })).toEqual(many);
    expect(REVISION_LIMITS.changeLinesMax).toBeGreaterThan(REVISION_LIMITS.changeLines);
  });

  it("the cover lines for balance that moved are in the never-folded class", () => {
    const a = load("clockwork-mouse", "bundle-v2.json");
    const b = load("clockwork-mouse", "bundle-v3.json");
    const p = coverParts(a.spec, b.spec, diffSpecs(a.spec, b.spec), { balanceBefore: a.balance, balanceAfter: b.balance });
    expect(p.balance).toEqual(["The Brass Owl: damage higher."]);
    expect(p.other).toEqual([]);
  });
});

describe("rules, behaviours, win and lose, timers and waves are covered only by a line about them (review M4)", () => {
  const base = FIXTURES.side_emberwake!;
  const decoys = (before: GameSpec, after: GameSpec) => [...diffSpecs(before, after), "Added a quest: \"Something Else\".", "The Gear Works changed.", "Added 2 places: Nowhere and Elsewhere."];
  const check = (before: GameSpec, after: GameSpec, want: RegExp) => {
    const lines = decoys(before, after);
    expect(silentPaths(before, after, lines).length).toBeGreaterThan(0);
    const extra = coverLines(before, after, lines);
    expect(extra.join(" | ")).toMatch(want);
    expect(silentPaths(before, after, [...lines, ...extra])).toEqual([]);
    return extra;
  };

  it("an added rule", () => {
    const after = structuredClone(base) as GameSpec;
    after.rules.push({ id: "late_banner", on: "wave_cleared", ref: "", n: 9, if: [], do: [{ do: "banner", ref: "", n: 0, at: "", text: "The last wave is coming." }], once: true } as never);
    check(base, after, /^A rule that fires after wave 9: added\.$/);
  });

  it("a removed rule", () => {
    const after = structuredClone(base) as GameSpec;
    const gone = after.rules.pop()!;
    expect(gone).toBeTruthy();
    check(base, after, /A rule that fires .*: removed\./);
  });

  it("a changed behaviour, named by the enemy that has it", () => {
    const before = structuredClone(base) as GameSpec;
    const e = before.enemies[0]!;
    (e as unknown as { behavior: string }).behavior = "pace";
    before.behaviors = [{ id: "pace", states: [{ id: "walk", enter: [], tick: [], every: 1, transitions: [] }] }] as never;
    const after = structuredClone(before) as GameSpec;
    (after.behaviors[0]!.states[0] as { every: number }).every = 2;
    check(before, after, new RegExp(`${e.name}: behaves differently\\.`));
  });

  it("a changed lose condition", () => {
    const after = structuredClone(base) as GameSpec;
    after.lose.death = base.lose.death === "permadeath" ? "respawn" : "permadeath";
    // diff.ts says this one itself ("Dying now ..."); without that line the generic one is written.
    const lines = ["Added a quest: \"Something Else\".", "The game changed."];
    expect(silentPaths(base, after, lines)).toEqual(["lose.death"]);
    expect(coverLines(base, after, lines)).toEqual(["The game: how you lose changed."]);
    expect(silentPaths(base, after, diffSpecs(base, after))).toEqual([]);
  });

  it("a changed timer gets its own line, apart from the steps that changed with it", () => {
    const after = structuredClone(base) as GameSpec;
    const q = after.quests[0]!;
    (q.stages[0] as { timer?: number }).timer = 3;
    (q.stages[0]!.objective as { n: number }).n += 1;
    const extra = coverLines(base, after, decoys(base, after));
    expect(extra.filter((l) => /less time/.test(l))).toEqual([`"${q.title}": less time.`]);
    expect(silentPaths(base, after, [...decoys(base, after), ...extra])).toEqual([]);
  });

  it("a wave count that moved gets its own line, though a quest's steps mention waves (Straw Sentinel v2)", () => {
    const a = load("pumpkin-watch", "bundle.json");
    const b = load("pumpkin-watch", "bundle-v2.json");
    expect(coverLines(a.spec, b.spec, diffSpecs(a.spec, b.spec))).toEqual(["Pumpkin Patch: more waves."]);
  });

  it("a changed time limit gets its own line", () => {
    const after = structuredClone(base) as GameSpec;
    after.lose.timeLimit = (base.lose.timeLimit || 600) * 2;
    const lines = ["Added a quest: \"Something Else\".", "The game changed."];
    expect(coverLines(base, after, lines)).toEqual(["The game: more time to finish."]);
  });
});

/**
 * A creator's words in the generic line (cover.ts FIELD_WORDS): "Juniper Heights: beats changed." was published.
 * No generic line says one of the engine's own field names; a field with no words is "something about it".
 */
const ENGINE_WORDS = /\b(beats?|objectives?|ref|stages?|until ?hp ?pct|untilHpPct|phases?|archetype|behaviou?r id|behavior|minions?|max ?stacks|maxStacks|death ?cost|start ?vehicle|ui ?theme|sfx ?kit|bible|nerve|abundance|tier|mag|auto|xp|draft|hp|lookTags|connections|landmarks)\b/i;
/** What a generic line says after the thing's name. */
const said = (l: string) => l.slice(l.indexOf(": ") + 2);

describe("the generic line says what moved in a creator's words", () => {
  it("every stored edit, with no other line to cover it, is said without an engine word", () => {
    let n = 0;
    for (const e of EDITS) {
      const a = load(e.game, e.from);
      const b = load(e.game, e.to);
      const lines = coverLines(a.spec, b.spec, [], { balanceBefore: a.balance, balanceAfter: b.balance });
      n += lines.length;
      for (const l of lines) expect(said(l), l).not.toMatch(ENGINE_WORDS);
    }
    expect(n).toBeGreaterThan(5);
  });

  it("every field of every kind of thing in the fixtures, changed alone, is said without an engine word", () => {
    const flip = (v: unknown): unknown => {
      if (typeof v === "number") return v + 1;
      if (typeof v === "boolean") return !v;
      if (typeof v === "string") return `${v}x`;
      if (Array.isArray(v)) return v.length ? v.slice(0, -1) : ["zz"];
      if (v && typeof v === "object") {
        const [k, x] = Object.entries(v)[0] ?? ["zz", 0];
        return { ...v, [k]: flip(x) };
      }
      return 1;
    };
    let lines = 0;
    for (const fx of Object.values(FIXTURES)) {
      const before = fx as GameSpec;
      const tables = ["bosses", "enemies", "regions", "items", "weapons", "upgrades", "npcs", "quests", "vehicles", "factions", "creatures", "jobs", "properties", "blocks"] as const;
      for (const t of tables) {
        const first = ((before as unknown as Record<string, unknown[]>)[t] ?? [])[0] as Record<string, unknown> | undefined;
        if (!first) continue;
        for (const k of Object.keys(first)) {
          if (k === "id") continue;
          const after = structuredClone(before) as unknown as Record<string, Record<string, unknown>[]>;
          after[t]![0]![k] = flip(first[k]);
          for (const l of coverLines(before, after as unknown as GameSpec, [])) {
            lines++;
            expect(said(l), `${t}.${k}: ${l}`).not.toMatch(ENGINE_WORDS);
          }
        }
      }
      for (const top of ["player", "open", "progression"] as const) {
        const v = (before as unknown as Record<string, Record<string, unknown> | undefined>)[top];
        if (!v) continue;
        for (const k of Object.keys(v)) {
          const after = structuredClone(before) as unknown as Record<string, Record<string, unknown>>;
          after[top]![k] = flip(v[k]);
          for (const l of coverLines(before, after as unknown as GameSpec, [])) {
            lines++;
            expect(said(l), `${top}.${k}: ${l}`).not.toMatch(ENGINE_WORDS);
          }
        }
      }
    }
    expect(lines).toBeGreaterThan(100);
  });

  it("a region's beats are 'what you find there', and a field with no words is 'something about it'", () => {
    const before = FIXTURES.open_saltmarrow!;
    const after = structuredClone(before) as GameSpec;
    const r = after.regions.find((x) => (x.beats ?? []).length)!;
    r.beats = r.beats.slice(0, -1);
    const name = r.name;
    const lines = coverLines(before, after, []);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/: what you find there changed\.$/);
    expect(lines[0]).toContain(name.replace(/^the /i, ""));
    const odd = structuredClone(before) as unknown as { regions: Record<string, unknown>[] };
    odd.regions[0]!.zzNew = 3;
    const l = coverLines(before, odd as unknown as GameSpec, []);
    expect(l.join(" ")).toContain("something about it changed");
    expect(l.join(" ")).not.toMatch(/zz ?new/i);
  });
});
