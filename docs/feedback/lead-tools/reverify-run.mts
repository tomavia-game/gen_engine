// Re-verify stored bundles on a chosen tree. usage: tsx run.mts <repo root> <bundle.json>...
import { readFileSync } from "node:fs";

async function main(): Promise<void> {
  const root = process.argv[2]!;
  const mod = await import(`${root}/packages/pipeline/src/rebalance.ts`);
  const reverify = mod.reverify as (b: unknown, env: Record<string, string>) => Promise<any>;
  for (const p of process.argv.slice(3)) {
    const bundle = JSON.parse(readFileSync(p, "utf8"));
    const t0 = Date.now();
    const name = p.split("/").pop();
    try {
      const r = await reverify(bundle, {});
      const changed = r.bundle ? JSON.stringify(r.bundle.balance ?? {}) !== JSON.stringify(bundle.balance ?? {}) : false;
      const specChanged = r.bundle ? JSON.stringify(r.bundle.spec) !== JSON.stringify(bundle.spec) : false;
      console.log(`${r.ok ? "OK  " : "FAIL"} ${name} ${Math.round((Date.now() - t0) / 1000)}s codes=${(r.codes ?? []).join(",")} repaired=${r.repaired?.length ?? 0} conditions=${r.conditions ? r.conditions.join("|") : "-"} repairsNotKept=${r.repairsNotKept ?? "-"} balanceChanged=${changed} specChanged=${specChanged}`);
      for (const n of (r.notes ?? []).slice(0, 14)) console.log("    " + String(n).slice(0, 300));
      for (const n of (r.repaired ?? []).slice(0, 8)) console.log("    repaired: " + String(n).slice(0, 240));
    } catch (e) {
      console.log(`THROW ${name} ${(e as Error).message.slice(0, 300)}`);
    }
  }
}

main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
