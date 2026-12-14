/**
 * The open-world human pass on both reference games at the three difficulties (stream G): each fixture is cloned
 * with `meta.difficulty` set to relaxed, standard and tough and verified in full in a plain Node child process
 * (scripts/open-human.ts), so each profile (newcomer, average, practised) fights each game's final boss. Every run
 * must end with a HumanReport and its one-line summary, or a clear human.* issue, inside the pass's budget.
 *
 * About a minute and a half of wall time per fixture (both run at once), so only with GEN_OPEN_HUMAN=1:
 *   GEN_OPEN_HUMAN=1 scripts/heavy.sh pnpm vitest run packages/verify/src/dynamic/open/human.acceptance.test.ts
 * The tables it prints are the ones in docs/feedback/streams/g-difficulty.md.
 */
import { execFile } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import { HUMAN_OPEN, HUMAN_PASS, type HumanReport } from "@gen/spec";

const run = promisify(execFile);
const script = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "scripts", "open-human.ts");

interface Row {
  fixture: string;
  difficulty: string;
  verifyMs: number;
  human: HumanReport | null;
  pass: { ms: number; timing: { attempts: number }; fights: { ref: string; wonAt: number; attempts: { won: boolean; seconds: number; hpLost: number }[] }[]; timers: { quest: string; timer: number; estimate: number; spare: number }[]; replay: { quest: string; ratio: number } | null } | null;
  issues: string[];
}

async function rows(fixture: string): Promise<Row[]> {
  const { stdout } = await run(process.execPath, ["--import", "tsx", script, fixture], { cwd: dirname(script), maxBuffer: 1 << 24 });
  return stdout.trim().split("\n").filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as Row);
}

describe.runIf(process.env.GEN_OPEN_HUMAN === "1")("open-world human pass at three difficulties", () => {
  it("reports what each difficulty's profile found on both reference games", async () => {
    const all = (await Promise.all([rows("open_saltmarrow"), rows("open_sundered_vale")])).flat();
    expect(all).toHaveLength(6);
    for (const r of all) {
      const b = r.human?.bosses[0];
      const tries = r.pass?.fights.map((f) => `${f.wonAt || "-"}/${f.attempts.length}`).join(" ");
      console.log(`${r.fixture} ${r.difficulty}: ${r.human?.profile} boss ${b?.ref} tries ${b?.tries} won ${b?.wonShare} s ${b?.seconds} ${b?.verdict} (chains ${tries}); pass ${r.pass?.ms} ms of ${r.verifyMs}; replay ${JSON.stringify(r.pass?.replay)}; timers ${JSON.stringify(r.pass?.timers)}\n  ${r.human?.line}\n  ${r.issues.filter((i) => / human\./.test(i)).join("\n  ")}`);
      expect(r.human !== null || r.issues.some((i) => / human\./.test(i)), `${r.fixture} ${r.difficulty}`).toBe(true);
      if (r.human) {
        expect(r.human.difficulty).toBe(r.difficulty);
        expect(r.human.line).toMatch(/^Playtested for a (relaxed|balanced|tough) game: .+\.$/);
        // The clock only aborts, far beyond the nominal cost.
        expect(r.human.ms).toBeLessThan(HUMAN_OPEN.budgetMs * HUMAN_OPEN.abortFactor);
      }
    }
  }, 900_000);

  it("measures the study's tough city (cannery-row, round A finding 6) at its shipped multipliers and steers it per difficulty", async () => {
    // About a minute and a half in plain Node: one mission chain and one pass per row.
    const cannery = join(dirname(script), "cannery-row.ts");
    const { stdout } = await run(process.execPath, ["--import", "tsx", cannery], { cwd: dirname(script), maxBuffer: 1 << 24 });
    const out = stdout.trim().split("\n").filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as { row: string; balance: Record<string, number>; boss: { verdict: string; tries: number; hpLostPct: number; firstTryShare: number }[]; failed: string[] });
    expect(out.map((r) => r.row)).toEqual(["shipped", "tough", "standard", "relaxed"]);
    for (const r of out) {
      console.log(`cannery-row ${r.row}: ${JSON.stringify(r.balance)} ${JSON.stringify(r.boss)}`);
      expect(r.failed).toEqual([]);
      expect(r.boss).toHaveLength(1);
      expect(r.boss[0]!.verdict).not.toBe("unproven");
    }
    // Shipped as tough at damage x0.32: the practised player wins at the first try on more seeds than a tough game
    // allows (HUMAN_PASS.tough.firstTry), though the verdict is inside the window.
    const first = out[0]!.boss[0]!;
    expect(first.verdict).toBe("ok");
    expect(first.firstTryShare).toBeGreaterThan(HUMAN_PASS.tough.firstTry[1]);
    // Every difficulty ends inside its window, and the pass never leaves tough softer than shipped. (Measured: steering
    // raised its damage to x0.91 and the practised player still won every first try, healing through 264% of their
    // health, so the tie in steerHumanBoss keeps x0.32: multipliers alone cannot make this fight tough.)
    for (const r of out.slice(1)) expect(r.boss[0]!.verdict).toBe("ok");
    expect(out[1]!.balance["victor_krall.damage"] ?? 1).toBeGreaterThanOrEqual(0.32);
  }, 900_000);
});
