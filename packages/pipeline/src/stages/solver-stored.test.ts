/**
 * Round B's detective hotel (2026-12-14): the solver called a won game unwinnable. Over every
 * stored regional game (smoke results and the study's bundles): a game the bot wins carries none
 * of the solver's claims that no order of play wins (progress.softlock, win.unreachable,
 * quest.stage_unreachable). "Wins" is the stored verdict (`verify.ok`) or, for a stored game
 * without one, a fresh mid-skill playthrough on seed 1. A game that still carries a claim must be
 * listed in KNOWN with its cause.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { staticCheck } from "@gen/verify";
import { playGame } from "@gen/verify/dynamic/bot";

const ROOT = new URL("../../../../", import.meta.url).pathname;
const CLAIMS = new Set(["progress.softlock", "win.unreachable", "quest.stage_unreachable"]);
/** Stored games that still carry a claim although the bot wins them, by file, with the cause. */
const KNOWN: Record<string, string> = {};

function files(dir: string): string[] {
  const out: string[] = [];
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) out.push(...files(p));
    else if (f.endsWith(".json") && !f.startsWith("_")) out.push(p);
  }
  return out;
}

function stored(): { name: string; spec: GameSpec; ok?: boolean }[] {
  const out: { name: string; spec: GameSpec; ok?: boolean }[] = [];
  const add = (p: string, raw: { spec?: unknown; verify?: { ok?: boolean } }) => {
    if (!raw.spec) return;
    try {
      const spec = parseSpec(raw.spec);
      if (!spec.open) out.push({ name: p.slice(ROOT.length), spec, ok: raw.verify?.ok });
    } catch { /* a record from an older contract */ }
  };
  for (const p of files(join(ROOT, "packages/pipeline/smoke-results"))) add(p, JSON.parse(readFileSync(p, "utf8")));
  const study = join(ROOT, "docs/study");
  for (const day of readdirSync(study)) {
    const b = join(study, day, "bundles");
    try { for (const f of readdirSync(b)) if (f.endsWith(".json")) add(join(b, f), JSON.parse(readFileSync(join(b, f), "utf8"))); } catch { /* no bundles that day */ }
  }
  return out;
}

describe("stored games the bot wins carry no solver claim that they cannot be won", () => {
  it("every stored regional game", () => {
    const wrong: string[] = [];
    const games = stored();
    expect(games.length).toBeGreaterThan(50);
    for (const g of games) {
      const claims = staticCheck(g.spec).issues.filter((i) => CLAIMS.has(i.code) && i.severity === "error" && !i.fixed);
      if (!claims.length) continue;
      const won = g.ok ?? playGame(g.spec, buildWorld(g.spec, 1), { seed: 1, skill: "mid" }).result.outcome === "won";
      if (won && !(g.name in KNOWN)) wrong.push(`${g.name}: ${claims.map((c) => `${c.code} ${c.message}`).join(" | ")}`);
    }
    expect(wrong).toEqual([]);
  }, 600_000);
});
