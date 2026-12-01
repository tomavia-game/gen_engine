import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { referenceIndex, syncReferenceDoc } from "./reference";

const doc = readFileSync(fileURLToPath(new URL("../../../docs/design/reference-games.md", import.meta.url)), "utf8");

describe("reference notes", () => {
  it("has a section for every game a card cites, with an up-to-date card list", () => {
    const { text, missing } = syncReferenceDoc(doc);
    expect(missing).toEqual([]);
    expect(text, "run: pnpm tsx packages/design/scripts/sync-reference-doc.ts").toBe(doc);
  });

  it("has no section for a game no card cites", () => {
    const index = referenceIndex();
    const headings = [...doc.matchAll(/^### (.+)$/gm)].map((m) => m[1]!.trim());
    for (const h of headings) expect(index.has(h), h).toBe(true);
  });
});
