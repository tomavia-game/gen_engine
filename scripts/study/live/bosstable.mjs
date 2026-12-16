// One table of boss attempts from live runs made with --from-state <boss state> (listed once per attempt)
// and --fight-log: per attempt, won or not, deaths, time to win, the lowest boss health reached and hits by
// cause (the same classification as fights.mjs: the nearest foe's anim at the moment of the hit).
//
//   node scripts/study/live/bosstable.mjs <label>=<live dir> [<label>=<live dir> ...] > table.md
//
// An attempt starts at a `state` line of log.jsonl (each load of the saved state) and ends at the next one
// or the end of the log. Sim time is the tick after the load minus the loaded tick, / 60.
import { readFileSync } from "node:fs";

const BODY = new Set(["idle", "move", "tell", "stun", "hurt", "walk", "run"]);
const causeOf = (h) => {
  const n = (h.near ?? [])[0];
  if (!n) return "other (nothing within 6 tiles)";
  if (n.kind === "projectile") return "shot";
  if (n.kind === "zone") return "zone";
  if (n.kind === "boss") return BODY.has(n.anim) ? "boss body" : `boss attack (${n.anim})`;
  return BODY.has(n.anim) ? "minion body" : `minion attack (${n.anim})`;
};
const hp = (s) => (s ? Number(String(s).split("/")[0]) : NaN);

let md = "| Run | Attempt | Won | Time to win (s) | Deaths | Lowest boss health | Hits | Boss body | Boss attacks | Minions | Shots and zones | Other |\n|---|---|---|---|---|---|---|---|---|---|---|---|\n";
const totals = [];
for (const arg of process.argv.slice(2)) {
  const [label, dir] = arg.includes("=") ? arg.split("=") : [arg, arg];
  const rows = readFileSync(`${dir}/log.jsonl`, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  const atts = [];
  let cur = null;
  for (const r of rows) {
    if (r.kind === "state") {
      cur = { t0: r.loaded?.tick ?? null, won: null, deaths: 0, hits: [], minHp: null, maxHp: null };
      atts.push(cur);
      continue;
    }
    if (!cur || r.kind !== "event" && r.kind !== "player") continue;
    if (cur.t0 == null && r.tick != null) cur.t0 = r.tick;
    if (r.t === "player_hurt") {
      cur.hits.push(r);
      const b = hp(r.bossHp);
      if (!Number.isNaN(b)) {
        cur.minHp = cur.minHp == null ? b : Math.min(cur.minHp, b);
        cur.maxHp = Number(String(r.bossHp).split("/")[1]);
      }
    } else if (r.t === "death" && r.ref === "player") cur.deaths++;
    else if (r.t === "boss" && r.state === "defeated" && cur.won == null) cur.won = (r.tick - cur.t0) / 60;
  }
  const sum = { label, n: atts.length, wins: 0, deaths: 0, hits: 0, body: 0 };
  atts.forEach((a, i) => {
    const by = { body: 0, atk: 0, minion: 0, shot: 0, other: 0 };
    for (const h of a.hits) {
      const c = causeOf(h);
      if (c === "boss body") by.body++;
      else if (c.startsWith("boss attack")) by.atk++;
      else if (c.startsWith("minion")) by.minion++;
      else if (c === "shot" || c === "zone") by.shot++;
      else by.other++;
    }
    if (a.won != null) sum.wins++;
    sum.deaths += a.deaths;
    sum.hits += a.hits.length;
    sum.body += by.body;
    const low = a.won != null ? "0 (won)" : a.minHp == null ? "not logged" : `${a.minHp}/${a.maxHp}`;
    md += `| ${label} | ${i + 1} | ${a.won != null ? "yes" : "no"} | ${a.won != null ? a.won.toFixed(1) : "-"} | ${a.deaths} | ${low} | ${a.hits.length} | ${by.body} | ${by.atk} | ${by.minion} | ${by.shot} | ${by.other} |\n`;
  });
  totals.push(sum);
}
md += "\n| Run | Wins | Deaths | Hits | Share of hits from the boss's body |\n|---|---|---|---|---|\n";
for (const s of totals) md += `| ${s.label} | ${s.wins} of ${s.n} | ${s.deaths} | ${s.hits} | ${s.hits ? Math.round((100 * s.body) / s.hits) : 0}% |\n`;
process.stdout.write(md);
