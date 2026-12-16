// Verify stored results on a chosen tree and print each playtest with its `from`, the balance and every blocking issue.
// usage: tsx from.mts <repo root> <result.json | bundle.json>...
import { readFileSync } from "node:fs";

async function main(): Promise<void> {
  const root = process.argv[2]!;
  const { parseSpec } = await import(`${root}/packages/spec/src/index.ts`);
  const { runVerify } = await import(`${root}/packages/pipeline/src/adapters/verify.ts`);
  const { blocking, verdict } = await import(`${root}/packages/pipeline/src/stages/fixes.ts`);
  for (const p of process.argv.slice(3)) {
    const j = JSON.parse(readFileSync(p, "utf8"));
    const raw = j.spec ?? j.bundle?.spec ?? j;
    const spec = parseSpec(raw);
    const t = Date.now();
    const v = await runVerify(spec, {});
    const vd = verdict(v.report);
    console.log(`### ${p.split("/").pop()} seed ${spec.meta.seed}: ${vd.pass ? "PASS" : "FAIL"} in ${Date.now() - t} ms`);
    for (const pt of v.report.playtests) {
      const st = pt.stuck ? ` stuck ${pt.stuck.area}(${pt.stuck.x},${pt.stuck.y}) on ${String(pt.stuck.objective).slice(0, 90)}: ${String(pt.stuck.reason ?? "").slice(0, 160)}` : "";
      console.log(`  playtest ${pt.skill} ${pt.outcome}@${pt.seconds}s from=${pt.from ?? "-"} mission=${(pt as any).mission ?? "-"}${st}`);
    }
    console.log(`  balance ${JSON.stringify(v.report.balance ?? {})}`);
    console.log(`  human ${JSON.stringify((v.report as any).human?.verdict ?? null)} line=${JSON.stringify((v.report as any).human?.line ?? (v.report as any).playtest?.line ?? null)}`);
    for (const i of blocking(v.report)) console.log(`  BLOCKING ${i.code} ${i.path}: ${String(i.message).slice(0, 300)}`);
    const inj = (v.report.issues ?? []).filter((i: any) => String(i.code).startsWith("inject."));
    for (const i of inj) console.log(`  issue ${i.severity} ${i.code} ${i.path}: ${String(i.message).slice(0, 200)}`);
  }
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
