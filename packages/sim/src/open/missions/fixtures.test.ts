/**
 * Every stage of every mission of both reference games, on the hand-built open world:
 * the instruction is one plain sentence with no ids, the target is a point in the
 * current area (or deliberately none), and the fail conditions read as plain words.
 * Each stage is reached the way a player would: the mission is taken at its giver and
 * the stages before it are finished where their targets are. The table is printed so a
 * person can read what the player would see.
 */
import { appendFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { openSpec } from "../core/test-helpers";
import { ID, missionTable, printTable } from "./table";

/**
 * Objectives that may have no single place: escape always, craft when it needs no station,
 * and discover here only: the hand-built world holds no hidden stashes (the world generator
 * places them; verify's acceptance run plays the stage on generated worlds).
 */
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
