// Checks for live/size.mjs (--play-size) against a fake page: the resize plumbing around each screenshot,
// the clock attributed to each size, and the in-page "drawn and settled" wait against a fake document.
//   node scripts/study/live/size-check.mjs        (exit 0 when every check passes; loads no sim, no browser)
import { Sizer, parseSize, waitDrawn, pageClock, sizeLines } from "./size.mjs";

let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => {
  if (cond) pass++;
  else fail++;
  console.log(`${cond ? "pass" : "FAIL"}  ${name}${!cond && extra ? `: ${extra}` : ""}`);
};

/** A page whose viewport, sim tick and drawn frames the test moves by hand; every call is recorded. */
function fakePage({ stable = true } = {}) {
  const p = {
    vp: null, tick: 0, frames: 0, calls: [], fail: false,
    async setViewportSize(v) {
      p.vp = { ...v };
      p.calls.push(`size ${v.width}x${v.height}`);
    },
    viewportSize: () => p.vp,
    async evaluate(fn, arg) {
      if (p.fail) throw new Error("Execution context was destroyed");
      if (fn === pageClock) return { tick: p.tick, frames: p.frames };
      if (fn === waitDrawn) {
        p.calls.push(`wait ${arg.frames}`);
        p.frames += arg.frames;
        return { frames: arg.frames, stable };
      }
      throw new Error("unexpected evaluate");
    },
  };
  return p;
}

// ---- parseSize
ok("parseSize 640x360", JSON.stringify(parseSize("640x360")) === '{"w":640,"h":360}');
ok("parseSize empty is null", parseSize("") === null && parseSize(undefined) === null);
let threw = false;
try {
  parseSize("640*360");
} catch {
  threw = true;
}
ok("parseSize rejects 640*360", threw);

const SHOT = { w: 1280, h: 720 }, PLAY = { w: 640, h: 360 };

// ---- no play size: nothing is resized, fn runs as is
{
  const pg = fakePage();
  const z = new Sizer(pg, { shot: SHOT, play: null });
  const r = await z.atShot(async () => "shot.png");
  ok("no --play-size: atShot returns fn's value", r === "shot.png");
  ok("no --play-size: never resizes", pg.calls.length === 0, pg.calls.join(", "));
  ok("no --play-size: opens at the shot size", z.initial.width === 1280 && z.initial.height === 720);
  const same = new Sizer(pg, { shot: SHOT, play: { w: 1280, h: 720 } });
  ok("--play-size equal to --size is no play size", same.play === null);
}

// ---- play size: resize to the shot size, wait two frames, shoot, resize back, wait one frame
{
  const pg = fakePage();
  const z = new Sizer(pg, { shot: SHOT, play: PLAY });
  ok("opens at the play size", z.initial.width === 640 && z.initial.height === 360);
  await pg.setViewportSize(z.initial);
  pg.calls.length = 0;
  let seen = null;
  const r = await z.atShot(async () => {
    seen = { ...pg.vp };
    return "001-x.png";
  });
  ok("the shot runs at the shot size", seen?.width === 1280 && seen?.height === 720, JSON.stringify(seen));
  ok("back at the play size after", pg.vp.width === 640 && pg.vp.height === 360);
  ok("order: size up, two frames, (shot), size down, one frame", pg.calls.join(", ") === "size 1280x720, wait 2, size 640x360, wait 1", pg.calls.join(", "));
  ok("atShot returns fn's value", r === "001-x.png");

  // Nested (the wreck close-up inside its snap): one resize pair only.
  pg.calls.length = 0;
  await z.atShot(() => z.atShot(async () => "inner"));
  ok("nested atShot resizes once", pg.calls.filter((c) => c.startsWith("size")).length === 2, pg.calls.join(", "));

  // A failing shot still puts the page back.
  pg.calls.length = 0;
  let caught = false;
  try {
    await z.atShot(async () => {
      throw new Error("screenshot timed out");
    });
  } catch {
    caught = true;
  }
  ok("a throwing shot is rethrown", caught);
  ok("a throwing shot still resizes back", pg.vp.width === 640 && z.cur === "play" && z.inShot === 0);
}

// ---- the clock: wall, ticks and frames go to the size the page had while they passed
{
  const pg = fakePage();
  let now = 0;
  const z = new Sizer(pg, { shot: SHOT, play: PLAY, now: () => now });
  await z.mark(); // start
  // 60 s at the play size: 3 frames/s, 1200 ticks (20 sim s).
  now += 60000;
  pg.tick += 1200;
  pg.frames += 180;
  await z.atShot(async () => {
    // 10 s at the shot size (settle and screenshot): 60 ticks (1 sim s); the waits added 2 frames.
    now += 10000;
    pg.tick += 60;
    pg.frames += 8;
  });
  // A loaded state moves the tick back to 0 and then ahead: neither counts as play.
  now += 5000;
  pg.tick += 300;
  await z.mark();
  pg.tick = 50000;
  await z.mark({ ticks: false });
  now += 30000;
  pg.tick += 600;
  pg.frames += 90;
  await z.mark();
  pg.tick = 10; // a reload
  await z.mark();
  const sum = z.summary();
  ok("play wall = 60 + 5 + 30 s", sum.play.wallMin === +(95 / 60).toFixed(2), JSON.stringify(sum.play));
  ok("play sim = 20 + 5 + 10 s (the jump and the reload not counted)", sum.play.simSec === 35, JSON.stringify(sum.play));
  ok("shot wall = 10 s, sim 1 s", sum.shot.wallMin === +(10 / 60).toFixed(2) && sum.shot.simSec === 1, JSON.stringify(sum.shot));
  // Frames: 180 + (1 from the way back) + 90 at play size over 95 s; 2 + 8 at the shot size over 10 s.
  ok("play frames per second", sum.play.fps === +((271 * 1000) / 95000).toFixed(2), JSON.stringify(sum.play));
  ok("shot frames per second", sum.shot.fps === 1, JSON.stringify(sum.shot));
  ok("sim s per wall min at the play size", sum.play.simPerWallMin === +(35 / (95 / 60)).toFixed(2), JSON.stringify(sum.play));
  ok("resizes counted", sum.resizes === 2);

  const L = sizeLines(sum);
  ok("report: both sizes named", /played at 640x360, resized to 1280x720/.test(L[0]), L[0]);
  ok("report: a line per size with frames/s and sim s per wall min", L.some((l) => /Playing at 640x360: .* frames\/s, .* sim s per wall min/.test(l)) && L.some((l) => /Shooting at 1280x720/.test(l)), L.join(" / "));
}

// ---- a page that is navigating: marks survive, no ticks invented
{
  const pg = fakePage();
  let now = 0;
  const z = new Sizer(pg, { shot: SHOT, play: null, now: () => now });
  await z.mark();
  pg.fail = true;
  now += 1000;
  await z.mark();
  pg.fail = false;
  pg.tick = 600;
  now += 1000;
  await z.mark();
  ok("a failed sample adds wall time but no ticks", z.stats.shot.wallMs === 2000 && z.stats.shot.ticks === 0, JSON.stringify(z.stats.shot));
  const L = sizeLines(z.summary());
  ok("report without --play-size: one line at the one size", L.length === 1 && /played and shot at 1280x720/.test(L[0]), L[0]);
}

// ---- an unsettled resize is logged
{
  const pg = fakePage({ stable: false });
  const logs = [];
  const z = new Sizer(pg, { shot: SHOT, play: PLAY, log: (r) => logs.push(r) });
  await z.atShot(async () => {});
  ok("an unsettled resize is logged and counted", logs.some((l) => l.kind === "resize-unsettled" && l.to === "1280x720") && z.summary().unsettled === 2, JSON.stringify(logs));
}

// ---- waitDrawn in a fake document: waits out a layout that moves, stops when two frames agree
{
  let frame = 0;
  const widths = [640, 900, 1280, 1280, 1280, 1280];
  const queue = [];
  globalThis.requestAnimationFrame = (f) => queue.push(f);
  const host = {
    getBoundingClientRect: () => ({ width: widths[Math.min(frame, widths.length - 1)], height: 720 }),
    querySelector: () => ({ width: widths[Math.min(frame, widths.length - 1)], height: 720 }),
  };
  globalThis.document = {
    querySelector: (q) => (q === "[data-gen-player]" ? host : null),
    querySelectorAll: () => [],
  };
  const pr = waitDrawn({ frames: 2, maxFrames: 12, timeoutMs: 1000 });
  // Drive the animation frames by hand.
  for (let i = 0; i < 20 && queue.length; i++) {
    const f = queue.shift();
    f();
    frame++;
  }
  const r = await pr;
  ok("waitDrawn waits until the layout holds still", r.stable && r.frames === 4, JSON.stringify(r));

  frame = 0;
  widths.splice(0, widths.length, ...Array.from({ length: 30 }, (_, i) => 600 + i));
  queue.length = 0;
  const pr2 = waitDrawn({ frames: 2, maxFrames: 5, timeoutMs: 1000 });
  for (let i = 0; i < 20 && queue.length; i++) {
    queue.shift()();
    frame++;
  }
  const r2 = await pr2;
  ok("waitDrawn gives up after maxFrames, unstable", !r2.stable && r2.frames === 5, JSON.stringify(r2));
  delete globalThis.document;
  delete globalThis.requestAnimationFrame;
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
