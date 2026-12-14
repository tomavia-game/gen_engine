import { describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LOCK_FILE, appendLock, checkLock, freeFile, libraryFiles, readLock } from "./lock";

const library = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../library");

/** A small library folder on disk. */
function temp(files: Record<string, string>): string {
  const dir = mkdtempSync(path.join(tmpdir(), "lib-lock-"));
  for (const [f, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    writeFileSync(path.join(dir, f), text);
  }
  return dir;
}

describe("the library's lock (a shipped file never changes its bytes and never disappears)", () => {
  it("every library file is locked, and every locked file is there with the bytes it was locked with", () => {
    // Fails when a picture was redrawn under its old file name, deleted, or added without `pnpm --filter @gen/assets gen --lock`.
    const issues = checkLock(library);
    expect(issues.map((i) => `${i.file}: ${i.problem}`)).toEqual([]);
  });

  it("every file the manifest names is locked", () => {
    const lock = readLock(library);
    const manifest = JSON.parse(readFileSync(path.join(library, "manifest.json"), "utf8")) as { assets: { id: string; file: string }[] };
    expect(manifest.assets.filter((a) => !lock.has(a.file)).map((a) => a.id)).toEqual([]);
  });

  it("the three pictures redrawn in place on 2026-12-14 keep their old file and point at a new one", () => {
    const manifest = JSON.parse(readFileSync(path.join(library, "manifest.json"), "utf8")) as { assets: { id: string; file: string }[] };
    const fileOf = (id: string) => manifest.assets.find((a) => a.id === id)!.file;
    const lock = readLock(library);
    for (const [id, old] of [["veh_fb_war_horse", "vehicle/veh_fb_war_horse.webp"], ["tex_road_haunted_trail", "texture/haunted/tex_road_haunted_trail.webp"], ["chr_chef", "character/chr_chef.webp"]] as const) {
      expect(fileOf(id), id).toBe(old.replace(".webp", "_r1.webp"));
      expect(lock.has(old), old).toBe(true);
    }
    // The two that were caught before a release are byte for byte what the release shipped.
    expect(lock.get("vehicle/veh_fb_war_horse.webp")!.sha256.slice(0, 12)).toBe("3893c6143442");
    expect(lock.get("texture/haunted/tex_road_haunted_trail.webp")!.sha256.slice(0, 12)).toBe("3df3cc28e79b");
  });

  it("no manifest entry points at a file that has a redraw (a retired name is never used again)", () => {
    const lock = readLock(library);
    const manifest = JSON.parse(readFileSync(path.join(library, "manifest.json"), "utf8")) as { assets: { id: string; file: string }[] };
    const retired = manifest.assets.filter((a) => lock.has(a.file.replace(/(_r\d+)?\.webp$/, "_r1.webp")) && !/_r\d+\.webp$/.test(a.file));
    expect(retired.map((a) => `${a.id}: ${a.file}`)).toEqual([]);
  });

  it("locks new files by appending, and leaves bookkeeping files out", () => {
    const dir = temp({ "character/a.webp": "one", "manifest.json": "{}", "ledger.jsonl": "", "_jobs/a.json": "{}" });
    expect(libraryFiles(dir)).toEqual(["character/a.webp"]);
    expect(appendLock(dir)).toEqual(["character/a.webp"]);
    const first = readFileSync(path.join(dir, LOCK_FILE), "utf8");
    writeFileSync(path.join(dir, "character/b.webp"), "two");
    expect(checkLock(dir)).toEqual([{ file: "character/b.webp", problem: "not locked" }]);
    expect(appendLock(dir)).toEqual(["character/b.webp"]);
    const second = readFileSync(path.join(dir, LOCK_FILE), "utf8");
    expect(second.startsWith(first)).toBe(true);
    expect(checkLock(dir)).toEqual([]);
    expect(appendLock(dir)).toEqual([]);
    expect(readFileSync(path.join(dir, LOCK_FILE), "utf8")).toBe(second);
  });

  it("refuses to record a locked file that changed or disappeared", () => {
    const dir = temp({ "character/a.webp": "one", "prop/b.webp": "two" });
    appendLock(dir);
    const before = readFileSync(path.join(dir, LOCK_FILE), "utf8");
    writeFileSync(path.join(dir, "character/a.webp"), "redrawn");
    expect(checkLock(dir)).toEqual([{ file: "character/a.webp", problem: "changed" }]);
    expect(() => appendLock(dir)).toThrow(/character\/a\.webp \(changed\)/);
    rmSync(path.join(dir, "prop/b.webp"));
    expect(checkLock(dir).map((i) => i.problem).sort()).toEqual(["changed", "missing"]);
    expect(() => appendLock(dir)).toThrow(/prop\/b\.webp \(missing\)/);
    expect(readFileSync(path.join(dir, LOCK_FILE), "utf8")).toBe(before);
  });

  it("gives a redraw of a locked picture a new file name, and the same bytes the old one", () => {
    const dir = temp({ "character/a.webp": "one" });
    const bytes = (s: string) => new TextEncoder().encode(s);
    expect(freeFile(dir, "character/a.webp", bytes("anything"))).toBe("character/a.webp"); // not locked yet
    appendLock(dir);
    expect(freeFile(dir, "character/a.webp", bytes("one"))).toBe("character/a.webp");
    expect(freeFile(dir, "character/a.webp", bytes("redrawn"))).toBe("character/a_r1.webp");
    writeFileSync(path.join(dir, "character/a_r1.webp"), "redrawn");
    appendLock(dir);
    expect(freeFile(dir, "character/a.webp", bytes("again"))).toBe("character/a_r2.webp");
    expect(freeFile(dir, "character/a_r1.webp", bytes("again"))).toBe("character/a_r2.webp");
    expect(freeFile(dir, "character/a_r1.webp", bytes("redrawn"))).toBe("character/a_r1.webp");
  });

  it("a reprocess that makes the same bytes as the newest redraw keeps it, and an entry never moves back to the retired name", () => {
    // The reviewer's case: the runner always asks with the base name.
    const dir = temp({ "vehicle/horse.webp": "released", "vehicle/horse_r1.webp": "redrawn", "character/chef.webp": "new sheet", "character/chef_r1.webp": "new sheet" });
    appendLock(dir);
    const bytes = (s: string) => new TextEncoder().encode(s);
    // Same bytes as the redraw: nothing new is written.
    expect(freeFile(dir, "vehicle/horse.webp", bytes("redrawn"))).toBe("vehicle/horse_r1.webp");
    // Another picture again: the next name.
    expect(freeFile(dir, "vehicle/horse.webp", bytes("third"))).toBe("vehicle/horse_r2.webp");
    // Even the released bytes do not bring the entry back to the base name once a redraw exists.
    expect(freeFile(dir, "vehicle/horse.webp", bytes("released"))).toBe("vehicle/horse_r2.webp");
    // The chef: the old name holds the new sheet's bytes, and the entry still stays on the new name.
    expect(freeFile(dir, "character/chef.webp", bytes("new sheet"))).toBe("character/chef_r1.webp");
  });

  it("on the real library, the three redrawn pictures resolve to their _r1 files for today's bytes", () => {
    for (const f of ["vehicle/veh_fb_war_horse", "texture/haunted/tex_road_haunted_trail", "character/chr_chef"]) {
      const now = readFileSync(path.join(library, `${f}_r1.webp`));
      expect(freeFile(library, `${f}.webp`, now), f).toBe(`${f}_r1.webp`);
    }
  });
});
