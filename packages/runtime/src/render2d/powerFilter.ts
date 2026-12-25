import { Filter, GlProgram, defaultFilterVert } from "pixi.js";
import { rgb, hex } from "../assets/color";
import { POWER_GRADE_GLSL } from "../powers/grade";
import { MOOD, POWER_CODE, type PowerMood } from "../powers/mood";
import type { PowerTone } from "../powers/tone";

const fragment = `
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform highp vec4 uInputSize;
uniform highp vec4 uOutputFrame;
uniform highp vec4 uInputClamp;
${POWER_GRADE_GLSL}
void main() {
  vec2 k = uInputSize.xy / uOutputFrame.zw;
  vec2 screen = vTextureCoord * k;
  vec2 at = clamp(powerBend(screen) / k, uInputClamp.xy, uInputClamp.zw);
  vec4 c = texture(uTexture, at);
  finalColor = vec4(clamp(powerGrade(c.rgb, screen), 0.0, 1.0), c.a);
}`;

const f32 = (value: number) => ({ value, type: "f32" as const });
const v3 = () => ({ value: new Float32Array(3), type: "vec3<f32>" as const });

export class PowerFilter extends Filter {
  constructor() {
    super({
      glProgram: GlProgram.from({ vertex: defaultFilterVert, fragment, name: "gen-power" }),
      resources: {
        power: {
          uPower: f32(0), uPowFrom: f32(0), uPowTo: f32(0), uPowWave: f32(9), uPowRing: f32(0), uPowDark: f32(0), uPowRewind: f32(0), uPowBend: f32(0), uPowUp: f32(-1),
          uPowHero: { value: new Float32Array([0.5, 0.5]), type: "vec2<f32>" }, uPowAsp: f32(1.78),
          uPowMain: v3(), uPowOther: v3(), uPowDeep: v3(), uPowPale: v3(),
        },
      },
      resolution: "inherit",
    });
    this.enabled = false;
  }

  tone(t: PowerTone, deep: string, pale: string): void {
    const u = this.u;
    for (const [k, c] of [["uPowMain", t.main], ["uPowOther", t.other], ["uPowDeep", deep], ["uPowPale", pale]] as const) {
      const [r, g, b] = rgb(hex(c));
      u[k] = new Float32Array([r / 255, g / 255, b / 255]);
    }
  }

  private get u(): Record<string, unknown> {
    return (this.resources.power as { uniforms: Record<string, unknown> }).uniforms;
  }

  set(m: PowerMood, x: number, y: number, aspect: number, calm: boolean): void {
    this.enabled = m.active && !!m.power;
    if (!this.enabled) return;
    const u = this.u, [a, b] = m.span();
    u.uPower = POWER_CODE[m.power!];
    u.uPowFrom = a;
    u.uPowTo = b;
    u.uPowWave = m.wave;
    u.uPowRing = m.ring;
    u.uPowDark = m.dark;
    u.uPowRewind = m.rewind;
    u.uPowBend = calm ? 0 : MOOD.bend;
    const h = u.uPowHero as Float32Array;
    h[0] = x;
    h[1] = y;
    u.uPowAsp = aspect;
  }
}
