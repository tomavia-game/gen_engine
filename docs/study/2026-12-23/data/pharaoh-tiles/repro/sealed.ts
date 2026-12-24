import { readFileSync } from "node:fs";
import { buildWorld } from "../../../../packages/worldgen/src/index";
import { createSim } from "../../../../packages/sim/src/index";
const b = JSON.parse(readFileSync("study-runs/f/pharaoh-tiles/bundle.json","utf8")); const spec=b.spec;
const w:any = buildWorld(spec, spec.meta.seed);
for (const a of Object.values(w.areas) as any[]) {
  const st = Object.values(a.anchors)[0] as any; const start = a.anchors.start ?? Object.entries(a.anchors).find(([k])=>k.startsWith("from:"))?.[1];
  const seen=new Set<number>(); const q=[[start.x|0,start.y|0]];
  while(q.length){const [x,y]=q.pop()!;const k=y*a.w+x;if(x<0||y<0||x>=a.w||y>=a.h||seen.has(k))continue;const t=a.tiles[k];if([1,5,6,7,8].includes(t))continue;seen.add(k);q.push([x+1,y],[x-1,y],[x,y+1],[x,y-1]);}
  for (const s of a.spawns) if (s.props?.item||s.kind==="pickup") {const x=s.x|0,y=s.y|0; const near=[[0,0],[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>seen.has((y+dy)*a.w+x+dx)); console.log(a.id, s.ref, s.props?.item??"", x, y, near?"reachable":"SEALED tile "+a.tiles[y*a.w+x]);}
}
