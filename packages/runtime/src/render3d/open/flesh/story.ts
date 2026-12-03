/**
 * M1 story: sight cones of watchers, the tail target's marker (docs/FLESHOUT.md).
 *
 * The 3D open-world renderer builds this layer once per world and calls it every frame.
 * The work package owns this file and any others it adds beside it; it does not edit
 * OpenWorld3D.ts. Returns null when the game cannot use stealth or tails, and draws
 * nothing while `state.open.stealth` is absent.
 *
 * - Sight cones lie on the ground (a fan from the watcher, as far as it sees, as wide
 *   as its cone), so they read the same from the orbit, chase and first-person
 *   cameras. They warm from amber to red as that watcher's notice fills.
 * - The tail target gets a floating marker that is green while the distance is good
 *   and amber when too close or falling behind.
 */
import * as THREE from "three";
import type { SimState, StealthView, WatcherView } from "@gen/spec";
import type { OpenExtra, OpenExtraCtx } from "../extras";
import { fadeAt, screenSize } from "./view3";

/** At most this many cones (the sim sends at most 12 watchers). */
const MAX_CONES = 12;
const LIFT = 0.07;
const CALM = new THREE.Color(0xffc94a);
const ALARM = new THREE.Color(0xff3b30);
const GOOD = new THREE.Color(0x5fe08f);
const WARN = new THREE.Color(0xffb347);

/** True when anything in the game can lead to stealth: a sneak ability, a spotted fail or a tail. */
function usesStealth(ctx: OpenExtraCtx): boolean {
  const spec = ctx.init.spec;
  if (!spec.open) return false;
  return spec.player.abilities.includes("sneak")
    || spec.quests.some((q) => q.stages.some((s) => s.objective.type === "tail" || (s.fail ?? []).some((f) => f.kind === "spotted")))
    || spec.items.some((i) => i.kind === "ability" && i.ref === "sneak")
    || JSON.stringify(spec.quests).includes("\"sneak\"");
}

/** A flat fan on the ground, apex at the origin, centred on +x (sim heading 0). */
function fan(range: number, coneDeg: number): THREE.BufferGeometry {
  const a = (Math.min(359, Math.max(1, coneDeg)) * Math.PI) / 180;
  const g = new THREE.CircleGeometry(range, Math.max(6, Math.round(coneDeg / 8)), -a / 2, a);
  g.rotateX(Math.PI / 2);
  return g;
}

interface Cone { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; key: string }

export function storyExtra(ctx: OpenExtraCtx): OpenExtra | null {
  if (!usesStealth(ctx)) return null;
  const root = new THREE.Group();
  root.name = "story";
  ctx.group.add(root);

  const cones: Cone[] = [];
  for (let i = 0; i < MAX_CONES; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: CALM.clone(), transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    mesh.visible = false;
    mesh.renderOrder = 2;
    root.add(mesh);
    cones.push({ mesh, mat, key: "" });
  }

  const markerMat = new THREE.MeshBasicMaterial({ color: GOOD.clone(), depthTest: false, transparent: true, opacity: 0.95 });
  const marker = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.6, 4), markerMat);
  marker.rotation.x = Math.PI; // point down at the target
  marker.renderOrder = 10;
  marker.visible = false;
  root.add(marker);

  let clock = 0;

  function placeCone(c: Cone, w: WatcherView): void {
    const key = `${w.range.toFixed(1)}:${Math.round(w.cone)}`;
    if (key !== c.key) {
      c.mesh.geometry.dispose();
      c.mesh.geometry = fan(w.range, w.cone);
      c.key = key;
    }
    c.mesh.position.set(w.x, ctx.ground(w.x, w.y) + LIFT, w.y);
    c.mesh.rotation.y = -w.dir;
    c.mat.color.copy(CALM).lerp(ALARM, Math.max(0, Math.min(1, w.notice)));
    // D2: a watcher beyond the chase or first-person fade band is not drawn, and neither is its cone.
    const fade = fadeAt(ctx.view(), w.x, w.y);
    c.mat.opacity = (0.16 + 0.3 * Math.max(0, Math.min(1, w.notice))) * fade;
    c.mesh.visible = fade > 0;
  }

  function placeMarker(state: SimState, s: StealthView): void {
    const e = s.target !== undefined ? state.entities.find((x) => x.id === s.target) : undefined;
    if (!e) { marker.visible = false; return; }
    const bob = Math.sin(clock * 3) * 0.12;
    const view = ctx.view();
    const h = ctx.stand(e.x, e.y) + Math.max(0, e.z ?? 0) + (e.kind === "vehicle" ? 2.6 : 2.2) + bob;
    marker.position.set(e.x, h, e.y);
    // D2: from the street the marker keeps a readable size however far the target walks ahead.
    const cam = view.camera as THREE.PerspectiveCamera;
    const d = Math.hypot(e.x - cam.position.x, h - cam.position.y, e.y - cam.position.z);
    marker.scale.setScalar(view.mode === "chase" || view.mode === "first" ? screenSize(d, cam.fov, 30, 0.6, 3) / 0.6 : 1);
    marker.rotation.y = clock * 1.5;
    markerMat.color.copy(s.tail ? WARN : GOOD);
    marker.visible = true;
  }

  return {
    prepare(state, _events, _alpha, dt) {
      clock += dt;
      const s = state.open?.stealth ?? null;
      const ws = s?.watchers ?? [];
      for (let i = 0; i < MAX_CONES; i++) {
        const w = ws[i];
        if (w) placeCone(cones[i]!, w);
        else cones[i]!.mesh.visible = false;
      }
      if (s && s.tail !== undefined) placeMarker(state, s);
      else marker.visible = false;
    },
    dispose() {
      for (const c of cones) { c.mesh.geometry.dispose(); c.mat.dispose(); }
      marker.geometry.dispose();
      markerMat.dispose();
      ctx.group.remove(root);
    },
  };
}
