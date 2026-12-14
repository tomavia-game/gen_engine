/**
 * The handle the study's harness reads (design review 31): the element carrying
 * `data-gen-player` has `__genPlayer`, the `PlayerController`, with `state`, `controls`,
 * `controlsSummary()` and `saves`.
 *
 * What this proves: (1) in the source of `GamePlayer.tsx` the element with `data-gen-player`
 * is the one `hostRef` points at, and the controller is assigned to that same element as
 * `__genPlayer`; (2) at the type level (checked by `pnpm --filter @gen/runtime typecheck`,
 * which includes this file) `PlayerController` has those four members with the types the
 * harness relies on.
 *
 * What it does not prove: that React renders the element and runs the effect in a browser,
 * or that the values are live during play. The repo has no DOM test environment; that part
 * is checked in the real player by step 0 of `scripts/controls-check.mjs` (and read on every
 * step of that script and of `apps/web/scripts/controls-flow.mjs`).
 */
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
    // The host element: the one div with the attribute, and it is hostRef's.
    const hosts = source.match(/<div\b[^>]*\bdata-gen-player=/g) ?? [];
    expect(hosts).toHaveLength(1);
    expect(hosts[0]).toMatch(/\bref=\{hostRef\}/);
    // The effect takes that element and assigns the controller it created to it.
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
