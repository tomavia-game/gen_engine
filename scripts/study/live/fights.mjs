import { readFileSync } from "node:fs";

const dir = process.argv[2];
const bi = process.argv.indexOf("--boss");
const bossRef = bi > 0 ? process.argv[bi + 1] : null;
const rows = readFileSync(`${dir}/log.jsonl`, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const ev = rows.filter((r) => r.kind === "event" || r.kind === "player");
const sec = (t) => +(t / 60).toFixed(2);

const lives = [];
let cur = { hits: [], tells: [], attacks: [], start: 0 };
for (const e of ev) {
  if (e.t === "tell") cur.tells.push(e);
  else if (e.t === "attack" || e.t === "shoot") cur.attacks.push(e);
  else if (e.t === "player_hurt") cur.hits.push(e);
  else if (e.t === "death" && e.ref === "player") {
    cur.end = e.tick;
    cur.pos = [+(e.x ?? 0).toFixed(1), +(e.y ?? 0).toFixed(1)];
    lives.push(cur);
    cur = { hits: [], tells: [], attacks: [], start: e.tick };
  } else if (e.t === "respawn") cur.start = e.tick;
}

const PLAYER_ZONES = new Set(["aura"]);

const BODY = new Set(["idle", "move", "tell", "stun", "hurt", "walk", "run"]);
const cause = (h, life) => {
  const near = (h.near ?? []).filter((n) => !(n.kind === "zone" && PLAYER_ZONES.has(n.ref)))[0];
  const tell = [...life.tells].reverse().find((t) => t.tick <= h.tick && h.tick - t.tick < 180);
  const atk = [...life.attacks].reverse().find((t) => t.tick <= h.tick && h.tick - t.tick < 120);
  let what;
  if (!near) what = "nothing within 6 tiles (hazard or off-screen shot)";
  else if (near.kind === "projectile") what = `shot from ${near.ref}`;
  else if (near.kind === "zone") what = `zone from ${near.ref}`;
  else if (BODY.has(near.anim) && near.d > 1.5) what = `something ${near.ref} sent (it is ${near.d} tiles off, anim ${near.anim}; a shot is gone on the tick it hits)`;
  else if (BODY.has(near.anim)) what = `body contact with ${near.ref} (${near.kind}, anim ${near.anim})`;
  else what = `${near.ref} attack, anim ${near.anim}${tell ? ` (last tell: ${tell.pattern}, ${sec(h.tick - tell.tick)} s before)` : " (no tell in the 3 s before)"}`;
  return { what, near: near ? `${near.ref} ${near.kind} at ${near.d} tiles, anim ${near.anim}${near.tels?.length ? `, telegraphs ${near.tels.join("+")}` : ""}` : "nothing within 6 tiles", atk: atk ? `${atk.weapon ?? ""} ${atk.kind ?? ""}`.trim() : "" };
};

let md = `# Deaths with causes: ${dir}\n\n${lives.length} deaths.${bossRef ? ` Boss filter: ${bossRef}.` : ""}\n\n`;
const tally = {};
lives.forEach((l, i) => {
  const hits = l.hits.map((h) => ({ h, c: cause(h, l) }));
  for (const { c } of hits) {
    const k = c.what.replace(/ \(last tell: ([a-z_]+), [\d.]+ s before\)/, " (after a $1 tell)").replace(/, anim (idle|move|tell|stun|hurt|walk|run)\)/, ")");
    tally[k] = (tally[k] ?? 0) + 1;
  }
  const last = hits.at(-1);
  md += `- **Death ${i + 1}** at ${sec(l.end)} s, life lasted ${sec(l.end - l.start)} s, at ${l.pos.join(",")}: ${hits.length} hits (${hits.map(({ h }) => h.dmg).join("+")}). Killing hit: ${last ? `${last.c.what}; nearest: ${last.c.near}` : "no hit logged"}.${last?.h.bossHp ? ` Boss health then: ${last.h.bossHp}.` : ""}\n`;
});
md += `\n## Hits by cause (all lives)\n\n| Cause | Hits |\n|---|---|\n`;
for (const [k, n] of Object.entries(tally).sort((a, b) => b[1] - a[1])) md += `| ${k} | ${n} |\n`;
process.stdout.write(md);
