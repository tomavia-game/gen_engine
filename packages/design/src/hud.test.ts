import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { HUD_AUTO_KITS, HudSpec, parseSpec, type GameSpec, type HudKitId } from "@gen/spec";
import { GENRES } from "./genre_ids";
import { GENRE_HUD, chooseHud, guessGenre, hudCandidates, hudOf } from "./hud";

const base = (name: string): GameSpec => structuredClone(FIXTURES[name]!);

function retitled(spec: GameSpec, i: number): GameSpec {
  return { ...spec, meta: { ...spec.meta, title: `Game number ${i}`, seed: 1000 + i * 7919 } };
}

function spread(spec: GameSpec, hint?: { genre?: string }, n = 300): Map<HudKitId, number> {
  const seen = new Map<HudKitId, number>();
  for (let i = 0; i < n; i++) {
    const kit = chooseHud(retitled(spec, i), hint).kit;
    seen.set(kit, (seen.get(kit) ?? 0) + 1);
  }
  return seen;
}

describe("automatic HUD choice", () => {
  it("does not move when a game is renamed", () => {
    for (const name of Object.keys(FIXTURES)) {
      const spec = base(name);
      expect(chooseHud({ ...spec, meta: { ...spec.meta, title: "A New Name", tagline: "Different words" } }).kit, name).toBe(chooseHud(spec).kit);
    }
  });

  it("gives the same answer for the same game every time", () => {
    for (const name of Object.keys(FIXTURES)) {
      const a = chooseHud(base(name));
      const b = chooseHud(base(name));
      expect(a, name).toEqual(b);
      expect(HudSpec.safeParse(a).success, name).toBe(true);
    }
  });

  it("never picks the classic kit on its own", () => {
    for (const name of Object.keys(FIXTURES)) for (const [kit] of spread(base(name))) expect(kit).not.toBe("classic");
    for (const g of GENRES) expect(Object.keys(GENRE_HUD[g])).not.toContain("classic");
  });

  it("spreads games of one genre over more than one kit, none of them rare", () => {
    for (const name of Object.keys(FIXTURES)) {
      const seen = spread(base(name));
      expect(seen.size, name).toBeGreaterThanOrEqual(2);
      for (const [kit, n] of seen) expect(n, `${name} ${kit}`).toBeGreaterThanOrEqual(30);
    }
    for (const genre of GENRES) {
      const seen = spread(base("top_lanternfox"), { genre });
      expect(seen.size, genre).toBeGreaterThanOrEqual(2);
    }
  });

  it("reaches every automatic kit across the genres", () => {
    const reached = new Set<HudKitId>();
    for (const genre of GENRES) for (const name of Object.keys(FIXTURES)) for (const [kit] of spread(base(name), { genre }, 60)) reached.add(kit);
    expect([...reached].sort()).toEqual([...HUD_AUTO_KITS].sort());
  });

  it("follows the look: a pixel game leans pixel, a cosy one storybook, a first-person city in the world", () => {
    const pixel = base("side_emberwake");
    pixel.look.uiTheme = "pixel";
    pixel.look.treatment = "pixel";
    expect(hudCandidates(pixel)[0]!.kit).toBe("pixel");
    const cosy = base("top_lanternfox");
    cosy.look.uiTheme = "cozy";
    cosy.meta.tone = "cozy and gentle";
    expect(hudCandidates(cosy)[0]!.kit).toBe("storybook");
    const city = base("open_saltmarrow");
    city.meta.camera = "first";
    expect(hudCandidates(city).map((c) => c.kit)).toContain("diegetic");
  });

  it("reads the kind of game from a stored spec", () => {
    expect(guessGenre(base("open_saltmarrow"))).toBe("city_sandbox");
    expect(guessGenre(base("open_sundered_vale"))).toBe("survival_sandbox");
    expect(guessGenre(base("side_emberwake"))).toBe("action_platformer");
  });

  it("keeps a stored choice and fills what it leaves out", () => {
    const spec = base("open_saltmarrow");
    spec.meta.hud = { kit: "pixel" };
    const hud = hudOf(spec);
    expect(hud.kit).toBe("pixel");
    expect(hud.accent).toMatch(/^#[0-9a-f]{6}$/i);
    expect(hud.nav).toBe("map");
    expect(hudOf(base("side_emberwake")).nav).toBeUndefined();
  });

  it("a stored game with an unknown kit still loads and gets an automatic one", () => {
    const raw = structuredClone(FIXTURES.side_emberwake!) as unknown as { meta: Record<string, unknown> };
    raw.meta.hud = { kit: "hologram" };
    const spec = parseSpec(raw);
    expect(spec.meta.hud).toBeUndefined();
    expect(HUD_AUTO_KITS).toContain(hudOf(spec).kit);
  });
});
