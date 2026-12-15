/**
 * Stored open worlds with one of stream K's compile-settled conditions (stages/repair.ts STORED_SETTLES), made the
 * way K's own tests make them (verify/src/open/mutations.test.ts): a chest in the first district of the survival
 * reference game holds the key a story mission hands out (open.key_early).
 */
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { settle } from "./testkit";

/** The survival reference game, as published (settle), with a story key a chest hands out early. */
export function keyEarlyVale(): GameSpec {
  const s = structuredClone(settle(parseSpec(structuredClone(OPEN_FIXTURES.open_sundered_vale!))));
  s.quests.find((q) => q.id === "q5_sunkey")!.rewards.push({ do: "give_item", ref: "sunkey", n: 1, at: "", text: "" } as never);
  const ob = { ...structuredClone(s.objects[0] ?? {}), id: "old_strongbox", type: "chest", name: "Old Strongbox", region: "greenhollow", at: "", item: "sunkey", flag: "", text: "", hidden: false, look: { tags: "iron box" } } as Record<string, unknown>;
  delete ob.gate;
  s.objects.push(ob as never);
  return parseSpec(s);
}
