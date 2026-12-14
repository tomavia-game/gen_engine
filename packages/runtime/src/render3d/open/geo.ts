/**
 * Growable vertex arrays for chunk meshes: position, normal, uv, texture-array
 * layer and a (kind, seed) pair the world shader reads. Non-indexed
 * triangles; a quad is two of them. No three.js here so chunk geometry can be
 * built and tested in Node.
 */

/** Surface kinds the world shader treats differently. */
export const K = {
  Ground: 0,
  /** Building facade: windows light up at night. */
  Facade: 1,
  Roof: 2,
  /** Lane paint and crossings: alpha-cut decals. */
  Decal: 3,
  /** Glowing blocks (sunstone ore, lit stations). */
  Glow: 4,
  /** Trim, cornices and roof boxes. */
  Trim: 5,
  /** Rock, cliffs and solid blocks. */
  Rock: 6,
  /** The floor inside a building: hidden while it stands, an interior floor when it is cut away. */
  Floor: 7,
  /**
   * The rock underside of a floating island (skyVoid.ts): the per-vertex seed carries how deep the
   * vertex hangs (0 at the rim, 1 at the point), and the shader darkens and hazes it with depth.
   */
  Under: 8,
} as const;

export class Geo {
  pos: Float32Array;
  nrm: Float32Array;
  uv: Float32Array;
  layer: Float32Array;
  meta: Float32Array;
  n = 0;

  constructor(cap = 1024) {
    this.pos = new Float32Array(cap * 3);
    this.nrm = new Float32Array(cap * 3);
    this.uv = new Float32Array(cap * 2);
    this.layer = new Float32Array(cap);
    this.meta = new Float32Array(cap * 2);
  }

  private grow(extra: number): void {
    const need = this.n + extra;
    if (need <= this.layer.length) return;
    const cap = Math.max(need, this.layer.length * 2);
    const g = <T extends Float32Array>(a: T, k: number): Float32Array => {
      const b = new Float32Array(cap * k);
      b.set(a);
      return b;
    };
    this.pos = g(this.pos, 3);
    this.nrm = g(this.nrm, 3);
    this.uv = g(this.uv, 2);
    this.layer = g(this.layer, 1);
    this.meta = g(this.meta, 2);
  }

  /** One vertex in three's axes (x, height, sim y). */
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, w: number, layer: number, kind: number, seed: number): void {
    this.grow(1);
    const i = this.n++;
    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = y;
    this.pos[i * 3 + 2] = z;
    this.nrm[i * 3] = nx;
    this.nrm[i * 3 + 1] = ny;
    this.nrm[i * 3 + 2] = nz;
    this.uv[i * 2] = u;
    this.uv[i * 2 + 1] = w;
    this.layer[i] = layer;
    this.meta[i * 2] = kind;
    this.meta[i * 2 + 1] = seed;
  }

  /**
   * A flat-shaded quad from four corners [x, height, z, u, v], counter-clockwise
   * as seen from the side it faces. The normal comes from the corners. A sixth corner value, when
   * given, replaces `seed` for that corner (K.Under's depth).
   */
  quad(a: number[], b: number[], c: number[], d: number[], layer: number, kind: number, seed = 0): void {
    // Newell's normal from the diagonals, (c - a) x (d - b): robust for skewed (non-planar) quads.
    const px = c[0]! - a[0]!, py = c[1]! - a[1]!, pz = c[2]! - a[2]!;
    const qx = d[0]! - b[0]!, qy = d[1]! - b[1]!, qz = d[2]! - b[2]!;
    let nx = py * qz - pz * qy, ny = pz * qx - px * qz, nz = px * qy - py * qx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    for (const p of [a, b, c, a, c, d]) this.v(p[0]!, p[1]!, p[2]!, nx, ny, nz, p[3]!, p[4]!, layer, kind, p[5] ?? seed);
  }

  /** A quad with a normal per corner (smooth terrain). Corners are [x, height, z, u, v, nx, ny, nz]. */
  quadSmooth(a: number[], b: number[], c: number[], d: number[], layer: number, kind: number, seed = 0): void {
    for (const p of [a, b, c, a, c, d]) this.v(p[0]!, p[1]!, p[2]!, p[5]!, p[6]!, p[7]!, p[3]!, p[4]!, layer, kind, seed);
  }

  /** Copy trimmed to the used length. */
  arrays(): { pos: Float32Array; nrm: Float32Array; uv: Float32Array; layer: Float32Array; meta: Float32Array; count: number } {
    return {
      pos: this.pos.slice(0, this.n * 3),
      nrm: this.nrm.slice(0, this.n * 3),
      uv: this.uv.slice(0, this.n * 2),
      layer: this.layer.slice(0, this.n),
      meta: this.meta.slice(0, this.n * 2),
      count: this.n,
    };
  }
}
