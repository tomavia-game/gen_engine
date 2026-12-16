import { describe, expect, it } from "vitest";
import { COVER_MIN, CoverFader, CoverIndex, SEE_THROUGH, coverFraction, coveringSprites, GHOST_PLAIN, ghostStyle, ghostAlpha, ghostTone, spriteBox, stripCover, type CoverBox } from "./cover";

/** A player-sized drawn box (about 0.7 by 1.5 tiles) standing with its feet at (x, foot). */
const hero = (x: number, foot: number): CoverBox => ({ x0: x - 0.35, x1: x + 0.35, y0: foot - 1.5, y1: foot, foot });
/** A planted bush or small tree about 1.2 tiles wide and 2.6 tall, rooted at (x, foot) like terrain/top.ts plants them (anchor at the bottom centre). */
const bush = (x: number, foot: number, w = 1.2, h = 2.6): CoverBox => ({ x0: x - w / 2, x1: x + w / 2, y0: foot - h, y1: foot, foot });

describe("coverFraction", () => {
  it("a bush rooted just south of the hero covers them (the hero stands north of it)", () => {
    // The Drowned Archive's first frame: the hero's feet at y 39.5, a bush on the solid cell below, rooted at 40.85.
    const f = coverFraction(bush(26.5, 40.85), hero(26.5, 39.5));
    expect(f).toBeGreaterThan(0.6);
  });

  it("a bush north of the hero is drawn behind them and covers nothing", () => {
    expect(coverFraction(bush(26.5, 39.2), hero(26.5, 39.5))).toBe(0);
    // Same foot line: ties do not count as in front.
    expect(coverFraction(bush(26.5, 39.5), hero(26.5, 39.5))).toBe(0);
  });

  it("partial cover is the hidden share of the hero's box", () => {
    // A low hedge (0.95 tall) rooted 0.4 south: hides the lower 0.55 of 1.5 of the box at full width.
    const f = coverFraction(bush(26.5, 39.9, 2, 0.95), hero(26.5, 39.5));
    expect(f).toBeCloseTo(0.55 / 1.5, 5);
    // Offset sideways by half the hero's width: half of that.
    expect(coverFraction(bush(26.5 + 1, 39.9, 2, 0.95), hero(26.5, 39.5))).toBeCloseTo((0.35 / 0.7) * (0.55 / 1.5), 5);
    // Touching edges only: nothing.
    expect(coverFraction(bush(26.5 + 0.35 + 0.6, 40.5), hero(26.5, 39.5))).toBe(0);
  });
});

describe("CoverIndex", () => {
  it("finds the same covering sprites as a full scan, at the region edge and with several overlapping bushes", () => {
    // A boundary band: bushes along the south edge (y 40..42) and along the west edge (x -1..1, beyond the map too).
    const boxes: CoverBox[] = [];
    for (let x = -2; x < 50; x += 0.7) boxes.push(bush(x, 40.85 + (Math.floor(x * 10) % 3) * 0.1));
    for (let y = 0; y < 42; y += 0.8) boxes.push(bush(0.3, y + 0.85), bush(-0.6, y + 0.85, 1.6, 2.8));
    const idx = new CoverIndex(boxes);
    const subjects = [hero(26.5, 39.5), hero(0.4, 20.2), hero(0.4, 39.6), hero(-0.2, 3.1), hero(30, 30), hero(26.5, 41.5)];
    for (const s of subjects) expect(idx.covering(s)).toEqual(coveringSprites(boxes, s));
    // Several overlapping bushes in front of the hero all fade, not just the nearest.
    expect(idx.covering(hero(26.5, 39.5)).length).toBeGreaterThanOrEqual(2);
    // At the west edge, bushes standing beyond the map (x < 0) count too.
    expect(idx.covering(hero(0.4, 20.2)).some((i) => boxes[i]!.x0 < 0)).toBe(true);
    // In the open, nothing; south of the band (in front of it), nothing.
    expect(idx.covering(hero(30, 30))).toEqual([]);
    expect(idx.covering(hero(26.5, 41.5 + 1.6))).toEqual([]);
  });

  it("tests only the sprites in the buckets the subject touches", () => {
    const boxes: CoverBox[] = [];
    for (let y = 0; y < 100; y++) for (let x = 0; x < 100; x++) boxes.push(bush(x + 0.5, y + 0.85));
    const idx = new CoverIndex(boxes);
    const n = idx.candidates(hero(50.5, 50.5));
    expect(n).toBeLessThan(60);
    expect(n).toBeLessThan(boxes.length / 100);
  });

  it("drops bushes below the minimum share", () => {
    const b = bush(26.5 + 0.35 + 0.55, 40.85);
    expect(coverFraction(b, hero(26.5, 39.5))).toBeLessThan(COVER_MIN);
    expect(new CoverIndex([b]).covering(hero(26.5, 39.5))).toEqual([]);
  });
});

describe("CoverFader", () => {
  const make = () => {
    const sprites = [{ alpha: 1 }, { alpha: 1 }, { alpha: 0.9 }];
    const items = [
      { sprite: sprites[0]!, box: bush(26.5, 40.85), base: 1 },
      { sprite: sprites[1]!, box: bush(27.2, 40.95), base: 1 },
      { sprite: sprites[2]!, box: bush(10, 40.85), base: 0.9 },
    ];
    return { sprites, fader: new CoverFader(items) };
  };

  it("sets the alpha outright on the first frame, so the first frame already shows the hero", () => {
    const { sprites, fader } = make();
    fader.update(1 / 60, [hero(26.5, 39.5)]);
    expect(sprites[0]!.alpha).toBe(SEE_THROUGH);
    expect(sprites[1]!.alpha).toBe(SEE_THROUGH);
    expect(sprites[2]!.alpha).toBe(0.9);
    expect(fader.playerCover).toBeGreaterThan(0.6);
  });

  it("eases back to full alpha without a jump once the hero walks out, then stops tracking", () => {
    const { sprites, fader } = make();
    fader.update(1 / 60, [hero(26.5, 39.5)]);
    let prev = sprites[0]!.alpha;
    let maxStep = 0;
    let frames = 0;
    while (sprites[0]!.alpha < 1 && frames < 600) {
      fader.update(1 / 60, [hero(26.5, 43)]);
      maxStep = Math.max(maxStep, sprites[0]!.alpha - prev);
      expect(sprites[0]!.alpha).toBeGreaterThanOrEqual(prev);
      prev = sprites[0]!.alpha;
      frames++;
    }
    expect(sprites[0]!.alpha).toBe(1);
    // Continuous: no frame moves more than about a sixth of the way at 60 fps; back within a second.
    expect(maxStep).toBeLessThan(0.12);
    expect(frames).toBeLessThan(60);
    expect(fader.fading).toBe(0);
  });

  it("covers threats and marked people as well as the player, and switched off eases everything back", () => {
    const { sprites, fader } = make();
    fader.update(1 / 60, [hero(40, 20), hero(10, 39.5)]);
    expect(sprites[2]!.alpha).toBe(SEE_THROUGH);
    expect(fader.playerCover).toBe(0);
    for (let i = 0; i < 120; i++) fader.update(1 / 60, [hero(40, 20), hero(10, 39.5)], false);
    expect(sprites[2]!.alpha).toBe(0.9);
  });
});

describe("spriteBox", () => {
  it("reads a bottom-anchored sprite, mirrored or not", () => {
    const s = { x: 640, y: 1600, zIndex: 1600, anchor: { x: 0.25, y: 1 }, scale: { x: 0.5, y: 0.5 }, texture: { width: 160, height: 256 } };
    expect(spriteBox(s, 64)).toEqual({ x0: 10 - (80 * 0.25) / 64, x1: 10 + (80 * 0.75) / 64, y0: 25 - 2, y1: 25, foot: 25 });
    const m = spriteBox({ ...s, scale: { x: -0.5, y: 0.5 } }, 64);
    expect(m.x0).toBeCloseTo(10 - (80 * 0.75) / 64, 9);
    expect(m.x1).toBeCloseTo(10 + (80 * 0.25) / 64, 9);
  });
});

describe("ghost", () => {
  it("is dark ink over bright cover and pale over dark cover", () => {
    expect(ghostTone(0.6).dark).toBe(true);
    expect(ghostTone(0.1).dark).toBe(false);
  });
  it("is hidden while nothing covers the player and strongest when a wall it cannot fade hides them", () => {
    expect(ghostAlpha(0, 0)).toBe(0);
    expect(ghostAlpha(0.2)).toBeGreaterThan(0.35);
    expect(ghostAlpha(0.9)).toBeCloseTo(0.7, 5);
    // Behind faded scenery the hero shows through already: the ghost only firms the outline.
    expect(ghostAlpha(0, 1)).toBe(0.3);
  });
});

describe("the ghost's look in the regional top view (ghostStyle)", () => {
  it("uncovered: the old pale ghost, always drawn (a hero behind a boss or a tall object shows through it)", () => {
    expect(ghostStyle(0, 0, 0.6)).toEqual({ tint: GHOST_PLAIN.tint, alpha: GHOST_PLAIN.alpha });
    expect(ghostStyle(0.04, 0.04, 0.1)).toEqual({ tint: 0xe8f0ff, alpha: 0.3 });
  });
  it("behind faded scenery: ink against the cover, at 0.3", () => {
    expect(ghostStyle(0, 0.5, 0.6)).toEqual({ tint: ghostTone(0.6).tint, alpha: 0.3 });
    expect(ghostStyle(0, 0.5, 0.1)).toEqual({ tint: ghostTone(0.1).tint, alpha: 0.3 });
    expect(ghostTone(0.6).tint).not.toBe(ghostTone(0.1).tint);
  });
  it("behind a wall strip: the old pale look for now, whatever else covers", () => {
    expect(ghostStyle(0.5, 0, 0.6)).toEqual({ tint: 0xe8f0ff, alpha: 0.3 });
    expect(ghostStyle(0.9, 0.9, 0.6)).toEqual({ tint: 0xe8f0ff, alpha: 0.3 });
  });
});

describe("the fader keeps its snap until the player is a subject", () => {
  it("an update with no subjects does not spend it", () => {
    const sprite = { alpha: 1 };
    const f = new CoverFader([{ sprite, box: { x0: 0, y0: 0, x1: 2, y1: 3, foot: 3 }, base: 1 }]);
    f.update(1 / 60, []);
    f.update(1 / 60, [{ x0: 0.5, y0: 1, x1: 1.5, y1: 2.5, foot: 2.5 }]);
    expect(sprite.alpha).toBeCloseTo(SEE_THROUGH, 5);
  });
});

describe("stripCover: wall strips in front of a subject", () => {
  // A 10 x 10 area whose reading is solid everywhere outside it, as tileAt answers.
  const solidOutside = (x: number, r: number) => (x < 0 || r < 0 || x >= 10 || r >= 10 ? 1.5 : 0);
  it("a hero on the last row is not covered by the map's outside", () => {
    expect(stripCover({ x0: 4, y0: 8, x1: 5, y1: 9.6, foot: 9.6 }, 10, 10, solidOutside)).toBe(0);
    expect(stripCover({ x0: 9.5, y0: 8, x1: 10.5, y1: 9.6, foot: 9.6 }, 10, 10, solidOutside)).toBe(0);
  });
  it("a strip on the row south of the foot line, inside the area, covers", () => {
    const strip = (x: number, r: number) => (r === 6 ? 1.5 : 0);
    expect(stripCover({ x0: 4, y0: 4, x1: 5, y1: 5.6, foot: 5.6 }, 10, 10, strip)).toBeGreaterThan(0.5);
    expect(stripCover({ x0: 4, y0: 6.2, x1: 5, y1: 7.8, foot: 7.8 }, 10, 10, strip)).toBe(0);
  });
});

