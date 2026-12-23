import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, expectTypeOf, it } from "vitest";
import type { ControlsSummary, SimState } from "@gen/spec";
import type { ControlsChoice } from "../contracts";
import type { PlayerController } from "./controller";
import type { GameSaves } from "./saves";

const source = readFileSync(fileURLToPath(new URL("./GamePlayer.tsx", import.meta.url)), "utf8");

describe("[data-gen-player].__genPlayer", () => {
  it("is set on the element that carries data-gen-player (source level)", () => {
    const hosts = source.match(/<div\b[^>]*\bdata-gen-player=/g) ?? [];
    expect(hosts).toHaveLength(1);
    expect(hosts[0]).toMatch(/\bref=\{hostRef\}/);
    expect(source).toMatch(/const host = hostRef\.current;/);
    expect(source).toMatch(/const ctrl = new PlayerController\(/);
    expect(source).toMatch(/\(host as [^)]*__genPlayer\?: PlayerController[^)]*\)\.__genPlayer = ctrl;/);
  });

  it("is a PlayerController with state, controls, controlsSummary() and saves (type level)", () => {
    expectTypeOf<PlayerController["state"]>().toEqualTypeOf<SimState | null>();
    expectTypeOf<PlayerController["controls"]>().toEqualTypeOf<ControlsChoice | undefined>();
    expectTypeOf<PlayerController["controlsSummary"]>().toEqualTypeOf<() => ControlsSummary | null>();
    expectTypeOf<PlayerController["saves"]>().toEqualTypeOf<GameSaves | null>();
  });
});
