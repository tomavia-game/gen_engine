const LIFT: Record<string, number> = { grit: 0.3, ink: 0.26, minimal: 0.14 };

export const shadowLift = (family: string, night: number): number => (LIFT[family] ?? 0) * Math.max(0, Math.min(1, night));

export const DRAWN_GRADE_GLSL = `
float grainOf(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float bend(vec2 uv, vec2 o, float d) {
  float l = texture2D(uDepth, uv - o).r, r = texture2D(uDepth, uv + o).r;
  return abs(l + r - 2.0 * d) / max(1e-5, uFarA - min(d, min(l, r)));
}
float outline(vec2 uv, float wide) {
  float d = texture2D(uDepth, uv).r;
  vec2 o = uTexel * wide;
  float e = bend(uv, vec2(o.x, 0.0), d) + bend(uv, vec2(0.0, o.y), d);
  float z = uReach / max(1e-5, uFarA - d);
  return smoothstep(0.035, 0.09, e) * (1.0 - smoothstep(34.0, 90.0, z));
}
vec3 drawnGrade(vec3 c, vec2 uv) {
  vec2 px = uv / uTexel;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  if (uFam < 1.5) {
    c = mix(vec3(l), c, 0.86);
    c = mix(c, c * mix(vec3(0.94, 0.98, 1.05), vec3(1.05, 1.0, 0.93), smoothstep(0.15, 0.7, l)), 0.8);
    c = mix(c, uInk, outline(uv, 0.7) * 0.5);
    float n = grainOf(floor(px * 1.6) + fract(uTime) * 61.0) - 0.5;
    c += n * (0.022 + 0.013 * uGrain) * (1.0 - 0.5 * l);
    return c;
  }
  if (uFam < 2.5) {
    c = mix(vec3(l), c, 1.16);
    float band = smoothstep(0.1, 0.16, l) * 0.45 + smoothstep(0.24, 0.3, l) * 0.3 + smoothstep(0.46, 0.54, l) * 0.25;
    vec3 flat3 = c / max(l, 0.02) * mix(l, 0.05 + band * 0.62, 0.6);
    c = mix(uInk, flat3, smoothstep(0.05, 0.13, l));
    float hatch = smoothstep(0.62, 0.78, fract((px.x + px.y) / 7.0));
    c = mix(c, uInk, hatch * 0.55 * smoothstep(0.3, 0.16, l) * smoothstep(0.05, 0.1, l));
    return mix(c, uInk, outline(uv, 0.75 + 0.22 * uLine));
  }
  c = mix(c, c * 0.92 + 0.05, 0.6);
  return c;
}`;
