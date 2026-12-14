// Page-side navigation for play-live.mjs: how a person who can see the screen finds a way around walls.
// Self-contained functions for page.evaluate.

/**
 * A walking route over the current area's tiles (top view and open worlds), A* on the live collision
 * (`sim.solidAt`) and the built tiles (water, pits and low walls block walking; hazards cost more),
 * inside a window around both ends so a big open world stays cheap. Returns waypoints (tile centres,
 * thinned) ending at the goal, or null when there is no way inside the window.
 */
export function routeTop([from, to, margin, maxCells]) {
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
  const idx = (x, y) => (y - y0) * w + (x - x0);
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
  if (end < 0) return null;
  const cells = [];
  for (let i = end; i >= 0; i = prev[i]) cells.unshift({ x: (i % w) + x0 + 0.5, y: Math.floor(i / w) + y0 + 0.5 });
  // Thin: keep a point where the direction changes.
  const pts = [];
  for (let k = 1; k < cells.length; k++) {
    const a = cells[k - 1], b = cells[k], n2 = cells[k + 1];
    if (!n2 || Math.sign(b.x - a.x) !== Math.sign(n2.x - b.x) || Math.sign(b.y - a.y) !== Math.sign(n2.y - b.y)) pts.push(b);
  }
  pts.push({ x: to.x, y: to.y });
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
