import { IdTable } from "../../../../packages/pipeline/src/compile/ids";
const t = new IdTable("object");
for (const [i, n] of [["lion_blind", "Lion Rock Photo Blind"], ["giraffe_blind", "Tall Grove Photo Blind"], ["elephant_blind", "Elephant Pool Photo Blind"], ["owl_blind", "Night Camp Photo Blind"], ["eagle_blind", "Eagle Ledge Photo Blind"]]) t.add(i, n);
for (const r of ["photo_blind", "blind", "rhino_blind", "rhino_wallow_blind", "bird_blind", "photo_blind_rhino_wallow", "tall_grove_blind", "photo_blind_tall_grove", "lion_rock_blind", "photo_blind_lion_rock", "lookout_blind"]) console.log(r, "->", t.resolve(r) || "(none)");
