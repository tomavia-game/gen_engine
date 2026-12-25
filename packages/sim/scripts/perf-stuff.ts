import { Stuff } from "@gen/spec";
import { bareSpec, game, world } from "../src/test-utils";
import { splash } from "../src/mechanics/stuff/pour";
import { fieldOf } from "../src/mechanics/stuff";

const W = 130;
const H = 90;
const map = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => (x === 0 || y === 0 || x === W - 1 || y === H - 1 ? "#" : ".")).join(""));
const kinds = ["b", "t", "o", "w", "m", "b", "o", "."];
const stuff = map.map((_, y) => Array.from({ length: W }, (_, x) => kinds[(Math.floor(x / 9) + Math.floor(y / 9) * 3) % kinds.length]!).join(""));

function ticks(withStuff: boolean): { ms: number; lit: number; smoky: number } {
  const g = game(bareSpec("top"), world({ map, ...(withStuff ? { stuff } : {}), anchors: { start: { x: 65, y: 45 } } }, "top"));
  g.d.pl.godMode = true;
  const N = 1200;
  let lit = 0;
  let smoky = 0;
  const t0 = performance.now();
  for (let t = 0; t < N; t++) {
    const f = fieldOf(g);
    if (f && t % 60 === 0) {
      for (let k = 0; k < 6; k++) splash(g, f, 5 + ((t * 7 + k * 23) % (W - 10)), 5 + ((t * 3 + k * 17) % (H - 10)), (["fire", "water", "cold", "charge", "smoke", "fire"] as const)[k]!, 1, 0, 0);
      lit = Math.max(lit, f.lit.list.length);
      smoky = Math.max(smoky, f.smoky.list.length);
    }
    g.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 });
    g.drainEvents();
  }
  return { ms: (performance.now() - t0) / N, lit, smoky };
}
ticks(true);
const bare = ticks(false);
const full = ticks(true);
console.log(JSON.stringify({ added: Math.round((full.ms - bare.ms) * 1000) / 1000, lit: full.lit, smoky: full.smoky, kinds: Object.keys(Stuff).length }));
