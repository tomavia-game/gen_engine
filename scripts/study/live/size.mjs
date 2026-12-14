// Two viewport sizes for play-live.mjs (--play-size): the page plays at a small viewport, because software
// WebGL draws few frames a second and the player advances at most a few sim steps per drawn frame, and is
// resized to the normal shot size only while a screenshot and its DOM pass are taken, so pictures and HUD
// findings stay comparable with runs at the normal size. The Sizer also keeps the clock: wall time, sim
// ticks and drawn frames are attributed to the size the page had while they passed, so the report can say
// how fast each size played.
//
// Everything that touches the page goes through `page.setViewportSize`, `page.evaluate` and the injected
// `sample`, so the plumbing runs in Node against a fake page (size-check.mjs).

/** "640x360" -> { w: 640, h: 360 }; empty -> null. Throws on a malformed size. */
export function parseSize(text) {
  if (!text) return null;
  const m = /^(\d{2,5})x(\d{2,5})$/.exec(String(text).trim());
  if (!m) throw new Error(`bad size "${text}": expected WxH, e.g. 640x360`);
  return { w: Number(m[1]), h: Number(m[2]) };
}

const label = (z) => `${z.w}x${z.h}`;

/**
 * In the page: resolve once at least `frames` animation frames were drawn AND the layout has stopped moving
 * (the player's host box, its canvas's pixel size and the HUD's element boxes equal on two frames in a row),
 * or after `maxFrames` frames or `timeoutMs`. The player resizes its renderer from a ResizeObserver on its
 * host, and the HUD re-lays out on the same frame or the next, so two frames is the floor.
 */
export function waitDrawn(o) {
  const sig = () => {
    const host = document.querySelector("[data-gen-player]");
    if (!host) return "no-player";
    const r = host.getBoundingClientRect();
    const cv = host.querySelector("canvas");
    let n = 0, sum = 0;
    for (const el of document.querySelectorAll(".gx-ui *")) {
      const b = el.getBoundingClientRect();
      if (!b.width && !b.height) continue;
      n++;
      sum += Math.round(b.left) + Math.round(b.top) * 3 + Math.round(b.width) * 7 + Math.round(b.height) * 11;
    }
    return `${Math.round(r.width)}x${Math.round(r.height)}|${cv ? `${cv.width}x${cv.height}` : "-"}|${n}|${sum}`;
  };
  return new Promise((done) => {
    let drawn = 0, last = "", same = 0, over = false;
    const end = (stable) => {
      if (over) return;
      over = true;
      done({ frames: drawn, stable });
    };
    setTimeout(() => end(false), o.timeoutMs ?? 20000);
    const tick = () => {
      if (over) return;
      drawn++;
      const now = sig();
      same = now === last ? same + 1 : 0;
      last = now;
      if (drawn >= (o.frames ?? 2) && same >= 1) return end(true);
      if (drawn >= (o.maxFrames ?? 12)) return end(false);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

/** In the page: the sim tick and the count of frames drawn since the study's init script ran. */
export function pageClock() {
  const c = document.querySelector("[data-gen-player]")?.__genPlayer;
  return { tick: c?.state?.tick ?? null, frames: window.__study?.frames ?? null };
}

export class Sizer {
  /**
   * @param page   a Playwright page (or a fake with setViewportSize and evaluate)
   * @param o.shot the size screenshots and the DOM pass use ({w,h})
   * @param o.play the size the page plays at, or null to play at the shot size
   * @param o.now  wall clock in ms (injected for tests)
   * @param o.log  log sink for resize records
   */
  constructor(page, { shot, play = null, now = () => Date.now(), log = () => {}, wait = {} }) {
    this.page = page;
    this.shot = shot;
    this.play = play && (play.w !== shot.w || play.h !== shot.h) ? play : null;
    this.now = now;
    this.log = log;
    this.wait = { frames: 2, maxFrames: 12, timeoutMs: 20000, ...wait };
    this.cur = this.play ? "play" : "shot";
    this.last = null;
    this.inShot = 0;
    this.resizes = 0;
    this.unstable = 0;
    this.stats = { play: { wallMs: 0, ticks: 0, frames: 0 }, shot: { wallMs: 0, ticks: 0, frames: 0 } };
  }

  /** The size the browser context should open at. */
  get initial() {
    const z = this.play ?? this.shot;
    return { width: z.w, height: z.h };
  }

  async sample() {
    try {
      return await this.page.evaluate(pageClock);
    } catch {
      return null; // navigating or closed
    }
  }

  /**
   * Attribute what passed since the last mark to the current size. `ticks: false` after something that moved
   * the sim's clock without play (a loaded state, a reload): wall time and frames still count, ticks do not.
   */
  async mark({ ticks = true } = {}) {
    const c = await this.sample();
    const t = this.now();
    const prev = this.last;
    this.last = { wall: t, tick: c?.tick ?? null, frames: c?.frames ?? null };
    if (!prev) return;
    const st = this.stats[this.cur];
    st.wallMs += t - prev.wall;
    // A tick that went backwards (a reload, Sim.load) or is unknown adds nothing.
    if (ticks && c?.tick != null && prev.tick != null && c.tick > prev.tick) st.ticks += c.tick - prev.tick;
    if (c?.frames != null && prev.frames != null && c.frames > prev.frames) st.frames += c.frames - prev.frames;
  }

  async resize(to, frames) {
    const z = this[to];
    await this.page.setViewportSize({ width: z.w, height: z.h });
    this.cur = to;
    this.resizes++;
    const r = await this.page.evaluate(waitDrawn, { ...this.wait, frames }).catch(() => ({ frames: 0, stable: false }));
    if (!r.stable) {
      this.unstable++;
      this.log({ kind: "resize-unsettled", to: label(z), frames: r.frames });
    }
    return r;
  }

  /**
   * Run `fn` (take a screenshot, run the DOM pass) with the page at the shot size, then put it back at the
   * play size. Without a play size this is just `fn()`. Nested calls stay at the shot size.
   */
  async atShot(fn) {
    if (this.inShot) return fn();
    if (!this.play) {
      // One size only: still mark at every shot, so the run's sim time is counted (the first mark comes
      // before the game has a clock, and without this the next would be the last).
      await this.mark();
      return fn();
    }
    this.inShot++;
    try {
      await this.mark();
      await this.resize("shot", this.wait.frames);
      return await fn();
    } finally {
      try {
        await this.mark();
        // One frame is enough on the way back: nothing is shot at the play size, but the controller's box
        // (used by project() and the mouse aim) must have caught up before the player acts again.
        await this.resize("play", 1);
      } finally {
        this.inShot--;
      }
    }
  }

  /** Per size: its label, wall minutes, sim seconds, frames per second, sim seconds per wall minute. */
  summary() {
    const one = (k) => {
      const st = this.stats[k];
      const min = st.wallMs / 60000;
      const sec = st.ticks / 60;
      return {
        size: label(k === "play" ? this.play ?? this.shot : this.shot),
        wallMin: +min.toFixed(2),
        simSec: +sec.toFixed(1),
        fps: st.wallMs ? +((st.frames * 1000) / st.wallMs).toFixed(2) : 0,
        simPerWallMin: min ? +(sec / min).toFixed(2) : 0,
      };
    };
    return { play: this.play ? one("play") : null, shot: one("shot"), resizes: this.resizes, unsettled: this.unstable };
  }
}

/** The report header lines for the two sizes. */
export function sizeLines(sum) {
  if (!sum) return [];
  const row = (what, x) =>
    `${what} ${x.size}: ${x.wallMin} wall min, ${x.simSec} sim s, ${x.fps} frames/s, ${x.simPerWallMin} sim s per wall min`;
  if (!sum.play) return [`- Size: played and shot at ${sum.shot.size}. ${row("At", sum.shot)}`];
  const L = [`- Sizes: played at ${sum.play.size}, resized to ${sum.shot.size} for each screenshot and its DOM pass (${sum.resizes} resizes${sum.unsettled ? `, ${sum.unsettled} did not settle in time` : ""})`];
  L.push(`  - ${row("Playing at", sum.play)}`);
  L.push(`  - ${row("Shooting at", sum.shot)}`);
  const all = sum.play.wallMin + sum.shot.wallMin;
  if (all) L.push(`  - Overall: ${+((sum.play.simSec + sum.shot.simSec) / all).toFixed(2)} sim s per wall min`);
  return L;
}
