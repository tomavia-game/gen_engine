import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { fixDirections } from "./directions";
import { refreshText } from "./stale";

const stored = () => parseSpec(JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-23/bundles/ronin-bridge.json", import.meta.url), "utf8")).spec);
const signOf = (s: ReturnType<typeof stored>) => s.objects.find((o) => o.id === "tribute_shrine_sign")!;

describe("the text pass sets the side a sign names (#320)", () => {
  it("the stored ronin-bridge sign says north, and a second pass changes nothing", () => {
    const s = stored();
    const r = refreshText(s, stored());
    expect(signOf(s).text).toBe("North: Maple Pass. Free the 3 bridges. Tomoe's Forge sells the Lacquered Bracer.");
    expect(r.left.some((i) => i.code === "text.wrong_direction")).toBe(false);
    expect(fixDirections(s)).toEqual([]);
  });

  it("two wrong sides in one text are both mended", () => {
    const s = stored();
    signOf(s).text = "East: Maple Pass. West: Tomoe's Forge.";
    fixDirections(s);
    expect(signOf(s).text).toBe("North: Maple Pass. Northeast: Tomoe's Forge.");
  });
});
