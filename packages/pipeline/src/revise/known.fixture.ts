import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { settle } from "./testkit";

export function keyEarlyVale(): GameSpec {
  const s = structuredClone(settle(parseSpec(structuredClone(OPEN_FIXTURES.open_sundered_vale!))));
  s.quests.find((q) => q.id === "q5_sunkey")!.rewards.push({ do: "give_item", ref: "sunkey", n: 1, at: "", text: "" } as never);
  const ob = { ...structuredClone(s.objects[0] ?? {}), id: "old_strongbox", type: "chest", name: "Old Strongbox", region: "greenhollow", at: "", item: "sunkey", flag: "", text: "", hidden: false, look: { tags: "iron box" } } as Record<string, unknown>;
  delete ob.gate;
  s.objects.push(ob as never);
  return parseSpec(s);
}
