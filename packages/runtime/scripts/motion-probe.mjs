// The in-page probe of scripts/motion-check.mjs (and its --flow mode), passed to page.evaluate:
// it must not use anything outside its own body. Once installed, `window.__motion.frame(ms, capture)`
// runs the player shell's frame function once at a virtual time step and records what was simulated
// and what was drawn (see motion-check.mjs for the fields).
export function installProbe([vid, kind]) {
  const c = document.querySelector("[data-gen-player]").__genPlayer;
  const r = c.renderer;
  const sim = c.sim;
  const M = (window.__motion = { T: 1e6, f: 0, frames: [], steps: [], events: [], adds: [], veh: vid, phase: "warm", seg: 0, kind });
  c.last = M.T;
  const step0 = sim.step.bind(sim);
  sim.step = (inp) => {
    M.steps.push({ f: M.f, tick: sim.state.tick, mx: inp.moveX, my: inp.moveY, b: inp.buttons });
    step0(inp);
  };
  const drain0 = sim.drainEvents.bind(sim);
  sim.drainEvents = () => {
    const ev = drain0();
    for (const e of ev) {
      if (e.t === "crash" || e.t === "destruct" || e.t === "shake" || (e.t === "vehicle" && e.state !== "horn")) {
        M.events.push({ f: M.f, t: e.t, id: e.id, state: e.state, speed: e.speed, other: e.other, amount: e.amount, nx: e.nx, ny: e.ny, x: e.x, y: e.y });
      }
    }
    return ev;
  };
  // GL drawing is skipped unless a frame is captured; nothing it does changes a pose.
  // 3D: the renderer's own render(). 2D: Pixi's render of the stage only (chunk textures are
  // baked with the same call to other targets and must still be drawn).
  if (kind !== "3d") {
    const pixi = r.r;
    const render0 = pixi.render.bind(pixi);
    let on = true;
    pixi.render = (x, ...rest) => (on || x !== r.stage ? render0(x, ...rest) : undefined);
    M.draw = (v) => (on = v);
  } else {
    M.draw = (on) => {
      if (on) delete r.render;
      else r.render = () => {};
    };
  }
  M.draw(false);
  const cards = r.open?.vehicles?.cards;
  if (cards) {
    const add0 = cards.add.bind(cards);
    cards.add = (tex, o) => {
      M.adds.push(o);
      add0(tex, o);
    };
  }
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  M.frame = (ms, capture) => {
    M.T += ms;
    M.adds.length = 0;
    const t0 = sim.state.tick;
    const o = r.open;
    // The yaw the vehicles are drawn against this frame (they sync before the camera moves).
    const syncYaw = o ? o.cam.yaw : 0;
    if (capture) M.draw(true);
    c.frame(M.T);
    if (capture) M.draw(false);
    const s = c.state;
    const v = s.entities.find((e) => e.id === M.veh);
    const rec = { f: M.f, phase: M.phase, seg: M.seg, ms, tick: s.tick, steps: s.tick - t0, speed: s.open?.vehicle?.speed ?? 0, maxSpeed: s.open?.vehicle?.maxSpeed ?? 0, driving: !!s.open?.vehicle };
    if (v) Object.assign(rec, { sx: v.x, sy: v.y, sd: v.dir });
    // Another entity followed by id (the parked car a crash should push).
    const tr = M.track !== undefined ? s.entities.find((e) => e.id === M.track) : null;
    if (tr) Object.assign(rec, { tx: tr.x, ty: tr.y });
    if (kind === "top") {
      // A regional top-view game: the player as simulated and as drawn (the renderer's interpolation).
      const pe = s.entities.find((e) => e.id === s.player.entity);
      const alpha = Math.max(0, Math.min(1, c.clock.acc / c.clock.dt));
      const p = r.entities?.pos?.(s.player.entity, alpha);
      if (pe) Object.assign(rec, { sx: pe.x, sy: pe.y });
      if (p) Object.assign(rec, { dx: p.x, dy: p.y });
    } else if (kind === "2d") {
      const p = r.cur?.open?.vehiclePose?.(M.veh);
      if (p) Object.assign(rec, { dx: p.x, dy: p.y, dd: p.dir, app: p.dir });
      Object.assign(rec, { cx: r.cam.x, cy: r.cam.y, trauma: r.cam.trauma });
    } else {
      const car = o.vehicles.cars.get(M.veh);
      if (car) {
        Object.assign(rec, { dx: car.x, dy: car.y, dd: car.dir });
        const add = M.adds.find((a) => a.x === car.x && a.y === car.y);
        const i = add && car.frames ? car.frames.findIndex((fr) => fr.uv === add.uv) : -1;
        // Apparent heading on screen, camera-relative (0 toward the viewer, positive to screen right):
        // the drawn view's sector for directional art, else the drawn heading against the camera.
        const fx = Math.sin(syncYaw), fy = -Math.cos(syncYaw), rx = Math.cos(syncYaw), ry = Math.sin(syncYaw);
        const hx = Math.cos(car.dir), hy = Math.sin(car.dir);
        const cont = Math.atan2(hx * rx + hy * ry, -(hx * fx + hy * fy));
        if (i >= 0) Object.assign(rec, { sprite: i, flip: add.flip, app: (add.flip ? -1 : 1) * i * (Math.PI / 4), rel: cont });
        else Object.assign(rec, { app: add ? cont : null, rel: cont });
      }
      const cam = o.cam.cam;
      const e = cam.matrixWorld.elements;
      Object.assign(rec, { cx: cam.position.x, cy: cam.position.z, cz: cam.position.y, cyaw: Math.atan2(-e[10], -e[8]), rigYaw: o.cam.yaw, mode: o.cam.mode, trauma: o.cam.trauma });
    }
    M.frames.push(rec);
    M.f++;
    return rec;
  };
  M.wrap = wrap;
  // The strip: thumbnails of captured frames on one canvas.
  M.strip = null;
  M.snap = (n) => {
    const tw = 320, th = Math.round((320 * c.canvas.height) / c.canvas.width);
    if (!M.strip) {
      M.strip = document.createElement("canvas");
      M.strip.width = tw * 4;
      M.strip.height = th * Math.ceil(n / 4);
      M.k = 0;
    }
    const g = M.strip.getContext("2d");
    const x = (M.k % 4) * tw, y = Math.floor(M.k / 4) * th;
    g.drawImage(c.canvas, x, y, tw, th);
    g.fillStyle = "rgba(0,0,0,0.6)";
    g.fillRect(x, y, 30, 16);
    g.fillStyle = "#fff";
    g.font = "12px sans-serif";
    g.fillText(String(M.k + 1), x + 6, y + 12);
    M.k++;
  };
}
