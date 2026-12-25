import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { parseSpec, type GameSpec } from "@gen/spec";
import { neverShown } from "../src/text/shown";
import { firstLook, renderFirstLook } from "../src/text/comprehension";

function conditions(c: { test: string; ref: string; op: string; n: number }[]): string {
  return c.length ? c.map((x) => `${x.test} ${x.ref} ${x.op}${x.n ? ` ${x.n}` : ""}`).join(" & ") : "default";
}

export function dumpText(spec: GameSpec): string {
  const out: string[] = [];
  const h = (t: string) => out.push("", `## ${t}`);
  const name = (id: string) => spec.npcs.find((n) => n.id === id)?.name ?? (id === "player" ? spec.player.name : id === "narrator" ? "Narrator" : id);
  const item = (id: string) => spec.items.find((i) => i.id === id)?.name ?? id;
  out.push(`# ${spec.meta.title}`, `Tagline: ${spec.meta.tagline}`, `Synopsis: ${spec.meta.synopsis}`, `Goal: ${spec.text.goal || "(none)"}`);
  h("Intro");
  spec.text.intro.forEach((l) => out.push(`- ${l}`));
  if (spec.open?.story?.acts.length) { h("Acts"); spec.open.story.acts.forEach((a, i) => out.push(`${i + 1}. ${a.title}${a.intro ? `: ${a.intro}` : ""}`)); }
  h("Quests");
  for (const q of spec.quests) {
    out.push(`* ${q.title}${q.main ? " (main)" : ""}${q.auto ? " (starts by itself)" : ""}${q.desc ? `: ${q.desc}` : ""}`);
    if (q.mission?.giver) out.push(`    card from ${name(q.mission.giver)}: ${q.desc || "(title and first step only)"}`);
    q.stages.forEach((s, i) => out.push(`    ${i + 1}. ${s.text}    [${s.objective.type} ${s.objective.ref}${s.objective.to ? ` -> ${s.objective.to}` : ""}${s.objective.n > 1 ? ` x${s.objective.n}` : ""}]`));
  }
  h("Regions");
  for (const r of spec.regions) {
    out.push(`* Banner: ${r.intro}`);
    for (const o of spec.objects.filter((x) => x.region === r.id && x.type === "sign")) out.push(`    sign: ${o.text}`);
  }
  h("Conversations");
  for (const n of spec.npcs) {
    const d = spec.dialogues.find((x) => x.id === n.dialogue);
    out.push(`### ${n.name} (${n.role}, ${spec.regions.find((r) => r.id === n.region)?.name ?? n.region})${n.shop.length ? ` sells: ${n.shop.map((s) => `${item(s.item)} ${s.price}`).join(", ")}` : ""}`);
    for (const b of n.barks ?? []) out.push(`  in passing [${conditions(b.if)}]: ${b.text}`);
    if (!d) { out.push("  (no conversation)"); continue; }
    for (const s of d.starts) out.push(`  entry [${conditions(s.if)}] -> ${s.node}`);
    for (const nd of d.nodes) {
      out.push(`  ${nd.id}: ${name(nd.who)}: ${nd.text}`);
      for (const c of nd.choices) out.push(`      > "${c.text}"${c.do.length ? ` {${c.do.map((a) => `${a.do} ${a.ref}`.trim()).join(", ")}}` : ""}`);
      const acts = nd.do.filter((a) => a.do !== "set_flag").map((a) => `${a.do} ${a.ref}${a.text ? ` "${a.text}"` : ""}`.trim());
      if (acts.length) out.push(`      {${acts.join(", ")}}`);
    }
  }
  const peds = (spec.peds ?? []).flatMap((p) => (p.lines ?? []).map((l) => `- ${p.name || "Passer-by"}: ${l}`));
  if (peds.length) { h("Passers-by"); out.push(...peds); }
  h("Items");
  for (const i of spec.items) out.push(`- ${i.name} (${i.kind}): ${i.desc || "(no description)"}`);
  if (spec.upgrades.length) { h("Upgrades"); for (const u of spec.upgrades) out.push(`- ${u.name}: ${u.desc}`); }
  h("Bosses");
  for (const b of spec.bosses) {
    out.push(`* ${b.name}, ${b.title}`, `    intro: ${b.intro}`);
    b.phases.forEach((p, i) => out.push(`    phase ${i + 1} (${p.attacks.map((a) => a.pattern).join(", ")}): ${p.bark}`));
    out.push(`    defeat: ${b.defeat}`);
  }
  h("Toasts, banners and hints from rules and quests");
  const acts: string[] = [];
  const scan = (where: string, list: GameSpec["rules"][number]["do"]) => list.forEach((a) => { if (a.text) acts.push(`- [${where}] ${a.do}: ${a.text}`); });
  spec.rules.forEach((r) => scan(`rule ${r.on} ${r.ref}`.trim(), r.do));
  spec.quests.forEach((q) => { q.stages.forEach((s, i) => { scan(`${q.id} stage ${i + 1} begins`, s.begin ?? []); scan(`${q.id} stage ${i + 1}`, s.then); }); scan(`${q.id} rewards`, q.rewards); });
  out.push(...(acts.length ? acts : ["(none)"]));
  if (spec.text.hints.length) { h("Hints"); spec.text.hints.forEach((x) => out.push(`- ${x.about}: ${x.text}`)); }
  h("Endings");
  const hidden = neverShown(spec);
  for (const e of spec.open?.story?.endings ?? []) out.push(`${e.title} [${conditions(e.if)}]: ${e.text}`);
  out.push(`Win${hidden.has("win.text") ? " (never shown)" : ""}: ${spec.win.text}`, `Lose (shown each time the player goes down in the boss fight): ${spec.lose.text}`);
  h("What the comprehension tester saw");
  out.push(renderFirstLook(firstLook(spec)));
  return out.join("\n") + "\n";
}

function main() {
  const [dir, outArg] = process.argv.slice(2);
  if (!dir) throw new Error("usage: text-dump.ts <results dir> [out dir]");
  const outDir = outArg ?? dir;
  mkdirSync(outDir, { recursive: true });
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".json") && !x.startsWith("_") && !x.startsWith("intake_"))) {
    const r = JSON.parse(readFileSync(path.join(dir, f), "utf8")) as { prompt: string; spec?: unknown; ok?: boolean; text?: { comprehension?: { label: string; pass: boolean; answer: Record<string, string> }[]; issuesBefore?: string[]; issuesAfter?: string[] } };
    if (!r.spec) continue;
    const spec = parseSpec(r.spec);
    const head = [`Prompt: ${r.prompt}`, `Verified: ${r.ok ? "yes" : "no (failed verification; text shown anyway)"}`];
    for (const c of r.text?.comprehension ?? []) head.push(`Comprehension ${c.label}: ${c.pass ? "PASS" : "FAIL"}; answered goal="${c.answer.goal}", first step="${c.answer.firstStep}", where="${c.answer.where}"${c.answer.confusing ? `, confusing="${c.answer.confusing}"` : ""}`);
    if (r.text) head.push(`Text issues: ${r.text.issuesBefore?.length ?? 0} before, ${r.text.issuesAfter?.length ?? 0} after`);
    writeFileSync(path.join(outDir, f.replace(/\.json$/, ".txt")), `${head.join("\n")}\n\n${dumpText(spec)}`);
    console.log(`wrote ${f.replace(/\.json$/, ".txt")}`);
  }
}

if (process.argv[1]?.endsWith("text-dump.ts")) main();
