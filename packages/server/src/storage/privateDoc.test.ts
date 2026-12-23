import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AwsStorage } from "./aws";
import { LocalStorage } from "./local";
import { PLAY_GAME_DOC, PLAY_INDEX_DOC } from "./types";

const large = { v: 1, games: Array.from({ length: 6_000 }, (_, i) => ({ id: `game${i}`, note: "café ✓ ".repeat(12) })) };
const BAD_NAMES = ["", "../jobs/x", "a/b", ".hidden", "Upper", "a#b", "x".repeat(65)];

function local() {
  const dir = mkdtempSync(join(tmpdir(), "gen-teldoc-"));
  return { dir, storage: new LocalStorage(dir, join(dir, "lib"), "http://localhost") };
}

describe("private docs (local)", () => {
  it("round-trips a document over 400 kB, keeps each name apart, never serves it and forgets it on delete", async () => {
    const { storage } = local();
    expect(JSON.stringify(large).length).toBeGreaterThan(400_000);
    expect(await storage.getPrivateDoc(PLAY_INDEX_DOC)).toBeNull();
    await storage.putPrivateDoc(PLAY_INDEX_DOC, large);
    await storage.putPrivateDoc(PLAY_GAME_DOC("testgame0001"), { v: 1 });
    expect(await storage.getPrivateDoc(PLAY_INDEX_DOC)).toEqual(large);
    expect(await storage.getPrivateDoc(PLAY_GAME_DOC("testgame0001"))).toEqual({ v: 1 });
    expect(await storage.readPublic("../db/teldoc/playindex.json")).toBeNull();
    await storage.deletePrivateDoc(PLAY_INDEX_DOC);
    await storage.deletePrivateDoc(PLAY_INDEX_DOC);
    expect(await storage.getPrivateDoc(PLAY_INDEX_DOC)).toBeNull();
  });

  it("reads a broken file as nothing", async () => {
    const { dir, storage } = local();
    await storage.putPrivateDoc(PLAY_INDEX_DOC, { v: 1 });
    writeFileSync(join(dir, "db", "teldoc", "playindex.json"), "{not json");
    expect(await storage.getPrivateDoc(PLAY_INDEX_DOC)).toBeNull();
  });
});

describe("private doc names", () => {
  const refuse = async () => {
    throw new Error("the table was asked");
  };
  const aws = new AwsStorage({
    region: "us-east-1", tableName: "table", bucketName: "bucket", cdnBase: "https://cdn.example",
    clients: { ddb: { send: refuse } as never, s3: { send: refuse } as never },
  });
  for (const [kind, storage] of [["local", local().storage], ["aws", aws]] as const) {
    it(`refuses a name outside the pattern (${kind})`, async () => {
      for (const name of BAD_NAMES) {
        await expect(storage.putPrivateDoc(name, {})).rejects.toThrow("Invalid private doc name");
        await expect(storage.getPrivateDoc(name)).rejects.toThrow("Invalid private doc name");
        await expect(storage.deletePrivateDoc(name)).rejects.toThrow("Invalid private doc name");
      }
    });
  }
});
