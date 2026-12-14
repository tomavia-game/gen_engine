import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { applyFit, fitLabels, fitWorldLabels, projectLabel, SCREEN_H, type Fit, type LabelBox } from "./labelFit";

const VIEW = { width: 1280, height: 720, margin: 16 };
/** A sign card 200 x 60 hung by its bottom centre, as city.ts hangs them. */
const sign = (ax: number, ay: number, extra: Partial<LabelBox> = {}): LabelBox => ({ ax, ay, behind: false, width: 200, height: 60, cx: 0.5, cy: 0, ...extra });

/** The card's box on screen after a fit. */
function boxOf(l: LabelBox, f: Fit) {
  const w = l.width * f.k, h = l.height * f.k;
  const left = l.ax - l.cx * w + f.dx, bottom = l.ay + l.cy * h + f.dy;
  return { left, right: left + w, top: bottom - h, bottom };
}
function expectInside(l: LabelBox, f: Fit, v = VIEW) {
  expect(f.visible).toBe(true);
  const b = boxOf(l, f);
  expect(b.left).toBeGreaterThanOrEqual(v.margin - 1e-6);
  expect(b.right).toBeLessThanOrEqual(v.width - v.margin + 1e-6);
  expect(b.top).toBeGreaterThanOrEqual(v.margin - 1e-6);
  expect(b.bottom).toBeLessThanOrEqual(v.height - v.margin + 1e-6);
}
const overlap = (a: ReturnType<typeof boxOf>, b: ReturnType<typeof boxOf>) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

describe("fitLabels", () => {
  it("leaves a label well inside the view exactly where it is", () => {
    const [f] = fitLabels([sign(640, 400)], VIEW);
    expect(f).toEqual({ visible: true, dx: 0, dy: 0, k: 1 });
  });

  it("moves a label at each edge and corner inward so it is whole", () => {
    const anchors: [number, number, string][] = [
      [0, 400, "left"], [5, 400, "left, just inside"], [1280, 400, "right"], [1275, 400, "right, just inside"],
      [640, 10, "top"], [640, 720, "bottom"],
      [0, 0, "top left"], [1280, 0, "top right"], [0, 720, "bottom left"], [1280, 720, "bottom right"],
    ];
    for (const [x, y, where] of anchors) {
      const l = sign(x, y);
      const [f] = fitLabels([l], VIEW);
      expect(f!.visible, where).toBe(true);
      expectInside(l, f!);
    }
    // The left one only slides right, the right one only left: no needless vertical move.
    const [left] = fitLabels([sign(0, 400)], VIEW);
    expect(left!.dx).toBeCloseTo(116);
    expect(left!.dy).toBe(0);
    const [right] = fitLabels([sign(1280, 400)], VIEW);
    expect(right!.dx).toBeCloseTo(-116);
  });

  it("hides a label whose anchor is behind the camera or off screen", () => {
    const fits = fitLabels([sign(640, 400, { behind: true }), sign(-3, 400), sign(1290, 400), sign(640, -1), sign(640, 800)], VIEW);
    expect(fits.map((f) => f.visible)).toEqual([false, false, false, false, false]);
  });

  it("shrinks a label wider than the screen to fit inside the margins", () => {
    const l = sign(640, 600, { width: 3000, height: 300 });
    const [f] = fitLabels([l], VIEW);
    expect(f!.k).toBeCloseTo((1280 - 32) / 3000);
    expectInside(l, f!);
  });

  it("stacks two labels clamped to the same spot instead of piling them up", () => {
    const a = sign(2, 400), b = sign(4, 405);
    const fits = fitLabels([a, b], VIEW);
    expectInside(a, fits[0]!);
    expectInside(b, fits[1]!);
    expect(overlap(boxOf(a, fits[0]!), boxOf(b, fits[1]!))).toBe(false);
    // The first (nearest) keeps the clamped spot; the second steps clear.
    expect(fits[0]!.dy).toBe(0);
    expect(fits[1]!.dy).not.toBe(0);
  });

  it("stacks at a corner too, and hides a clamped label when there is no room left", () => {
    const many = Array.from({ length: 30 }, (_, i) => sign(1, 700 - i));
    const fits = fitLabels(many, VIEW);
    const shown = many.map((l, i) => ({ l, f: fits[i]! })).filter((x) => x.f.visible);
    expect(shown.length).toBeGreaterThan(5);
    expect(shown.length).toBeLessThan(30);
    for (const { l, f } of shown) expectInside(l, f);
    for (let i = 0; i < shown.length; i++)
      for (let j = i + 1; j < shown.length; j++) expect(overlap(boxOf(shown[i]!.l, shown[i]!.f), boxOf(shown[j]!.l, shown[j]!.f))).toBe(false);
  });

  it("a clamped label steps clear of an unclamped one, which keeps its place", () => {
    const still = sign(130, 400); // whole at 30..230
    const edge = sign(0, 402);
    const fits = fitLabels([edge, still], VIEW);
    expect(fits[1]).toEqual({ visible: true, dx: 0, dy: 0, k: 1 });
    expect(overlap(boxOf(edge, fits[0]!), boxOf(still, fits[1]!))).toBe(false);
  });
});

describe("projectLabel and fitWorldLabels with a real camera", () => {
  const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 200);
  cam.position.set(0, 2, 10);
  cam.lookAt(0, 2, 0);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();

  it("matches three's own projection for the anchor", () => {
    const b = projectLabel(cam, [1.5, 2.5, -3], 2, 1, 0.5, 0, 16 / 9);
    const v = new THREE.Vector3(1.5, 2.5, -3).project(cam);
    expect(b.behind).toBe(false);
    expect(b.ax).toBeCloseTo((v.x * 0.5 + 0.5) * SCREEN_H * 16 / 9, 4);
    expect(b.ay).toBeCloseTo((0.5 - v.y * 0.5) * SCREEN_H, 4);
    // A card 1 unit tall at distance 13 fills 1 / (2 * 13 * tan 25deg) of the screen height.
    expect(b.height).toBeCloseTo(SCREEN_H / (2 * 13 * Math.tan((25 * Math.PI) / 180)), 3);
  });

  it("flags a point behind the camera", () => {
    expect(projectLabel(cam, [0, 2, 20], 2, 1, 0.5, 0, 16 / 9).behind).toBe(true);
  });

  it("moves a sprite at the left edge inward by its centre and keeps it whole", () => {
    // Anchor just inside the left edge at distance 10.
    const halfW = 10 * Math.tan((25 * Math.PI) / 180) * 16 / 9;
    const sprite = new THREE.Sprite();
    const pos: [number, number, number] = [-halfW * 0.98, 2, 0];
    const [f] = fitWorldLabels(cam, [{ sprite, pos, sx: 4, sy: 1, cx: 0.5, cy: 0 }]);
    expect(f!.visible).toBe(true);
    expect(f!.dx).toBeGreaterThan(0);
    expect(sprite.center.x).toBeLessThan(0.5);
    expect(sprite.scale.x).toBeCloseTo(4);
    // The quad's left corner, placed as three's sprite shader does, lands inside the margin.
    const b = projectLabel(cam, pos, 4, 1, 0.5, 0, 16 / 9);
    const left = b.ax - sprite.center.x * b.width;
    expect(left).toBeGreaterThanOrEqual(16 - 1e-6);
  });

  it("applyFit hides a sprite whose fit is hidden", () => {
    const sprite = new THREE.Sprite();
    applyFit(sprite, { visible: false, dx: 0, dy: 0, k: 1 }, sign(0, 0), 1, 1);
    expect(sprite.visible).toBe(false);
  });
});
