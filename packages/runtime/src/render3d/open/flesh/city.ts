/**
 * C1 city depth: fare and delivery markers, property signs (docs/FLESHOUT.md).
 *
 * The 3D open-world renderer builds this layer once per world and calls it every frame.
 * The work package owns this file and any others it adds beside it; it does not edit
 * OpenWorld3D.ts. Return null when the game does not use the system.
 *
 * - A sign over every place for sale ("For sale", its name and price; "Owned" once
 *   bought) and every job place (the job's name). Signs are camera-facing cards high
 *   over the door, so they read from the street and from the overhead camera alike.
 * - Signs are kept whole on screen (./labelFit.ts): one near the screen edge or under the
 *   HUD's corner panels is moved inward instead of being cut, one whose door is off screen or
 *   behind the camera is hidden.
 * - A sign within reading distance (SIGN_DRAW.read) is drawn over the world, so the next
 *   building never cuts it in half; when a building blocks its sightline it is dimmed (overhead)
 *   or faded out (from the street), gradually. Signs further away are depth tested as before.
 * - It stays behind the bodies nearer the camera (the player, people, vehicles): signs are drawn
 *   after the buildings and before the bodies, and a whole sign writes its depth (labelFit.ts
 *   `BODY_GROUP_ORDER`, `signWritesDepth`).
 * - A bobbing marker over the running job's target (the fare, the door, the criminal),
 *   following it when it moves, with a ring on the ground under it.
 */
import * as THREE from "three";
import type { SimState } from "@gen/spec";
import type { OpenExtra, OpenExtraCtx } from "../extras";
import { SIGN_BODY, SIGN_DRAW, SIGN_OVER, approach, fitWorldLabels, movedBy, occlusion, signDraw, signWritesDepth, type WorldLabel } from "./labelFit";
import { screenSize, withinFar } from "./view3";

/** Sign and marker heights over the ground: high for the overhead camera, at about two and a half tiles from the street (D2). */
const SIGN_H = { overhead: 4.2, horizon: 2.7 };
const MARK_H = { overhead: 3.4, horizon: 2.3 };

interface Sign {
  key: string;
  x: number;
  y: number;
  sprite: THREE.Sprite;
  tex: THREE.CanvasTexture;
  text: string;
  /** Unfitted card size for the current camera (the fit scales from it each frame). */
  sx: number;
  sy: number;
  /** Drawn opacity, following `signDraw`'s target, and whether the sign was on screen last frame. */
  alpha: number;
  seen: boolean;
}

function signCanvas(kicker: string, title: string, accent: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 160;
  const g = c.getContext("2d")!;
  g.fillStyle = "rgba(18,20,26,0.88)";
  g.beginPath();
  if (typeof g.roundRect === "function") g.roundRect(6, 6, 500, 148, 22);
  else g.rect(6, 6, 500, 148);
  g.fill();
  g.lineWidth = 6;
  g.strokeStyle = accent;
  g.stroke();
  g.textAlign = "center";
  g.fillStyle = accent;
  g.font = "bold 40px system-ui, sans-serif";
  g.fillText(kicker.toUpperCase(), 256, 58);
  g.fillStyle = "#f4f1ea";
  let size = 50;
  g.font = `bold ${size}px system-ui, sans-serif`;
  while (g.measureText(title).width > 470 && size > 26) g.font = `bold ${(size -= 2)}px system-ui, sans-serif`;
  g.fillText(title, 256, 124);
  return c;
}

function markerCanvas(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffcf3a";
  g.strokeStyle = "#1b1410";
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(64, 120);
  g.lineTo(18, 46);
  g.lineTo(44, 46);
  g.lineTo(44, 8);
  g.lineTo(84, 8);
  g.lineTo(84, 46);
  g.lineTo(110, 46);
  g.closePath();
  g.stroke();
  g.fill();
  return c;
}

export function cityExtra(ctx: OpenExtraCtx): OpenExtra | null {
  const spec = ctx.init.spec;
  const jobs = spec.jobs ?? [];
  const props = spec.properties ?? [];
  if (!spec.open || (!jobs.length && !props.length) || typeof document === "undefined") return null;
  const pois = ctx.init.area.open?.pois ?? [];
  const root = new THREE.Group();
  root.name = "city";
  ctx.group.add(root);
  const signs: Sign[] = [];

  const sign = (key: string, x: number, y: number, kicker: string, title: string, accent: string): Sign => {
    const tex = new THREE.CanvasTexture(signCanvas(kicker, title, accent));
    tex.colorSpace = THREE.SRGBColorSpace;
    // Fogged like the street it hangs in: a sign far down the road does not float clear of the haze.
    // Blended by hand in three's opaque list (labelFit.ts BODY_GROUP_ORDER): drawn after the buildings, before the bodies.
    // alphaTest keeps the card's clear corners out of the depth it writes.
    const mat = new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: !SIGN_BODY.on, fog: true, alphaTest: 0.05 });
    if (SIGN_BODY.on) {
      mat.blending = THREE.CustomBlending;
      mat.blendSrc = THREE.SrcAlphaFactor;
      mat.blendDst = THREE.OneMinusSrcAlphaFactor;
      mat.blendSrcAlpha = THREE.OneFactor;
      mat.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
    }
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(4.8, 1.5, 1);
    sprite.center.set(0.5, 0);
    sprite.position.set(x, ctx.ground(x, y) + SIGN_H.overhead, y);
    sprite.renderOrder = 5;
    root.add(sprite);
    const s = { key, sprite, tex, text: `${kicker}|${title}`, x, y, sx: 4.8, sy: 1.5, alpha: 1, seen: false };
    signs.push(s);
    return s;
  };
  const repaint = (s: Sign, kicker: string, title: string, accent: string) => {
    const text = `${kicker}|${title}`;
    if (s.text === text) return;
    s.text = text;
    s.tex.image = signCanvas(kicker, title, accent);
    s.tex.needsUpdate = true;
  };

  const doorOf = (id: string) => {
    const poi = pois.find((p) => p.id === id);
    return poi ? poi.door ?? { x: poi.x, y: poi.y } : null;
  };
  const priceSigns = new Map<string, Sign>();
  for (const p of props) {
    const d = doorOf(p.at);
    if (d) priceSigns.set(p.id, sign(`property:${p.id}`, d.x, d.y, "For sale", p.name, "#ffcf3a"));
  }
  for (const j of jobs) {
    const d = j.at ? doorOf(j.at) : null;
    if (d) sign(`job:${j.id}`, d.x, d.y + 0.01, "Side job", j.name, "#7fd1ff");
  }

  const markTex = new THREE.CanvasTexture(markerCanvas());
  markTex.colorSpace = THREE.SRGBColorSpace;
  const mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: markTex, depthTest: false, depthWrite: false, transparent: true, fog: false }));
  mark.scale.set(1.3, 1.3, 1);
  mark.renderOrder = 6;
  mark.visible = false;
  root.add(mark);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.45, 32), new THREE.MeshBasicMaterial({ color: 0xffcf3a, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  root.add(ring);
  let t = 0;

  let lastMode = "";
  const update = (state: SimState) => {
    const o = state.open;
    const view = ctx.view();
    const horizon = view.mode === "chase" || view.mode === "first";
    if ((view.mode ?? "overhead") !== lastMode) {
      lastMode = view.mode ?? "overhead";
      // From the street a sign hangs over the door at a readable height and size; from above it stands higher.
      for (const s of signs) {
        s.sprite.position.y = ctx.ground(s.x, s.y) + (horizon ? SIGN_H.horizon : SIGN_H.overhead);
        s.sx = horizon ? 3.2 : 4.8;
        s.sy = horizon ? 1.0 : 1.5;
        s.sprite.scale.set(s.sx, s.sy, 1);
      }
    }
    for (const pv of o?.properties ?? []) {
      const s = priceSigns.get(pv.id);
      if (!s) continue;
      if (pv.owned) repaint(s, pv.safehouse ? "Your safehouse" : "Owned", pv.name, "#7be08a");
      else repaint(s, `For sale: ${pv.price}`, pv.name, "#ffcf3a");
    }
    const target = o?.job && o.job.state !== "offer" ? o.job.target : null;
    const show = !!target && target.area === state.areaId;
    mark.visible = ring.visible = show;
    if (show) {
      const g = ctx.stand(target.x, target.y);
      const cam = view.camera as THREE.PerspectiveCamera;
      const c = cam.position;
      const h = g + (horizon ? MARK_H.horizon : MARK_H.overhead) + Math.sin(t * 3) * 0.2;
      // The marker shows through walls; from the street it keeps a readable size and stays inside the far plane.
      const at = horizon ? withinFar([c.x, c.y, c.z], [target.x, h, target.y], cam.far) : [target.x, h, target.y];
      mark.position.set(at[0]!, at[1]!, at[2]!);
      const s = horizon ? screenSize(Math.hypot(at[0]! - c.x, at[1]! - c.y, at[2]! - c.z), cam.fov, 46, 0.55, 5) : 1.3;
      mark.scale.set(s, s, 1);
      ring.position.set(target.x, ctx.ground(target.x, target.y) + 0.06, target.y);
    }
  };

  // After the camera moved: every sign whole inside the view, nearest first when two meet at an edge,
  // then drawn over the world or depth tested by SIGN_DRAW's rule.
  const up = new THREE.Vector3();
  const fitSigns = (dt: number) => {
    const view = ctx.view();
    const cam = view.camera;
    const c = cam.position;
    const labels: (WorldLabel & { d: number; sign: Sign })[] = signs.map((s) => {
      const p = s.sprite.position;
      return { sign: s, sprite: s.sprite, pos: [p.x, p.y, p.z] as const, sx: s.sx, sy: s.sy, cx: 0.5, cy: 0, d: (p.x - c.x) ** 2 + (p.y - c.y) ** 2 + (p.z - c.z) ** 2 };
    });
    labels.sort((a, b) => a.d - b.d);
    const fits = fitWorldLabels(cam, labels);
    // The card stands along the camera's up vector: its sightlines are sampled at its foot, middle and top.
    up.setFromMatrixColumn(cam.matrixWorld, 1).normalize();
    const mode = view.mode ?? "overhead";
    labels.forEach((l, i) => {
      const s = l.sign, m = s.sprite.material, f = fits[i];
      const moved = !!f && f.visible && movedBy(f);
      const dist = Math.hypot(s.x - view.x, s.y - view.y);
      let occ = 0;
      if (s.sprite.visible && ctx.solid && (moved || dist <= SIGN_DRAW.read)) {
        const p = s.sprite.position, h = s.sprite.scale.y;
        const pts = [0.15, 0.5, 0.85].map((k) => [p.x + up.x * h * k, p.y + up.y * h * k, p.z + up.z * h * k] as const);
        occ = occlusion([c.x, c.y, c.z], pts, (x, hh, y) => ctx.solid!(x, hh, y));
      }
      const want = SIGN_OVER.on ? signDraw(mode, dist, occ, moved) : { over: moved, alpha: 1 };
      m.depthTest = !want.over;
      // A sign that just came into view starts at its target (no fade from a stale value).
      s.alpha = s.seen && dt > 0 ? approach(s.alpha, want.alpha, dt, SIGN_DRAW.rate) : want.alpha;
      s.seen = s.sprite.visible;
      m.opacity = s.alpha;
      m.depthWrite = signWritesDepth(s.alpha);
    });
  };

  return {
    prepare(state, _events, _alpha, dt) {
      t += dt;
      update(state);
    },
    finish(_state, dt) {
      fitSigns(dt);
    },
    dispose() {
      ctx.group.remove(root);
      for (const s of signs) {
        s.tex.dispose();
        s.sprite.material.dispose();
      }
      markTex.dispose();
      mark.material.dispose();
      ring.geometry.dispose();
      (ring.material as THREE.Material).dispose();
    },
  };
}
