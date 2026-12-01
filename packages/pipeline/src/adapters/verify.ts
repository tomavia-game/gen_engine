/**
 * Adapter over @gen/verify (being built on its own branch). When the real
 * `verify` export exists it is used; if it is missing or throws, the
 * static-only fallback runs (parseSpec, references, lock-and-key solver,
 * checklist), plus a buildWorld smoke test when @gen/worldgen is available.
 */
import * as verifyPkg from "@gen/verify";
import type { GameSpec, Verify, VerifyOptions, VerifyReport } from "@gen/spec";
import { staticVerify } from "../checks/static";
import { tryBuildWorld } from "./worldgen";

const mod = verifyPkg as unknown as Record<string, unknown>;

export function realVerifyAvailable(): boolean {
  return typeof mod.verify === "function";
}

export async function runVerify(spec: GameSpec, options: VerifyOptions = {}): Promise<{ spec: GameSpec; report: VerifyReport; source: "verify" | "static" }> {
  if (realVerifyAvailable()) {
    try {
      const r = await (mod.verify as Verify)(spec, options);
      return { ...r, source: "verify" };
    } catch (err) {
      const fb = await fallback(spec);
      fb.report.issues.push({ code: "verify.crashed", severity: "warn", path: "", message: `@gen/verify threw: ${String((err as Error).message).slice(0, 200)}` });
      return { ...fb, source: "static" };
    }
  }
  return { ...(await fallback(spec)), source: "static" };
}

async function fallback(spec: GameSpec) {
  const r = await staticVerify(spec);
  const world = tryBuildWorld(r.spec);
  if (world.error) {
    r.report.issues.push({ code: "world.build_failed", severity: "error", path: "regions", message: `World generation failed: ${world.error}`, hint: "Simplify the region whose layout or beats the generator cannot build." });
    r.report.ok = false;
  }
  return r;
}
