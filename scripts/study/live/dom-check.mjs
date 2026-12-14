// A synthetic HUD for play-live's DOM pass (live/page.mjs domCheck), checked in a browser in seconds:
// overlapping boxes, layers of one widget, text out of its box, a line clamp, an empty button, a
// broken image, placeholder text, and HUD drawn over an open screen (z-order) or under it.
//
//   scripts/heavy.sh --browser node scripts/study/live/dom-check.mjs
import { createRequire } from "node:module";
import { domCheck } from "./page.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const html = `<!doctype html><html><body style="margin:0;width:1280px;height:720px;font:16px sans-serif">
<div class="gx-root" style="position:fixed;inset:0"><div class="gx-ui" style="position:absolute;inset:0">
  <div class="gx-bar" style="position:absolute;left:10px;top:10px;width:200px;height:12px"><div class="gx-bar-trail" style="position:absolute;inset:0;background:#c00"></div><div class="gx-bar-fill" style="position:absolute;inset:0;background:#0c0"></div></div>
  <div class="chip-a" style="position:absolute;left:10px;top:60px;width:150px;height:30px;background:#333;color:#fff">Silver Flask 0 / 6</div>
  <div class="toast" style="position:absolute;left:20px;top:70px;width:200px;height:40px;background:#555;color:#fff">The fog thins.</div>
  <div class="ovf" style="position:absolute;left:400px;top:10px;width:60px;height:20px;background:#eee;white-space:nowrap">A much too long line of text</div>
  <div class="clamp" style="position:absolute;left:600px;top:10px;width:100px;height:20px;background:#eee;overflow:hidden;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical">THEN go to the other end of the town and talk</div>
  <button class="gx-btn" style="position:absolute;left:800px;top:10px;width:40px;height:30px"></button>
  <img style="position:absolute;left:900px;top:10px;width:30px;height:30px" src="data:image/png;base64,AAAA">
  <div class="ph" style="position:absolute;left:1000px;top:10px;background:#eee">Talk to undefined about quest_3</div>
  <div class="gx-screen" style="position:absolute;inset:0;z-index:5;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center">
    <div class="gx-panel gx-modal" style="width:500px;height:400px;background:#fff">Paused<br><br>Resume</div>
  </div>
  <div class="act-chip" style="position:absolute;left:600px;top:520px;width:120px;height:24px;z-index:9;background:#222;color:#fff;pointer-events:none">Act 1 of 3</div>
  <div class="under-chip" style="position:absolute;left:500px;top:200px;width:120px;height:24px;z-index:1;background:#222;color:#fff">Under the card</div>
</div></div>
<button class="gx-prompt" style="position:fixed;left:540px;top:640px;width:200px;height:40px;z-index:10">Press Enter to begin</button>
<div class="play-data-notice" style="position:fixed;left:500px;top:630px;width:300px;height:60px;background:#ffd;z-index:20">We record how you play.</div>
<button class="gx-ow-tbtn" style="position:fixed;left:40px;top:640px;width:160px;height:40px;z-index:10">Continue</button>
</body></html>`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.setContent(html);
await page.waitForTimeout(300);
const found = await page.evaluate(domCheck, ["quest_3"]);
await browser.close();
for (const f of found) console.log(`${f.kind.padEnd(12)} ${f.what}`);
const has = (kind, re) => found.some((f) => f.kind === kind && re.test(f.what));
const expect = [
  ["over-modal", /act-chip/, true], ["over-modal", /under-chip/, false],
  ["overflow", /ovf/, true], ["truncated", /clamp/, true], ["empty", /gx-btn/, true], ["image", /data:image/, true],
  ["covers-start", /play-data-notice.*gx-prompt/, true], ["covers-start", /Continue/, false],
  ["placeholder", /undefined/, true], ["raw-id", /quest_3/, true], ["overlap", /gx-bar/, false],
];
let bad = 0;
for (const [kind, re, want] of expect) {
  const ok = has(kind, re) === want;
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${want ? "finds" : "does not find"} ${kind} ${re}`);
}
process.exit(bad ? 1 : 0);
