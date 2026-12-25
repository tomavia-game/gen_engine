export const POWER_GRADE_GLSL = `
uniform float uPower, uPowFrom, uPowTo, uPowWave, uPowRing, uPowDark, uPowRewind, uPowBend, uPowUp;
uniform vec2 uPowHero;
uniform float uPowAsp;
uniform vec3 uPowMain, uPowOther, uPowDeep, uPowPale;

float powDist(vec2 uv) { return length((uv - uPowHero) * vec2(uPowAsp, 1.0)); }
vec2 powerBend(vec2 uv) {
  vec2 d = uv - uPowHero;
  float r = powDist(uv);
  float e = exp(-pow((r - uPowWave) / 0.07, 2.0)) * uPowRing;
  vec2 out_ = uv - d / max(r, 0.02) * e * uPowBend;
  return out_ - d * uPowRewind * uPowRewind * 0.05 * uPowBend * 60.0;
}
vec3 powerGrade(vec3 c, vec2 uv) {
  float r = powDist(uv);
  float k = mix(uPowFrom, uPowTo, 1.0 - smoothstep(uPowWave - 0.14, uPowWave, r));
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
  float sat = (mx - mn) / (mx + 0.001);
  float loud = smoothstep(0.55, 0.85, sat) * smoothstep(0.3, 0.6, mx);
  int p = int(uPower + 0.5);
  if (p == 1) {
    float up = (uv.y - 0.5) * uPowUp;
    vec3 t = c * mix(vec3(1.0), mix(vec3(1.16), vec3(0.74), smoothstep(-0.5, 0.5, up)), 0.9);
    t = mix(t, t * (0.62 + 0.62 * uPowMain), 0.5 * (1.0 - loud));
    t += uPowMain * 0.055 * smoothstep(0.1, -0.5, up);
    c = mix(c, t, k);
  } else if (p == 2) {
    float keep = 1.0 - smoothstep(0.1, 0.2, r);
    float g = clamp((l - 0.5) * 1.12 + 0.53, 0.0, 1.0);
    vec3 cold = mix(uPowDeep * 0.9, vec3(1.0), g) * vec3(0.92, 0.985, 1.0);
    cold = mix(vec3(g), cold, 0.55);
    c = mix(c, mix(cold, c, loud * 0.42), k * 0.94 * (1.0 - keep));
  } else if (p == 4) {
    vec3 t = l < 0.5 ? mix(uPowDeep, uPowOther * 0.92, l * 2.0) : mix(uPowOther * 0.92, uPowPale, l * 2.0 - 1.0);
    t = mix(t, vec3(1.0 - l) * uPowPale, 0.0);
    c = mix(c, mix(t, c, 0.3 + 0.35 * loud), k * 0.8);
  } else if (p == 5) {
    c *= 1.0 - k * 0.5 * smoothstep(0.3, 0.95, r);
    c = mix(c, c * (0.72 + 0.5 * uPowMain), k * 0.3 * smoothstep(0.15, 0.6, r));
  }
  c = mix(c, vec3(l) * (0.7 + 0.5 * uPowMain), uPowRewind * 0.6 * smoothstep(0.08, 0.3, r));
  c *= 1.0 - uPowDark * smoothstep(0.17, 0.52, r);
  float e = exp(-pow((r - uPowWave) / 0.022, 2.0));
  c += uPowMain * e * uPowRing * 0.55;
  return c;
}
`;
