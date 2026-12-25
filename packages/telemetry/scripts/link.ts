import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { LoadedGame } from "./bundle";
import type { Spot } from "./play";

async function bundleFile(g: LoadedGame): Promise<string> {
  if (g.file) return g.file;
  const file = join(tmpdir(), `${g.game}-bundle.json`);
  await writeFile(file, JSON.stringify({ spec: g.spec, balance: g.balance }));
  return file;
}

export async function spotLink(g: LoadedGame, at: Spot, seed: number): Promise<string[]> {
  const x = Math.floor(at.x) + 0.5;
  const y = g.spec.meta.view === "side" ? Math.floor(at.y) : Math.floor(at.y) + 0.5;
  return [
    "To look at the spot in a browser (only the place is set there, not the state of the quest):",
    `  npx tsx packages/runtime/scripts/build-games.ts --spec ${await bundleFile(g)} ${g.game}`,
    "  pnpm --filter @gen/runtime harness",
    `  http://localhost:5178/index.html?bundle=${g.game}&area=${at.area}&pos=${x},${y}&seed=${seed}&god=1&t=0&pre=4&freeze=1`,
  ];
}
