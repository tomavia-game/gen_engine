import { CLOCK, type GameSpec } from "@gen/spec";

const NIGHT = /\b(?:nights?|nightfall|midnight|(?:until|till) (?:the )?(?:morning|dawn|sunrise))\b/i;

export function settleNights(spec: GameSpec, fix: (m: string) => void): void {
  if (!spec.open) return;
  for (const q of spec.quests) {
    if (!q.mission) continue;
    q.stages.forEach((st, si) => {
      if (st.objective.type !== "survive" || !NIGHT.test(st.text)) return;
      if (q.stages.slice(0, si + 1).some((s) => s.begin?.some((a) => a.do === "set_time" && (a.n >= CLOCK.dusk || a.n < CLOCK.dawn)))) return;
      const call = (st.begin ?? []).filter((a) => a.do === "call");
      st.begin = [...(st.begin ?? []).filter((a) => a.do !== "call"), { do: "set_time", ref: "", n: CLOCK.night, at: "", text: "" }, ...call];
      fix(`mission ${q.id} stage ${si + 1}: its line names the night and nothing made it night; it begins at nightfall`);
    });
  }
}
