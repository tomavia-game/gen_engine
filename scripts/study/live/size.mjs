export function parseSize(text) {
  if (!text) return null;
  const m = /^(\d{2,5})x(\d{2,5})$/.exec(String(text).trim());
  if (!m) throw new Error(`bad size "${text}": expected WxH, e.g. 640x360`);
  return { w: Number(m[1]), h: Number(m[2]) };
}

const label = (z) => `${z.w}x${z.h}`;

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

export function pageClock() {
  const c = document.querySelector("[data-gen-player]")?.__genPlayer;
  return { tick: c?.state?.tick ?? null, frames: window.__study?.frames ?? null };
}

export class Sizer {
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

  get initial() {
    const z = this.play ?? this.shot;
    return { width: z.w, height: z.h };
  }

  async sample() {
    try {
      return await this.page.evaluate(pageClock);
    } catch {
      return null;
    }
  }

  async mark({ ticks = true } = {}) {
    const c = await this.sample();
    const t = this.now();
    const prev = this.last;
    this.last = { wall: t, tick: c?.tick ?? null, frames: c?.frames ?? null };
    if (!prev) return;
    const st = this.stats[this.cur];
    st.wallMs += t - prev.wall;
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

  async atShot(fn) {
    if (this.inShot) return fn();
    if (!this.play) {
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
        await this.resize("play", 1);
      } finally {
        this.inShot--;
      }
    }
  }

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
