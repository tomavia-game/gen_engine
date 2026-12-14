/**
 * "Rescue" that is only a conversation (#106). The regional objectives have no escort or free
 * objective and nothing moves a person home after their stage, so a talk stage written as
 * "Free Pell in the Upper Stacks" is a talk, and Pell stays where he was. Until the engine can
 * move the person (see docs/study/ROOT-CAUSES.md #106 for the field it would take), the text
 * must not promise more than happens: such a stage reads "Find <name> in <place>", and a
 * sentence in the win text or in that person's lines that says they went home or got back is
 * dropped. Regional games only.
 */
import type { GameSpec } from "@gen/spec";

const RESCUE = /^(?:Rescue|Free|Save)\b/i;
const RETURN = /\b(?:back (?:home|in|at|to)|went home|gone home|made it home|home safe|safe at home|safely home|returned|is home|are home)\b/i;
const sentences = (t: string) => t.match(/[^.!?]+[.!?]+|[^.!?]+$/g)?.map((x) => x.trim()) ?? [];
const drop = (t: string, names: string[]) => sentences(t).filter((s) => !(RETURN.test(s) && names.some((n) => s.includes(n)))).join(" ");

export function honestRescues(spec: GameSpec, fix: (msg: string) => void): void {
  if (spec.open) return;
  const rescued: GameSpec["npcs"] = [];
  for (const q of spec.quests) for (const st of q.stages) {
    if (st.objective.type !== "talk" || !RESCUE.test(st.text)) continue;
    const npc = spec.npcs.find((n) => n.id === st.objective.ref);
    if (!npc || npc.region === spec.start) continue;
    const place = spec.regions.find((r) => r.id === npc.region)?.name ?? "";
    const was = st.text;
    st.text = `Find ${npc.name}${place ? ` in ${place}` : ""}`;
    rescued.push(npc);
    fix(`quest ${q.id}: "${was}" is a conversation and ${npc.id} stays in ${npc.region}; the stage reads "${st.text}"`);
  }
  if (!rescued.length) return;
  const names = rescued.map((n) => n.name);
  const win = drop(spec.win.text, names);
  if (win !== spec.win.text && win) (fix(`win text: a return that does not happen dropped`), (spec.win.text = win));
  for (const npc of rescued) {
    const d = spec.dialogues.find((x) => x.id === npc.dialogue);
    for (const n of d?.nodes ?? []) {
      if (n.who !== npc.id) continue;
      const t = drop(n.text, ["I ", "I'm", "I'll", "we ", "We "]);
      if (t !== n.text && t) (fix(`dialogue ${d!.id}: ${npc.id} no longer says they went home`), (n.text = t));
    }
  }
}
