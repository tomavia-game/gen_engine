import { jumper, maxGapAt, maxRise, fullJumper } from "../src/physics";
for (const t of [1, 3, 5]) for (const ab of [[], ["dash"], ["double_jump"], ["glide"], ["double_jump", "dash"]]) {
  const j = jumper({ speed: t, jump: t }, ab); const f = fullJumper({ speed: t, jump: t }, ab);
  console.log(t, ab.join("+") || "-", "safe gap0", maxGapAt(j, 0), "gap+2", maxGapAt(j, 2), "gap-3", maxGapAt(j, -3), "rise", maxRise(j), "| full gap0", maxGapAt(f, 0), "rise", maxRise(f), "env", f.env.maxGap.toFixed(1), f.env.maxClimb.toFixed(1));
}
