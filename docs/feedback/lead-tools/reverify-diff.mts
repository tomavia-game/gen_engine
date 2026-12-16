// What a re-verification changes in a stored spec, path by path. usage: tsx diff.mts <repo root> <bundle.json>...
import { readFileSync } from "node:fs";

function flat(v: unknown, p: string, out: Map<string, string>): void {
  if (v !== null && typeof v === "object") {
    if (Array.isArray(v)) v.forEach((x, i) => flat(x, `${p}[${i}]`, out));
    else for (const [k, x] of Object.entries(v as Record<string, unknown>)) flat(x, p ? `${p}.${k}` : k, out);
    if ((Array.isArray(v) && v.length === 0) || (!Array.isArray(v) && Object.keys(v as object).length === 0)) out.set(p, Array.isArray(v) ? "[]" : "{}");
  } else out.set(p, JSON.stringify(v));
}

async function main(): Promise<void> {
  const root = process.argv[2]!;
  const mod = await import(`${root}/packages/pipeline/src/rebalance.ts`);
  for (const p of process.argv.slice(3)) {
    const bundle = JSON.parse(readFileSync(p, "utf8"));
    const r = await mod.reverify(bundle, {});
    console.log(`### ${p.split("/").pop()} ok=${r.ok} repaired=${JSON.stringify(r.repaired ?? [])}`);
    if (!r.bundle) continue;
    const a = new Map<string, string>(); const b = new Map<string, string>();
    flat(bundle.spec, "", a); flat(r.bundle.spec, "", b);
    let n = 0;
    for (const k of new Set([...a.keys(), ...b.keys()])) {
      if (a.get(k) === b.get(k)) continue;
      if (n++ < 70) console.log(`  ${k}: ${(a.get(k) ?? "(absent)").slice(0, 110)} -> ${(b.get(k) ?? "(absent)").slice(0, 110)}`);
    }
    console.log(`  paths that differ: ${n}`);
  }
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
