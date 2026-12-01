import { FIXTURES } from "@gen/spec/fixtures";
import { Tile, type Area } from "@gen/spec";
import { jumper, maxGapAt, maxRise, canJump } from "../src/physics";
import { sideReach } from "../src/check/side";
const spec = FIXTURES.side_emberwake!;
const j = jumper(spec.player, ["dash", "wall_jump"]);
console.log("rise", maxRise(j, 2), "gap@2", maxGapAt(j, 2), canJump(j, 4, 2));
const w = 20, h = 12;
const tiles = new Array(w * h).fill(0);
for (let x = 0; x < w; x++) tiles[11 * w + x] = Tile.Solid;
for (let x = 10; x < 14; x++) tiles[9 * w + x] = Tile.OneWay; // ledge A at row 9
for (let x = 3; x < 7; x++) tiles[7 * w + x] = Tile.OneWay; // ledge B at row 7, gap 3
const area = { w, h, tiles, spawns: [] } as unknown as Area;
const r = sideReach(area, j, { abilities: new Set(["dash", "wall_jump"]), closed: new Set() }, { x: 12.5, y: 9 });
for (let y = 0; y < h; y++) { let s = ""; for (let x = 0; x < w; x++) s += r.stand.has(y * w + x) ? "S" : tiles[y * w + x] ? "#" : "."; console.log(s); }
