// Page-side navigation for play-live.mjs: how a person who can see the screen finds a way around walls.
// Self-contained functions for page.evaluate.

/**
 * A walking route over the current area's tiles (top view and open worlds), A* on the live collision
 * (`sim.solidAt`) and the built tiles (water, pits and low walls block walking; hazards cost more),
 * inside a window around both ends so a big open world stays cheap. Returns waypoints (tile centres,
 * thinned) ending at the goal, or null when there is no way inside the window.
 */
export function routeTop([from, to, margin, maxCells, opts = {}]) {
  const c = document.querySelector("[data-gen-player]")?.__genPlayer;
  const s = c?.state;
  const area = c?.builtWorld?.areas?.[s?.areaId];
  if (!area || !c.sim) return null;
  const sim = c.sim;
  const swim = (s.player.abilities || []).includes("swim");
  const x0 = Math.max(0, Math.floor(Math.min(from.x, to.x) - margin)), x1 = Math.min(area.w - 1, Math.ceil(Math.max(from.x, to.x) + margin));
  const y0 = Math.max(0, Math.floor(Math.min(from.y, to.y) - margin)), y1 = Math.min(area.h - 1, Math.ceil(Math.max(from.y, to.y) + margin));
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  if (w * h > maxCells) return null;
  const cost = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tx = x + x0, ty = y + y0;
      const t = area.tiles ? area.tiles[ty * area.w + tx] : 0;
      let k = 1;
      if (t === 1 || t === 7 || t === 6 || t === 8 || (t === 5 && !swim)) k = Infinity;
      else if (t === 4) k = 8;
      if (k !== Infinity && sim.solidAt(tx + 0.5, ty + 0.5)) k = Infinity;
      cost[y * w + x] = k;
    }
  }
  // Closed doors are solid in the grid but open when walked into (or with the key in the bag): passable,
  // at a cost, so the route goes through a door rather than finding no way at all.
  const inv = s.player.inventory || {};
  for (const sp of area.spawns || []) {
    if (sp.kind !== "object") continue;
    const def = (c.spec.objects || []).find((o) => o.id === sp.ref);
    if ((def?.type ?? sp.objectType) !== "door") continue;
    const g = sp.props?.gate ?? def?.gate;
    if (g && (g.kind === "key" || g.kind === "items") && (inv[g.ref] ?? 0) < (g.n || 1)) continue;
    if (g && g.kind !== "key" && g.kind !== "items") continue;
    const dw = sp.props?.w ?? 1, dh = sp.props?.h ?? 1;
    for (let yy = Math.floor(sp.y); yy < Math.ceil(sp.y + dh); yy++) {
      for (let xx = Math.floor(sp.x); xx < Math.ceil(sp.x + dw); xx++) {
        if (xx >= x0 && xx <= x1 && yy >= y0 && yy <= y1 && cost[(yy - y0) * w + (xx - x0)] === Infinity) cost[(yy - y0) * w + (xx - x0)] = 3;
      }
    }
  }
  const idx = (x, y) => (y - y0) * w + (x - x0);
  // Doorways to other areas that are not the marker: walking over one takes the player inside a building
  // by mistake (the Rain Courier check walked into int_b58), so routes go round them.
  for (const ex of area.exits || []) {
    const cx = ex.rect.x + ex.rect.w / 2, cy = ex.rect.y + ex.rect.h / 2;
    // The marker is this doorway (the guide points at the centre of the way out or in): keep it open.
    if (!opts.noExits && Math.hypot(cx - to.x, cy - to.y) < 1.2) continue;
    for (let yy = Math.floor(ex.rect.y); yy < Math.ceil(ex.rect.y + ex.rect.h); yy++) {
      for (let xx = Math.floor(ex.rect.x); xx < Math.ceil(ex.rect.x + ex.rect.w); xx++) {
        if (xx >= x0 && xx <= x1 && yy >= y0 && yy <= y1 && !(xx === Math.floor(from.x) && yy === Math.floor(from.y))) cost[(yy - y0) * w + (xx - x0)] = Infinity;
      }
    }
  }
  // Cells to keep out of (where the walker got blocked last time: a person standing in a doorway).
  for (const [ax, ay] of opts.avoid ?? []) if (ax >= x0 && ax <= x1 && ay >= y0 && ay <= y1 && !(ax === Math.floor(from.x) && ay === Math.floor(from.y))) cost[idx(ax, ay)] = Infinity;
  const sx = Math.floor(from.x), sy = Math.floor(from.y), gx = Math.floor(to.x), gy = Math.floor(to.y);
  if (sx < x0 || sx > x1 || sy < y0 || sy > y1) return null;
  // The goal itself may be solid (a person behind a counter, a door, a chest): accept any free cell next to it.
  const goalNear = (x, y) => Math.abs(x - gx) <= 1 && Math.abs(y - gy) <= 1;
  const n = w * h;
  const g = new Float32Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), closed = new Uint8Array(n);
  const heap = [];
  const push = (i, f) => {
    heap.push([f, i]);
    let k = heap.length - 1;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (heap[p][0] <= heap[k][0]) break;
      [heap[p], heap[k]] = [heap[k], heap[p]];
      k = p;
    }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let k = 0;
      for (;;) {
        const l = 2 * k + 1, r = l + 1;
        let m = k;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === k) break;
        [heap[m], heap[k]] = [heap[k], heap[m]];
        k = m;
      }
    }
    return top;
  };
  const si = idx(sx, sy);
  g[si] = 0;
  push(si, 0);
  let end = -1, steps = 0;
  const D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  while (heap.length && steps++ < 400000) {
    const [, i] = pop();
    if (closed[i]) continue;
    closed[i] = 1;
    const x = (i % w) + x0, y = Math.floor(i / w) + y0;
    if ((x === gx && y === gy) || (goalNear(x, y) && cost[i] < Infinity)) {
      end = i;
      break;
    }
    for (const [dx, dy, dl] of D) {
      const nx = x + dx, ny = y + dy;
      if (nx < x0 || nx > x1 || ny < y0 || ny > y1) continue;
      const j = idx(nx, ny);
      if (cost[j] === Infinity && !(nx === gx && ny === gy)) continue;
      // No cutting corners: both side cells must be free for a diagonal step.
      if (dx && dy && (cost[idx(x + dx, y)] === Infinity || cost[idx(x, y + dy)] === Infinity)) continue;
      // Keep off walls: a cell beside a wall costs a little more, so the route runs down the middle.
      let wallNear = 0;
      for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ax = nx + ex, ay = ny + ey;
        if (ax >= x0 && ax <= x1 && ay >= y0 && ay <= y1 && cost[idx(ax, ay)] === Infinity) wallNear = 0.6;
      }
      const ng = g[i] + dl * (cost[j] === Infinity ? 1 : cost[j]) + wallNear;
      if (ng < g[j]) {
        g[j] = ng;
        prev[j] = i;
        push(j, ng + Math.hypot(nx - gx, ny - gy));
      }
    }
  }
  let partial = false;
  if (end < 0) {
    if (!opts.nearest) return null;
    // The marker cannot be reached: head for the reachable cell closest to it by the way round, measured
    // from the marker outward over free cells at 1 and through walls at 8 (so a notch behind a thick wall
    // loses to a doorway), skipping approach cells that already failed.
    const far = new Float32Array(n).fill(Infinity), q = [];
    const gi = gx >= x0 && gx <= x1 && gy >= y0 && gy <= y1 ? idx(gx, gy) : -1;
    if (gi < 0) return null;
    far[gi] = 0;
    q.push([0, gi]);
    while (q.length) {
      let k = 0;
      for (let t = 1; t < q.length; t++) if (q[t][0] < q[k][0]) k = t;
      const [d, i] = q.splice(k, 1)[0];
      if (d > far[i] || d > 60) continue;
      const x = (i % w) + x0, y = Math.floor(i / w) + y0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < x0 || nx > x1 || ny < y0 || ny > y1) continue;
        const j = idx(nx, ny), nd = d + (cost[j] === Infinity ? 8 : 1);
        if (nd < far[j]) (far[j] = nd), q.push([nd, j]);
      }
    }
    const skip = new Set((opts.skipEnds ?? []).map(([a, b]) => `${a},${b}`));
    let bd = Infinity;
    for (let i = 0; i < n; i++) {
      if (!closed[i] || far[i] === Infinity) continue;
      const x = (i % w) + x0, y = Math.floor(i / w) + y0;
      if (skip.has(`${x},${y}`)) continue;
      const score = far[i] + g[i] * 0.05;
      if (score < bd) (bd = score), (end = i);
    }
    if (end < 0) return null;
    partial = true;
  }
  const cells = [];
  for (let i = end; i >= 0; i = prev[i]) cells.unshift({ x: (i % w) + x0 + 0.5, y: Math.floor(i / w) + y0 + 0.5 });
  // Every cell, so a walker following a point a couple of cells ahead never strays far off the way.
  const pts = cells.slice(1);
  // A partial route ends at its approach cell, marked so the walker knows the marker is out of reach.
  if (partial) pts.push({ ...cells[cells.length - 1], partial: true });
  else pts.push({ x: to.x, y: to.y });
  return pts;
}

/** A road route over an open world's road graph (Dijkstra), for driving: points ending at `to`. */
export function roadRoute([f, t]) {
  const c = document.querySelector("[data-gen-player]")?.__genPlayer;
  const a = c?.builtWorld?.areas?.[c.state.areaId];
  const g = a?.open?.roads;
  if (!g || !g.nodes.length) return [{ x: t.x, y: t.y }];
  const near = (p) => {
    let b = -1, bd = Infinity;
    g.nodes.forEach((n, i) => {
      const d = Math.hypot(n.x - p.x, n.y - p.y);
      if (d < bd) (bd = d), (b = i);
    });
    return b;
  };
  const s = near(f), e = near(t);
  const nb = g.nodes.map(() => []);
  for (const ed of g.edges) {
    if (ed.kind === "water") continue;
    const A = g.nodes[ed.a], C = g.nodes[ed.b];
    const len = Math.hypot(A.x - C.x, A.y - C.y) * (ed.kind === "path" ? 3 : 1);
    nb[ed.a].push([ed.b, len]);
    nb[ed.b].push([ed.a, len]);
  }
  const dist = new Float64Array(g.nodes.length).fill(Infinity), prev = new Int32Array(g.nodes.length).fill(-1), done = new Uint8Array(g.nodes.length);
  dist[s] = 0;
  for (;;) {
    let u = -1, ud = Infinity;
    for (let i = 0; i < dist.length; i++) if (!done[i] && dist[i] < ud) (ud = dist[i]), (u = i);
    if (u < 0 || u === e) break;
    done[u] = 1;
    for (const [v, l] of nb[u]) if (dist[u] + l < dist[v]) (dist[v] = dist[u] + l), (prev[v] = u);
  }
  const pts = [];
  for (let u = e; u >= 0; u = prev[u]) pts.unshift({ x: g.nodes[u].x, y: g.nodes[u].y });
  pts.push({ x: t.x, y: t.y });
  return pts;
}

/**
 * Side view: what is around the player's feet, for the jump heuristics. Probes the live collision
 * (`sim.solidAt`) and the built tiles (hazards, one-way platforms, ladders) in the facing direction.
 */
export function sideProbe([dir]) {
  const c = document.querySelector("[data-gen-player]")?.__genPlayer;
  const s = c?.state;
  const area = c?.builtWorld?.areas?.[s?.areaId];
  const pe = s?.entities.find((e) => e.id === s.player.entity);
  if (!area || !pe) return null;
  const sim = c.sim;
  const tile = (x, y) => (x < 0 || x >= area.w || y < 0 || y >= area.h ? (y >= area.h ? 0 : 1) : area.tiles[Math.floor(y) * area.w + Math.floor(x)]);
  const solid = (x, y) => sim.solidAt(x, y) || tile(x, y) === 1;
  const standable = (x, y) => solid(x, y) || tile(x, y) === 2 || tile(x, y) === 3;
  const feet = pe.y, head = pe.y - pe.h, front = pe.x + dir * (pe.w / 2 + 0.35);
  const grounded = standable(pe.x - pe.w / 2 + 0.05, feet + 0.1) || standable(pe.x + pe.w / 2 - 0.05, feet + 0.1);
  const wallAhead = solid(front, feet - 0.3) || solid(front, head + 0.2);
  // How high the wall ahead is, in tiles (0 when none).
  let wallH = 0;
  if (wallAhead) for (let k = 1; k <= 8 && solid(front, feet - k + 0.5); k++) wallH = k;
  // A gap ahead: no ground under the next tiles for several rows; hazards below count as a gap.
  let gap = 0;
  for (let k = 1; k <= 6; k++) {
    const gx = pe.x + dir * k;
    let ground = false, bad = false;
    for (let d = 0; d < 5; d++) {
      const t = tile(gx, feet + 0.1 + d);
      if (t === 4) bad = true;
      if (standable(gx, feet + 0.1 + d)) {
        ground = !bad;
        break;
      }
    }
    if (!ground) gap = k;
    else if (gap) break;
  }
  const hazardAhead = tile(pe.x + dir * 1, feet + 0.1) === 4 || tile(pe.x + dir * 1, feet - 0.4) === 4 || tile(pe.x + dir * 2, feet + 0.1) === 4;
  const ladder = tile(pe.x, feet - 0.5) === 3 || tile(pe.x, feet + 0.5) === 3;
  return { grounded, wallAhead, wallH, gap, hazardAhead, ladder, x: pe.x, y: pe.y, vx: pe.vx, vy: pe.vy };
}

/** Screen point of a world point (for aiming with the mouse), from the controller's own projection. */
export function project([x, y]) {
  const c = document.querySelector("[data-gen-player]")?.__genPlayer;
  if (!c) return null;
  const p = c.project ? c.project(x, y) : null;
  if (!p) return null;
  // HUD coordinates are relative to the player's host element.
  const b = document.querySelector("[data-gen-player]").getBoundingClientRect();
  return { x: b.left + p.x, y: b.top + p.y, visible: p.visible };
}

/**
 * Node side: where to head next along a route of cell centres (routeTop), from p. Drops the cells
 * already passed and returns the world offset to steer by: toward the next cell, with each axis
 * counted only when it is off by more than a little, so the 8-way keys go diagonal exactly when
 * both axes need it and a walker hugging one side of a corridor recentres before a corner.
 * `blocked` (no movement last time) nudges sideways off the wall.
 */
export function stepAlong(p, route, blocked = 0) {
  let ni = 0, nd = Infinity;
  for (let i = 0; i < Math.min(route.length, 14); i++) {
    const d = Math.hypot(route[i].x - p.x, route[i].y - p.y);
    if (d < nd) (nd = d), (ni = i);
  }
  // Head for the cell after the nearest one, so the point steered at is always ahead.
  route.splice(0, nd < 1.2 ? ni + 1 : ni);
  if (!route.length) route.push(p);
  const q = route[0];
  let dx = q.x - p.x, dy = q.y - p.y;
  const far = route[Math.min(route.length - 1, 3)];
  // On a straight run, look a few cells ahead for the main direction; keep the small correction.
  const mx = Math.abs(dx) > 0.22 ? dx : 0, my = Math.abs(dy) > 0.22 ? dy : 0;
  let ox = mx || (Math.abs(far.x - p.x) > 0.22 ? far.x - p.x : 0), oy = my || (Math.abs(far.y - p.y) > 0.22 ? far.y - p.y : 0);
  if (blocked) {
    // Slide: try the other axis alone, alternating.
    if (blocked % 2) ox = 0;
    else oy = 0;
    if (!ox && !oy) ox = blocked % 4 < 2 ? 1 : -1;
  }
  return { dx: ox, dy: oy, q };
}

/** Keys for a world offset with the overhead view (screen up is -y): an axis counts when non-zero. */
export function axisKeys(dx, dy) {
  const k = [];
  if (dy < 0) k.push("KeyW");
  else if (dy > 0) k.push("KeyS");
  if (dx < 0) k.push("KeyA");
  else if (dx > 0) k.push("KeyD");
  return k;
}

/**
 * Side view: a route over standing spots (page side). A spot is a column and a floor row: the tile is
 * standable (solid, one-way, ladder) and the two above it are free. Moves: walk to the next column,
 * step off and fall to the floor below, jump to a spot within the jump envelope (`sideReach`), climb a
 * ladder. Dijkstra from the player's spot to the spot nearest the target. Returns the moves, each
 * `{ x, f, how }` with how "walk" | "fall" | "jump" | "ladder", or null.
 */
export function routeSide([to, reach]) {
  const c = document.querySelector("[data-gen-player]")?.__genPlayer;
  const s = c?.state;
  const area = c?.builtWorld?.areas?.[s?.areaId];
  const pe = s?.entities.find((e) => e.id === s.player.entity);
  if (!area || !pe) return null;
  const W = area.w, H = area.h, sim = c.sim;
  const tile = (x, y) => (x < 0 || x >= W ? 1 : y < 0 ? 0 : y >= H ? 0 : area.tiles[y * W + x]);
  const solid = (x, y) => (x < 0 || x >= W ? true : y < 0 || y >= H ? false : sim.solidAt(x + 0.5, y + 0.5));
  const free = (x, y) => !solid(x, y) && tile(x, y) !== 4;
  const standable = (x, y) => solid(x, y) || tile(x, y) === 2 || tile(x, y) === 3;
  const spot = (x, f) => x >= 0 && x < W && f > 1 && f < H && standable(x, f) && tile(x, f) !== 4 && free(x, f - 1) && free(x, f - 2);
  const id = (x, f) => f * W + x;
  const floorBelow = (x, y) => {
    for (let f = Math.max(2, y); f < H; f++) {
      if (!free(x, f - 1)) return -1;
      if (spot(x, f)) return f;
    }
    return -1;
  };
  const sx = Math.floor(pe.x), sf = floorBelow(sx, Math.floor(pe.y - 0.5) + 1);
  if (sf < 0) return null;
  const tx = Math.floor(to.x), ty = Math.floor(to.y);
  const up = Math.floor(reach.climb), gap = Math.floor(reach.gap);
  const n = W * H;
  const dist = new Float32Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), how = new Array(n);
  const open = [[0, id(sx, sf)]];
  dist[id(sx, sf)] = 0;
  let best = id(sx, sf), bestD = Math.hypot(sx - tx, sf - 1 - ty);
  const push = (x, f, cost, i, h) => {
    const j = id(x, f);
    if (dist[i] + cost < dist[j]) {
      dist[j] = dist[i] + cost;
      prev[j] = i;
      how[j] = h;
      open.push([dist[j], j]);
    }
  };
  let steps = 0;
  while (open.length && steps++ < 60000) {
    let k = 0;
    for (let q = 1; q < open.length; q++) if (open[q][0] < open[k][0]) k = q;
    const [d, i] = open.splice(k, 1)[0];
    if (d > dist[i]) continue;
    const x = i % W, f = Math.floor(i / W);
    const dt = Math.hypot(x - tx, f - 1 - ty);
    if (dt < bestD) (bestD = dt), (best = i);
    if (dt < 1.5) break;
    for (const dx of [-1, 1]) {
      if (spot(x + dx, f)) push(x + dx, f, 1, i, "walk");
      else if (free(x + dx, f - 1) && free(x + dx, f - 2)) {
        const g = floorBelow(x + dx, f);
        if (g > 0) push(x + dx, g, 1 + (g - f) * 0.2, i, "fall");
      }
    }
    // Ladders: up and down the column.
    if (tile(x, f - 1) === 3 || tile(x, f) === 3) {
      for (let y = f - 1; y > 1 && (tile(x, y) === 3 || tile(x, y - 1) === 3); y--) if (spot(x, y)) push(x, y, (f - y) * 1.2, i, "ladder");
    }
    // Jumps: needs headroom over the take-off spot, and the columns between free at the higher floor's body rows.
    let head = 0;
    while (head < up + 1 && free(x, f - 3 - head)) head++;
    for (let dx = -gap; dx <= gap; dx++) {
      if (!dx) continue;
      for (let df = -Math.min(up, head); df <= 4; df++) {
        const x2 = x + dx, f2 = f + df;
        if ((Math.abs(dx) <= 1 && df === 0) || !spot(x2, f2)) continue;
        const top = Math.min(f, f2) - 1 - Math.max(0, Math.min(head, 1));
        let clear = true;
        for (let cx = Math.min(x, x2) + 1; cx < Math.max(x, x2) && clear; cx++) if (!free(cx, top) || !free(cx, top - 1)) clear = false;
        if (clear) push(x2, f2, 2 + Math.abs(dx) * 0.8 + Math.max(0, -df) * 0.6, i, "jump");
      }
    }
  }
  const moves = [];
  for (let i = best; i >= 0 && prev[i] >= 0; i = prev[i]) moves.unshift({ x: i % W, f: Math.floor(i / W), how: how[i] });
  return { moves, from: { x: sx, f: sf }, reached: bestD < 2 };
}

/** The side-view jump envelope a spec allows (tuning.ts sideEnvelope with SIDE's tables), in tiles; side-check.ts holds it to the engine. */
export function sideReach(player, abilities) {
  const tier = (t, v) => t[Math.max(1, Math.min(5, Math.round(v))) - 1];
  const run = tier([6, 7, 8, 9, 10], player.speed), jh = tier([2.6, 3.1, 3.6, 4.1, 4.6], player.jump);
  const g = (2 * jh) / 0.4 ** 2;
  const air = 0.4 + Math.sqrt((2 * jh) / (g * 1.6));
  let climb = jh, gap = run * air;
  if (abilities.includes("double_jump")) (climb += jh * 0.85), (gap += run * air * 0.8);
  if (abilities.includes("dash")) gap += 24 * 0.17;
  if (abilities.includes("glide")) gap += run * 0.8;
  // Required jumps stay within about 80% of the envelope (CLAUDE.md); plan inside it too.
  return { climb: climb * 0.85, gap: gap * 0.8 };
}
