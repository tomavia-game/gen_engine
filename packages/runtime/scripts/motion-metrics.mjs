// The numbers of scripts/motion-check.mjs, from its per-frame records. Pure; tested in
// src/render3d/open/motionMetrics.test.ts.
//
// A record: { f, phase, seg, ms, tick, steps, speed, sx, sy, sd (sim pose), dx, dy, dd (drawn pose),
// app (apparent heading on screen: the directional view's sector angle, or the drawn heading
// against the camera; null when the vehicle is not drawn), cx, cy (camera position), cyaw (camera
// heading, sim radians; absent in 2D) }.

const DEG = 180 / Math.PI;
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const r2 = (v) => (v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v * 100) / 100);
const rms = (xs) => (xs.length ? Math.sqrt(xs.reduce((s, x) => s + x * x, 0) / xs.length) : null);
const mean = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);

/** Frames where the apparent heading steps by more than `limit` radians, per second of the phase, and the largest step (degrees). */
export function headingJumps(frames, limit = 10 / DEG, skip = new Set()) {
  let n = 0, max = 0, secs = 0;
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i], b = frames[i - 1];
    if (a.f !== b.f + 1 || skip.has(a.f) || skip.has(b.f)) continue;
    secs += a.ms / 1000;
    if (a.app === null || a.app === undefined || b.app === null || b.app === undefined) continue;
    const d = Math.abs(wrap(a.app - b.app));
    if (d > limit) n++;
    max = Math.max(max, d);
  }
  return { perSec: secs ? n / secs : null, maxDeg: max * DEG, count: n };
}

/** Second difference of a 2D track per frame: RMS (tiles) and the mean travel per frame. */
export function jitter(frames, kx, ky) {
  const d2 = [], step = [];
  for (let i = 2; i < frames.length; i++) {
    const a = frames[i], b = frames[i - 1], c = frames[i - 2];
    if ([a, b, c].some((r) => r[kx] === undefined)) continue;
    d2.push(Math.hypot(a[kx] - 2 * b[kx] + c[kx], a[ky] - 2 * b[ky] + c[ky]));
    step.push(Math.hypot(a[kx] - b[kx], a[ky] - b[ky]));
  }
  const s = mean(step);
  const j = rms(d2);
  return { rms: j, travel: s, rel: s ? j / s : null };
}

/**
 * Frames that drew nearly the same position as the frame before (under half the mean travel:
 * "dup") or jumped ahead (over one and a half times it: "skip"), and how many sim steps the frames ran.
 */
export function judder(frames) {
  const step = [];
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i], b = frames[i - 1];
    if (a.dx === undefined || b.dx === undefined) continue;
    step.push(Math.hypot(a.dx - b.dx, a.dy - b.dy));
  }
  const m = mean(step) ?? 0;
  const steps = {};
  for (const f of frames) steps[f.steps] = (steps[f.steps] ?? 0) + 1;
  return { dup: step.filter((s) => s < m * 0.5).length, skip: step.filter((s) => s > m * 1.5).length, frames: step.length, steps };
}

/** Camera heading against the vehicle's (sim) heading during a turn, the overshoot after it, and its smoothness. */
export function cameraFollow(turn, settle, moving) {
  if (!turn.length || turn[0].cyaw === undefined) return null;
  // Skip the first half second of the turn: that is the camera starting to follow, not the steady lag.
  const steady = turn.slice(Math.floor(turn.length / 6));
  const err = steady.map((f) => wrap(f.cyaw - f.sd));
  const sign = Math.sign(mean(err) || 1);
  // Overshoot: the camera past the heading after the turn, while the car runs straight (a wall
  // deflection that turns the car again ends the window: lagging that is not overshoot).
  const calm = [];
  for (let i = 0; i < settle.length; i++) {
    if (i > 0 && Math.abs(wrap(settle[i].sd - settle[i - 1].sd)) > 0.3 / DEG) break;
    calm.push(settle[i]);
  }
  const over = calm.map((f) => -sign * wrap(f.cyaw - f.sd));
  const d2 = [];
  for (let i = 2; i < moving.length; i++) d2.push(wrap(moving[i].cyaw - moving[i - 1].cyaw) - wrap(moving[i - 1].cyaw - moving[i - 2].cyaw));
  return {
    lagMeanDeg: (mean(err.map(Math.abs)) ?? 0) * DEG,
    lagMaxDeg: Math.max(...err.map(Math.abs)) * DEG,
    overshootDeg: Math.max(0, ...over) * DEG,
    yawD2RmsDeg: (rms(d2) ?? 0) * DEG,
  };
}

/**
 * Input delay after a keydown landed before frame `k`: frames until the first sim step whose input
 * differs from the step before, and until the drawn vehicle and the camera respond (`what` "move":
 * their positions; "turn": their headings).
 */
export function inputDelay(frames, steps, k, what) {
  const before = steps.filter((s) => s.f < k).at(-1);
  const first = steps.find((s) => s.f >= k && (!before || s.mx !== before.mx || s.my !== before.my || s.b !== before.b));
  const base = frames.find((f) => f.f === k - 1);
  let drawn = null, cam = null;
  if (base) {
    for (const f of frames) {
      if (f.f < k) continue;
      if (drawn === null && f.dx !== undefined) {
        const moved = what === "move" ? Math.hypot(f.dx - base.dx, f.dy - base.dy) > 1e-3 : Math.abs(wrap(f.dd - base.dd)) > 0.2 / DEG;
        if (moved) drawn = f.f - k;
      }
      // The camera: its position for the throttle, its heading for the steering.
      const camMoved = what === "move" ? f.cx !== undefined && Math.hypot(f.cx - base.cx, f.cy - base.cy) > 1e-3 : f.cyaw !== undefined && Math.abs(wrap(f.cyaw - base.cyaw)) > 0.2 / DEG;
      if (cam === null && camMoved) cam = f.f - k;
    }
  }
  return { sim: first ? first.f - k : null, drawn, camera: cam };
}

export function summarise({ view, main, judder: rates }) {
  const ph = (p) => main.frames.filter((f) => f.phase === p);
  const turn = ph("turn"), slalom = ph("slalom"), settle = ph("settle"), cruise = ph("cruise");
  const drawnSeen = main.frames.some((f) => f.app !== null && f.app !== undefined);
  const crashes = main.events.filter((e) => e.t === "crash");
  // A crash turns the car in the sim (a glancing hit swings it along the wall): not the renderer's doing.
  const near = new Set();
  for (const e of crashes) for (let f = e.f - 2; f <= e.f + 20; f++) near.add(f);
  const out = {
    view,
    frames: main.frames.length,
    crashes: crashes.length,
    crashPhases: [...new Set(crashes.map((e) => main.frames.find((f) => f.f === e.f)?.phase))],
    drawn: drawnSeen,
    jumps: drawnSeen ? { turn: headingJumps(turn, undefined, near), slalom: headingJumps(slalom, undefined, near) } : null,
    spriteViews: drawnSeen ? new Set(main.frames.filter((f) => f.sprite !== undefined).map((f) => `${f.sprite}${f.flip ? "m" : ""}`)).size : null,
    simHeadingMaxStepDeg: Math.max(0, ...main.frames.slice(1).map((f, i) => (f.sd === undefined ? 0 : Math.abs(wrap(f.sd - main.frames[i].sd)) * DEG))),
    drawnHeadingMaxStepDeg: Math.max(0, ...main.frames.slice(1).map((f, i) => (f.dd === undefined ? 0 : Math.abs(wrap(f.dd - main.frames[i].dd)) * DEG))),
    position: jitter(cruise, "dx", "dy"),
    cameraPosition: jitter(cruise, "cx", "cy"),
    camera: cameraFollow(turn, settle, [...turn, ...settle, ...slalom]),
    delay: { throttle: inputDelay(main.frames, main.steps, main.keyAt.accel, "move"), steer: inputDelay(main.frames, main.steps, main.keyAt.turn, "turn") },
    rates: {},
  };
  for (const [hz, r] of Object.entries(rates)) {
    const c = r.frames.filter((f) => f.phase === "cruise");
    out.rates[hz] = { ...judder(c), position: jitter(c, "dx", "dy"), cameraPosition: jitter(c, "cx", "cy") };
  }
  return out;
}

/** The markdown table of a report (one row per view). */
export function table(report) {
  const rows = [
    `### ${report.game} (seed ${report.seed}, ${report.vehicle}, ${report.label})`,
    "",
    "| View | Heading jumps/s turn | ... slalom | Largest heading step (deg) | Position jitter RMS (tiles/frame², rel.) | Camera jitter (rel.) | Dup/skip frames, jitter (rel.) 60 Hz | 144 Hz | 50 Hz | Cam yaw lag mean/max (deg) | Overshoot (deg) | Cam yaw d2 RMS (deg) | Delay W sim/drawn/cam (frames) | Delay A sim/drawn/cam | Crashes |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|",
  ];
  for (const [view, v] of Object.entries(report.views)) {
    const j = v.jumps;
    const js = j ? [r2(j.turn.perSec), r2(j.slalom.perSec), r2(Math.max(j.turn.maxDeg, j.slalom.maxDeg))] : ["not drawn", "not drawn", "-"];
    const ds = (hz) => (v.rates[hz] ? `${v.rates[hz].dup}/${v.rates[hz].skip} of ${v.rates[hz].frames}, jitter ${r2(v.rates[hz].position.rel)}` : "-");
    const c = v.camera;
    const d = (x) => `${x.sim ?? "-"}/${x.drawn ?? "-"}/${x.camera ?? "-"}`;
    rows.push(`| ${view} | ${js[0]} | ${js[1]} | ${js[2]} | ${v.position.rms?.toExponential(1) ?? "-"} (${r2(v.position.rel)}) | ${r2(v.cameraPosition.rel)} | ${ds(60)} | ${ds(144)} | ${ds(50)} | ${c ? `${r2(c.lagMeanDeg)} / ${r2(c.lagMaxDeg)}` : "-"} | ${c ? r2(c.overshootDeg) : "-"} | ${c ? r2(c.yawD2RmsDeg) : "-"} | ${d(v.delay.throttle)} | ${d(v.delay.steer)} | ${v.crashes}${v.crashPhases.length ? ` (${v.crashPhases.join(", ")})` : ""} |`);
  }
  return rows.join("\n") + "\n";
}
