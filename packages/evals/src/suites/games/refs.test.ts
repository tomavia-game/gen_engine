import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { ReferenceCard } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { findSubject } from "../../subjects";
import { collect } from "./collect";
import { makeHost } from "./host";
import { ITEMS } from "./prompts";
import { itemInput, libraryIds, saveCard } from "./refs";
import type { GameRaw } from "./raw";
import type { Measured } from "./measure";

const tmp = () => mkdtempSync(path.join(tmpdir(), "evals-refs-"));
/** A hand-made card: only what the suite reads (the pipeline validates the rest). */
const card = (gameId: string, verdict = "ok") => ({
  v: 1, gameId, version: 1, at: 0, mature: false,
  what: { kind: "regional", view: "side", render: "2d", family: "", axes: { genre: "platformer" }, keywords: ["clock"], concept: "platformer clock" },
  outcome: { verified: true, repairRounds: 0, openCodes: [], human: { verdict, difficulty: "standard" } },
}) as unknown as ReferenceCard;

function library(): string {
  const dir = tmp();
  writeFileSync(path.join(dir, "b.json"), JSON.stringify(card("game-b", "hard")));
  writeFileSync(path.join(dir, "a.json"), JSON.stringify(card("game-a")));
  writeFileSync(path.join(dir, "notes.txt"), "not a card");
  return dir;
}

describe("the games host and references", () => {
  it("without EVALS_REFS the host has no reference methods at all", () => {
    const host = makeHost({}, "/repo", tmp());
    expect("loadReferences" in host).toBe(false);
    expect("saveReference" in host).toBe(false);
  });

  it("with EVALS_REFS it loads every card of the folder in name order and counts what it handed over", async () => {
    const dir = library();
    const stats = { offered: 0 };
    const host = makeHost({ EVALS_REFS: dir }, "/repo", tmp(), stats);
    expect(host.saveReference).toBeUndefined();
    const cards = await host.loadReferences!();
    expect(cards.map((c) => c.gameId)).toEqual(["game-a", "game-b"]);
    expect(stats.offered).toBe(2);
    // A missing folder is an empty library, as gen.ts --refs treats it.
    expect(await makeHost({ EVALS_REFS: path.join(dir, "none") }, "/repo", tmp()).loadReferences!()).toEqual([]);
  });

  it("a library pass gets a saveReference that writes nothing, and the library folder can never be the save folder", async () => {
    const save = tmp();
    const host = makeHost({ EVALS_REFS_SAVE: save }, "/repo", tmp());
    await host.saveReference!(card("x"));
    expect(readdirSync(save)).toEqual([]);
    const lib = library();
    expect(() => makeHost({ EVALS_REFS: lib, EVALS_REFS_SAVE: lib + "/" }, "/repo", tmp())).toThrow(/must not be the EVALS_REFS folder/);
  });

  it("the item input changes with the switch and the library, and only when one is set", () => {
    const item = ITEMS[0]!;
    expect(itemInput(item, {})).toBe(item.input);
    const lib = library();
    expect(libraryIds(lib)).toEqual(["game-a", "game-b"]);
    const off = itemInput(item, { EVALS_REFS: lib, PIPELINE_REFERENCES: "0" });
    const all = itemInput(item, { EVALS_REFS: lib, PIPELINE_REFERENCES: "all" });
    const noLib = itemInput(item, { PIPELINE_REFERENCES: "all" });
    expect(new Set([item.input, off, all, noLib]).size).toBe(4);
    expect(itemInput(item, { EVALS_REFS: lib })).toMatch(/references=default/);
    writeFileSync(path.join(lib, "c.json"), JSON.stringify(card("game-c")));
    expect(itemInput(item, { EVALS_REFS: lib, PIPELINE_REFERENCES: "all" })).not.toBe(all);
  });

  it("saves a game's card beside the raw record with a unique id and version 1, and in EVALS_REFS_SAVE when set", async () => {
    const rawDir = tmp();
    const save = path.join(tmp(), "cards");
    const saved: string[] = [];
    const ctx = {
      env: { EVALS_REFS_SAVE: save }, now: () => 1_700_000_000_000, subject: findSubject("openai"),
      saveRaw: async (name: string, bytes: Uint8Array | string) => {
        saved.push(name);
        writeFileSync(path.join(rawDir, name), bytes);
        return path.join(rawDir, name);
      },
    };
    const out = await saveCard(ctx, ITEMS[0]!, 2, { ...card("evals-side"), version: 0 } as ReferenceCard);
    expect(out.version).toBe(1);
    expect(out.gameId).toBe(`evals-lineup-openai-side-rep2-${(1_700_000_000_000).toString(36)}`);
    expect(saved).toEqual(["side--rep2.reference.json"]);
    expect(JSON.parse(readFileSync(path.join(rawDir, saved[0]!), "utf8")).gameId).toBe(out.gameId);
    expect(JSON.parse(readFileSync(path.join(save, `${out.gameId}.json`), "utf8"))).toEqual(out);
    // Without EVALS_REFS_SAVE nothing is written outside the raw folder.
    await saveCard({ ...ctx, env: {} }, ITEMS[0]!, 1, card("x"));
    expect(readdirSync(save)).toHaveLength(1);
    expect(existsSync(path.join(rawDir, "side--rep1.reference.json"))).toBe(true);
  });
});

describe("reference metrics", () => {
  const measured: Measured = {} as Measured;
  const base = (over: Partial<GameRaw>): GameRaw => ({
    prompt: "p", seed: 1234, ok: true, seconds: 100, usd: 0.5, spec: FIXTURES.side_emberwake!, calls: [], meterNotes: [], ...over,
  });

  it("reads the switch, the library, what was reused and the human verdict", () => {
    const out = collect(base({
      references: { mode: "all", library: 2, offered: 2, reuse: { games: 1, art: 5, sprites: 0, combinations: 3, lines: ["Looked at 1 published game like this one.", "Used the same ground and scenery art for 56 parts of the world."] } },
      human: { verdict: "hard", difficulty: "standard", minutes: 12 },
    }), measured);
    expect(out.flags).toMatchObject({ references: "all", humanVerdict: "hard" });
    expect(out.metrics).toMatchObject({ refsLibrary: 2, referencesOffered: 2, reuseGames: 1, reusedArt: 5, reusedWorldArt: 56, reusedSprites: 0, setupsOffered: 3, humanOk: 0 });
  });

  it("a shipped game with nothing close reports zeros; a failed one reports no reuse; an old record reports none of it", () => {
    const none = collect(base({ references: { mode: "default", library: 0, offered: 0 }, human: { verdict: "ok", difficulty: "relaxed", minutes: 8 } }), measured);
    expect(none.metrics).toMatchObject({ refsLibrary: 0, referencesOffered: 0, reuseGames: 0, reusedArt: 0, reusedWorldArt: 0, setupsOffered: 0, humanOk: 1 });
    expect(none.flags?.references).toBe("default");
    const failed = collect(base({ ok: false, error: "x", references: { mode: "0", library: 2, offered: 0 } }), measured);
    expect(failed.metrics.referencesOffered).toBe(0);
    expect(failed.metrics.reusedArt).toBeUndefined();
    const old = collect(base({}), measured);
    for (const k of ["refsLibrary", "referencesOffered", "reusedArt", "setupsOffered", "humanOk"]) expect(old.metrics[k], k).toBeUndefined();
    expect(old.flags?.references).toBeUndefined();
  });
});
