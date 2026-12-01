/**
 * Build and check many synthetic specs per layout; print failures.
 *   pnpm --filter @gen/worldgen exec tsx scripts/stress.ts [count] [layout]
 */
import { buildWorld, checkWorld } from "../src/index";
import { ALL_LAYOUTS, syntheticSpec } from "../src/synthetic";

const count = Number(process.argv[2] ?? 40);
const only = process.argv[3];
let fails = 0;
const t0 = Date.now();
for (const layout of only ? [only] : ALL_LAYOUTS) {
  let bad = 0;
  for (let seed = 100; seed < 100 + count; seed++) {
    const size = (["S", "M", "L"] as const)[seed % 3];
    const difficulty = 1 + (seed % 10);
    try {
      const spec = syntheticSpec({ layout, seed, size, difficulty });
      const rep = checkWorld(spec, buildWorld(spec));
      if (!rep.ok) { bad++; console.log(`${layout} seed ${seed} ${size} d${difficulty}: ${rep.issues.slice(0, 2).map((i) => `${i.kind} ${i.what}`).join(" | ")}`); }
    } catch (e) {
      bad++;
      console.log(`${layout} seed ${seed}: THROW ${(e as Error).message.split("\n")[0]}`);
    }
  }
  fails += bad;
  console.log(`${layout}: ${count - bad}/${count} ok`);
}
console.log(`total failures ${fails} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
