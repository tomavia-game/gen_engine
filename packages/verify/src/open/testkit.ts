/** Test helpers for the open-world checks. */
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";

export type OpenFixtureName = "open_saltmarrow" | "open_sundered_vale";

export const openFixture = (name: OpenFixtureName): GameSpec => structuredClone(OPEN_FIXTURES[name]!);
