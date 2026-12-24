import { appendFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { openSpec } from "../core/test-helpers";
import { ID, missionTable, printTable } from "./table";

const NO_TARGET_OK = new Set(["escape", "craft", "discover"]);

describe("both reference games: every stage is described, located and its fails stated", () => {
  for (const id of ["open_saltmarrow", "open_sundered_vale"]) {
    it(id, () => {
      const rows = missionTable(openSpec(id));
      if (process.env.MISSION_TABLE) appendFileSync(process.env.MISSION_TABLE, printTable(id, rows));
      for (const r of rows) {
        expect(r.instruction, r.stage).toMatch(/^[A-Z].*[.!]$/);
        expect(r.instruction, r.stage).not.toMatch(ID);
        expect(r.fails, r.stage).not.toMatch(ID);
        if (!NO_TARGET_OK.has(r.type)) expect(r.target, r.stage).not.toBe("");
      }
    });
  }
});
