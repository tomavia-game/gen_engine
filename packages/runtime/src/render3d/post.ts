import * as THREE from "three";
import type { ArtFamily } from "@gen/spec";
import type { Tones } from "@gen/design";
import { DRAWN_GRADE_GLSL } from "../drawn/grade";

const FAMILY: Partial<Record<ArtFamily, number>> = { grit: 1, ink: 2, minimal: 3 };

const VERT = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FRAG = `
uniform sampler2D uScene;
uniform vec2 uTexel;
uniform float uFocusY, uBand, uBlur;
uniform float uSat, uCon;
uniform vec3 uShadow;
uniform float uVignette;
uniform vec3 uFlash;
uniform float uFlashAmt, uFade;
uniform float uPost;
varying vec2 vUv;
uniform sampler2D uDepth;
uniform float uFam, uFarA, uTime, uGrain, uLine, uReach;
uniform vec3 uInk, uPaper;
vec3 toSRGB(vec3 c) {
  c = max(c, 0.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
${DRAWN_GRADE_GLSL}
void main() {
  vec3 c = texture2D(uScene, vUv).rgb;
  if (uPost > 0.5) {
    // Tilt-shift: blur grows away from the band through the player.
    float d = abs(vUv.y - uFocusY);
    float r = smoothstep(uBand, uBand + 0.32, d) * uBlur;
    if (r > 0.05) {
      vec3 acc = c;
      float w = 1.0;
      for (int i = 0; i < 12; i++) {
        float a = float(i) * 2.39996;
        float rr = sqrt((float(i) + 0.5) / 12.0) * r;
        vec2 o = vec2(cos(a), sin(a)) * rr * uTexel;
        acc += texture2D(uScene, vUv + o).rgb;
        w += 1.0;
      }
      c = acc / w;
    }
    c = toSRGB(c);
    // Grade: contrast around mid grey, saturation, and a tinted lift in the shadows.
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(vec3(l), c, uSat);
    c = (c - 0.5) * uCon + 0.5;
    c = mix(c, c + uShadow * 0.12, 1.0 - smoothstep(0.0, 0.45, l));
    if (uFam > 0.5) c = drawnGrade(c, vUv);
    vec2 q = vUv - 0.5;
    c *= 1.0 - uVignette * smoothstep(0.35, 0.85, length(q * vec2(1.1, 1.0)));
  } else {
    c = toSRGB(c);
  }
  c = mix(c, vec3(0.0), uFade);
  c += uFlash * uFlashAmt;
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

export class Post3 {
  private rt: THREE.WebGLRenderTarget | null = null;
  private quad: THREE.Mesh;
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  readonly mat: THREE.ShaderMaterial;
  enabled: boolean;

  constructor(private r: THREE.WebGLRenderer, high: boolean) {
    this.enabled = high;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uScene: { value: null },
        uTexel: { value: new THREE.Vector2(1, 1) },
        uFocusY: { value: 0.45 },
        uBand: { value: 0.16 },
        uBlur: { value: 3.2 },
        uSat: { value: 1 },
        uCon: { value: 1 },
        uShadow: { value: new THREE.Color(0, 0, 0) },
        uVignette: { value: 0.32 },
        uFlash: { value: new THREE.Color(1, 1, 1) },
        uFlashAmt: { value: 0 },
        uFade: { value: 0 },
        uPost: { value: high ? 1 : 0 },
        uDepth: { value: null },
        uFam: { value: 0 },
        uFarA: { value: 1 },
        uTime: { value: 0 },
        uGrain: { value: 2 },
        uLine: { value: 2 },
        uReach: { value: 60 },
        uInk: { value: new THREE.Color(0, 0, 0) },
        uPaper: { value: new THREE.Color(1, 1, 1) },
      },
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  private family: ArtFamily | null = null;

  setFamily(family: ArtFamily, t: Tones): void {
    this.family = family;
    const u = this.mat.uniforms;
    u.uFam!.value = FAMILY[family] ?? 0;
    u.uBlur!.value = 0;
    u.uGrain!.value = t.grain;
    u.uLine!.value = t.line;
    (u.uInk!.value as THREE.Color).setStyle(t.dark, THREE.LinearSRGBColorSpace);
    (u.uPaper!.value as THREE.Color).setStyle(t.light, THREE.LinearSRGBColorSpace);
  }

  resize(w: number, h: number): void {
    if (!this.enabled) return;
    if (!this.rt) {
      this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true });
      this.rt.texture.colorSpace = THREE.LinearSRGBColorSpace;
      if (this.family) this.rt.depthTexture = new THREE.DepthTexture(w, h);
    } else this.rt.setSize(w, h);
    (this.mat.uniforms.uTexel!.value as THREE.Vector2).set(1 / w, 1 / h).multiplyScalar(Math.max(1, h / 540));
  }

  render(scene: THREE.Scene, cam: THREE.Camera, overlay?: { scene: THREE.Scene; camera: THREE.Camera } | null): void {
    const u = this.mat.uniforms;
    const over = () => {
      if (!overlay) return;
      const auto = this.r.autoClear, gl = this.family && this.enabled ? this.r.getContext() : null;
      this.r.autoClear = false;
      if (gl) gl.depthRange(0, 0.01);
      else this.r.clearDepth();
      this.r.render(overlay.scene, overlay.camera);
      if (gl) gl.depthRange(0, 1);
      this.r.autoClear = auto;
    };
    if (this.enabled && this.rt) {
      this.r.setRenderTarget(this.rt);
      this.r.render(scene, cam);
      over();
      this.r.setRenderTarget(null);
      u.uScene!.value = this.rt.texture;
      if (this.family) {
        const c = cam as THREE.PerspectiveCamera;
        u.uDepth!.value = this.rt.depthTexture;
        u.uFarA!.value = c.far / (c.far - c.near);
        u.uReach!.value = c.near;
        u.uTime!.value = (u.uTime!.value + 0.61803) % 97;
      }
      this.r.render(this.scene, this.cam);
      return;
    }
    this.r.render(scene, cam);
    over();
    if (u.uFade!.value > 0.003 || u.uFlashAmt!.value > 0.003) {
      if (!this.overlay) this.overlay = this.makeOverlay();
      const m = this.overlay.material as THREE.MeshBasicMaterial;
      const fade = u.uFade!.value as number;
      if (fade >= (u.uFlashAmt!.value as number)) {
        m.color.set(0x000000);
        m.opacity = fade;
        m.blending = THREE.NormalBlending;
      } else {
        m.color.copy(u.uFlash!.value as THREE.Color);
        m.opacity = u.uFlashAmt!.value as number;
        m.blending = THREE.AdditiveBlending;
      }
      const auto = this.r.autoClear;
      this.r.autoClear = false;
      this.r.render(this.overlayScene, this.cam);
      this.r.autoClear = auto;
    }
  }

  private overlay: THREE.Mesh | null = null;
  private overlayScene = new THREE.Scene();
  private makeOverlay(): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false }));
    m.frustumCulled = false;
    m.position.z = -0.5;
    this.overlayScene.add(m);
    return m;
  }

  dispose(): void {
    this.rt?.dispose();
    this.mat.dispose();
    this.quad.geometry.dispose();
    if (this.overlay) {
      this.overlay.geometry.dispose();
      (this.overlay.material as THREE.Material).dispose();
    }
  }
}
