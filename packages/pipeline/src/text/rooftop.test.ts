import { describe, expect, it } from "vitest";
import type { GameSpec } from "@gen/spec";
import { mechanicPromiseHits, namesPhrase, readableText } from "@gen/verify";
import { compile } from "../compile/compile";
import { rebuilt, rooftopAuthored, rooftopStored } from "../compile/rooftop.testkit";
import { refreshText } from "./stale";

describe("Rooftop Express: creatures taken out are gone from the game and its text (#322)", () => {
  const taken = rooftopStored().enemies.map((e) => e.name);
  const named = (s: GameSpec) => readableText(s).filter((t) => taken.some((n) => namesPhrase(t.text, n))).map((t) => t.path);

  it("the stored game names them; built again, no line does", () => {
    expect(taken).toEqual(["Nosy Gull", "Sprinkler Spout", "Rolling Melon", "Sock Puff", "Bell Gull"]);
    expect(named(rooftopStored()).length).toBeGreaterThanOrEqual(7);
    for (const s of [compile(rooftopAuthored()).spec, rebuilt(rooftopStored()).spec]) {
      expect(s.enemies).toEqual([]);
      expect(named(s)).toEqual([]);
      refreshText(s, structuredClone(s));
      expect(named(s)).toEqual([]);
      expect(mechanicPromiseHits(s).filter((h) => h.kind === "enemy")).toEqual([]);
    }
  });
});
