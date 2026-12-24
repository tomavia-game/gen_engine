import { readFileSync } from "node:fs";

export async function loadState(page, file, h) {
  const data = JSON.parse(readFileSync(file, "utf8"));
  const kind = classify(data);
  if (kind === "save" || kind === "study") {
    const saved = data.save ?? data.sim;
    const r = await page.evaluate((x) => {
      const c = document.querySelector("[data-gen-player]").__genPlayer;
      c.sim.load(x);
      if (typeof c.loaded === "function") c.loaded();
      return { seed: c.seed, tick: c.sim.state.tick, area: c.sim.state.areaId };
    }, saved);
    const warn = data.game?.seed !== undefined && r.seed !== undefined && data.game.seed !== r.seed ? ` (WARNING: saved on seed ${data.game.seed}, the page plays seed ${r.seed})` : "";
    h?.log?.({ kind: "state", file, shape: kind, label: data.label ?? "", quest: data.quest ?? "", stage: data.stage ?? 0, loaded: r });
    return kind === "study" ? `loaded "${data.label}" (${data.from}, tick ${r.tick}, ${r.area})${warn}` : `loaded a Sim.save() string${warn}`;
  }
  const inj = { ...(kind === "injection" ? data : data.injection) };
  if (data.area && !inj.area) inj.area = data.area;
  if (data.pos && !inj.pos) inj.pos = data.pos;
  if (kind !== "injection" && inj.noTutorial === undefined) inj.noTutorial = true;
  await page.evaluate((i) => document.querySelector("[data-gen-player]").__genPlayer.sim.inject(i), inj);
  let where = "";
  if (kind === "missionStart" && !inj.pos) {
    const at = await page.evaluate((giver) => {
      const c = document.querySelector("[data-gen-player]").__genPlayer;
      for (const [id, a] of Object.entries(c.builtWorld.areas)) {
        const sp = a.spawns.find((s) => s.kind === "npc" && s.ref === giver);
        if (sp) return { area: id, x: sp.x + 0.5, y: sp.y + 1.6 };
      }
      return null;
    }, data.giver);
    if (at) {
      await page.evaluate((p) => document.querySelector("[data-gen-player]").__genPlayer.sim.inject({ area: p.area, pos: { x: p.x, y: p.y } }), at);
      where = ` at the giver ${data.giver} (${at.area} ${at.x.toFixed(0)},${at.y.toFixed(0)})`;
    }
  }
  const parts = Object.keys(inj).map((k) => (typeof inj[k] === "object" ? `${k}(${Object.keys(inj[k]).length})` : `${k}=${inj[k]}`));
  h?.log?.({ kind: "state", file, shape: kind, injection: inj });
  return `${kind === "missionStart" ? `mission ${data.quest}: ` : ""}injected ${parts.join(" ")}${where}`;
}

function classify(d) {
  if (d?.format === "gen-study-state/1" && typeof d.sim === "string") return "study";
  if (typeof d?.save === "string" || typeof d?.sim === "string") return "save";
  if (d?.injection && d.quest && "giver" in d) return "missionStart";
  if (d?.injection) return "wrapped";
  return "injection";
}
