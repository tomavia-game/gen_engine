/**
 * The mend of `open.source_runs_dry` (@gen/verify open/rundry.ts; Last Ferry Out, round D): a material a story
 * stage of the survival loop needs that only sources that run out give, while every lasting source needs it
 * first. The smallest true mend gives the material one lasting source that needs nothing: the natural block
 * that drops it where the story starts is mined by hand. The block the stage's own line names is taken first
 * ("Gather 6 Scrap from Scrap Heaps"), else the easiest. The tools the game wrote keep their use on every other
 * block. When no such block grows where the story starts, nothing is changed and the check stays an error.
 */
import type { GameSpec } from "@gen/spec";
import { lastingBlocks, runsDry } from "@gen/verify";

type Spec = Parameters<typeof runsDry>[0];

export function settleRunsDry(s: Spec, fix: (m: string) => void): void {
  for (let guard = 0; guard < 8; guard++) {
    const d = runsDry(s)[0];
    if (!d) return;
    const material = d.materials[0]!;
    const ids = lastingBlocks(s, material);
    const line = s.quests[d.qi]!.stages[d.si]!.text.toLowerCase();
    const blocks = (s.blocks ?? []) as NonNullable<GameSpec["blocks"]>;
    const named = ids.find((id) => { const b = blocks.find((x) => x.id === id)!; return line.includes(b.name.toLowerCase()); });
    const b = blocks.find((x) => x.id === (named ?? ids[0]));
    if (!b || b.tool === "hand") return;
    const was = `${b.tool} tier ${b.tier}`;
    b.tool = "hand";
    b.tier = 0;
    fix(`block ${b.id}: mined by hand (was ${was}): ${material} came only from sources that run out, and every lasting source needed ${material} first`);
  }
}
