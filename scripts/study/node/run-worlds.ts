// Compare the run worlds of a roguelite (#220): rooms, foes, rooms that shut with foes, and a hash of the tiles per area and run. node_modules/.bin/tsx scripts/study/node/run-worlds.ts <bundle.json>
import { readFileSync } from "node:fs";
import { parseSpec, runWorldSeed } from "../../../packages/spec/src/index.ts";
import { buildWorld } from "../../../packages/worldgen/src/index.ts";
const spec = parseSpec(JSON.parse(readFileSync(process.argv[2], "utf8")).spec);
const worlds = [0, 1, 2].map((r) => buildWorld(spec, runWorldSeed(spec, r)));
for (const id of Object.keys(worlds[0]!.areas)) {
  const rows = worlds.map((w, i) => {
    const a = w.areas[id]!;
    const foes = a.spawns.filter((s) => s.kind === "enemy");
    const doorRooms = new Set(a.spawns.filter((s: any) => s.kind === "object" && s.sealRoom).map((s: any) => s.sealRoom));
    const shut = a.rooms.filter((r: any) => (r.seal || doorRooms.has(r.id)) && foes.some((f: any) => f.room === r.id));
    return { run: i, rooms: a.rooms.length, foes: foes.length, shutWithFoes: shut.length, tiles: JSON.stringify(a.tiles).length, tileHash: JSON.stringify(a.tiles).split("").reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 0), beats: a.rooms.map((r: any) => r.beat).join(",") };
  });
  console.log(id, JSON.stringify(rows.map(({ beats, ...r }) => r)), "beats same:", new Set(rows.map((r) => r.beats)).size === 1);
}
