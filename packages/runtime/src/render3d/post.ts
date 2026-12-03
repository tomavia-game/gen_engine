/**
 * Light post-processing for the diorama look: the scene renders into a
 * multisampled target, then one full-screen pass applies a tilt-shift blur
 * (sharp band through the player, soft toward the top and bottom of the
 * frame), the palette grade (saturation, contrast, shadow tint), a vignette,
 * and the flash and fade overlays. The low quality path renders straight to
 * the canvas and only draws flash and fade when they are visible.
 */
import * as THREE from "three";

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FRAG = /* glsl */ `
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
vec3 toSRGB(vec3 c) {
  c = max(c, 0.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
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
      },
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  resize(w: number, h: number): void {
    if (!this.enabled) return;
    if (!this.rt) {
      this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true });
      this.rt.texture.colorSpace = THREE.LinearSRGBColorSpace;
    } else this.rt.setSize(w, h);
    // Blur radius in pixels scales with the screen.
    (this.mat.uniforms.uTexel!.value as THREE.Vector2).set(1 / w, 1 / h).multiplyScalar(Math.max(1, h / 540));
  }

  /**
   * Draw the scene, then (F1) an optional overlay scene over it with the depth buffer
   * cleared (first-person hands), then the post pass.
   */
  render(scene: THREE.Scene, cam: THREE.Camera, overlay?: { scene: THREE.Scene; camera: THREE.Camera } | null): void {
    const u = this.mat.uniforms;
    const over = () => {
      if (!overlay) return;
      const auto = this.r.autoClear;
      this.r.autoClear = false;
      this.r.clearDepth();
      this.r.render(overlay.scene, overlay.camera);
      this.r.autoClear = auto;
    };
    if (this.enabled && this.rt) {
      this.r.setRenderTarget(this.rt);
      this.r.render(scene, cam);
      over();
      this.r.setRenderTarget(null);
      u.uScene!.value = this.rt.texture;
      this.r.render(this.scene, this.cam);
      return;
    }
    // Low quality: straight to the canvas (three converts to sRGB), overlays only when needed.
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
