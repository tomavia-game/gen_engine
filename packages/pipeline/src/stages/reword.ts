import type { GameSpec, PowerId, Signature } from "@gen/spec";
import { textKinds } from "@gen/verify";
import { applyTextFixes } from "../text/keys";
import { textRepair } from "../text/pass";
import type { Run } from "./context";

const TALK: Record<Exclude<PowerId, "pour">, RegExp> = {
  gravity_flip: /\b(gravity|ceilings?|upside|turn(?:s|ed)? (?:it|the \w+) over|fall(?:s|ing)? up)\b/i,
  time_stop: /\b(stop(?:s|ped)? time|time stops?|froz(?:e|en)|freez\w+|stands? still|standstill|hang(?:s|ing)? in the air)\b/i,
  recall: /\b(go(?:es)? back|rewind\w*|undo\w*|seconds? ago|second chance)\b/i,
  world_swap: /\b(other side|other version|step(?:s|ped)? across|both sides)\b/i,
  size_shift: /\b(shrink\w*|shrunk|small(?:er)? again|grow(?:s|n)? back|tiny)\b/i,
};
const POURED: Record<string, RegExp> = {
  fire: /\b(fires?|flames?|burn\w*)\b/i, water: /\b(water|flood\w*|pools?)\b/i, cold: /\b(ice|frost|cold|freez\w+|froz\w+)\b/i,
  charge: /\b(charge|current|spark\w*|electric\w*)\b/i, smoke: /\bsmok\w*\b/i, oil: /\boil\w*\b/i,
};

export const powerTalk = (s: Signature): RegExp => (s.power === "pour" ? POURED[s.substance ?? "fire"]! : TALK[s.power]);

export function linesToReword(spec: GameSpec, was: Signature): { path: string; text: string; problems: string[] }[] {
  const now = spec.signature;
  const problem = now
    ? `The player's power is now "${now.name}": ${now.rule} It is no longer: ${was.rule} Write the line so that it is true of the new power, or leave the power out of it.`
    : `The player no longer has this power: ${was.rule} Write the line without it.`;
  const re = powerTalk(was);
  return textKinds(spec).filter((l) => re.test(l.text) || (!!now && l.text.includes(now.name))).map((l) => ({ path: l.path, text: l.text, problems: [problem] }));
}

export async function rewordPower(run: Run, authored: GameSpec, spec: GameSpec): Promise<GameSpec> {
  const was = authored.signature, now = spec.signature;
  if (!was || (now && now.power === was.power && now.substance === was.substance)) return spec;
  const lines = linesToReword(spec, was);
  if (!lines.length || !run.deadline.has(20_000)) {
    if (lines.length) run.notes.push(`${lines.length} lines about the old power kept: no time to write them again`);
    return spec;
  }
  try {
    const fixes = await textRepair(run, spec, lines);
    const out = structuredClone(spec);
    const n = applyTextFixes(out, fixes);
    run.notes.push(`${n} of ${lines.length} lines about the old power were written again`);
    return out;
  } catch (err) {
    run.log(`[reword] failed: ${String((err as Error).message).slice(0, 160)}`);
    return spec;
  }
}
