import * as THREE from "three";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { PALETTES } from "@gen/design";
import { ViewModel, type HeldKind } from "../src/render3d/viewmodel";
import { drawnArt } from "./drawnArt";

const KINDS: HeldKind[] = ["fists", "pistol", "rifle", "blade", "club", "bow", "wheel", "pick", "throw"];
const FAMILIES = ["storybook", "grit", "ink", "minimal"];
const canvas = document.getElementById("c") as HTMLCanvasElement;
const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
const W = canvas.clientWidth, H = canvas.clientHeight, w = W / KINDS.length, h = H / FAMILIES.length;
r.setSize(W, H, false);
r.setScissorTest(true);
FAMILIES.forEach((f, row) => {
  const q = new URLSearchParams(`family=${f}`), base = structuredClone(OPEN_FIXTURES.open_saltmarrow!), spec = { ...base, look: { ...base.look, ...drawnArt(q) } };
  const vm = new ViewModel(spec, PALETTES[0]!);
  vm.camera.aspect = w / h;
  vm.camera.updateProjectionMatrix();
  KINDS.forEach((k, i) => {
    (vm as unknown as { build(k: HeldKind): void }).build(k);
    r.setViewport(i * w, H - (row + 1) * h, w, h);
    r.setScissor(i * w, H - (row + 1) * h, w, h);
    r.setClearColor(0x59636b);
    r.clear();
    r.render(vm.scene, vm.camera);
  });
});
(window as unknown as { __ready: boolean }).__ready = true;
