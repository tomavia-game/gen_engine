import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { verify } from "../pipeline";

interface Bundle { spec: unknown; balance: Record<string, number> }

const bundle = (name: string): Bundle =>
  JSON.parse(readFileSync(new URL(`./fixtures/study/${name}.json`, import.meta.url), "utf8")) as Bundle;

const runs = new Map<string, Promise<any>>();
function report(name: string): Promise<any> {
  if (!runs.has(name)) {
    const options = { human: { budgetMs: 10_000_000 } } as any;
    runs.set(name, verify(parseSpec(bundle(name).spec), options).then((r) => r.report as any));
  }
  return runs.get(name)!;
}

const codes = (r: any): string[] => (r.issues as any[]).map((i) => String(i.code));

describe("study round A, proved through verify on the stored bundles", () => {
  it("#124: a game made as tough keeps its boss's damage clearly above the old flattening", async () => {
    const shipped = bundle("clockwork-mouse").balance;
    expect(shipped["brass_owl.damage"]).toBe(0.13);
    const r = await report("clockwork-mouse");
    expect(r.balance["brass_owl.damage"] ?? 1).toBeGreaterThanOrEqual(0.15);
    expect(r.balance["brass_owl.hp"] ?? 1).toBeGreaterThanOrEqual(0.6);
  }, 900_000);

  it("#53: the boss's summons are softened and named, not left untouched", async () => {
    const r = await report("clockwork-mouse");
    expect(r.balance["brass_owl.minions"] ?? 1).toBeLessThan(1);
    const floor = (r.issues as any[]).find((i) => i.code === "human.boss_floor" || i.code === "human.boss_floor_hard");
    expect(floor, `issues: ${codes(r).join(", ")}`).toBeDefined();
    expect(String(floor.hint ?? "")).toMatch(/summon/);
  }, 900_000);

  it.todo("#51: a tough open world's finale is tough for the practised player (open: not proven on the merged tree)");

  it("#54: the boss the game requires is met, balanced and beaten by a later playtest", async () => {
    expect(bundle("drowned-archive").balance).toEqual({});
    const r = await report("drowned-archive");
    const runs = r.playtests as any[];
    expect(runs[0]?.bossFights?.ink_warden, `first run's fights: ${JSON.stringify(runs[0]?.bossFights)}`).toBeDefined();
    expect(r.balance["ink_warden.hp"] ?? 1).toBeLessThan(1);
    expect(r.balance["ink_warden.damage"] ?? 1).toBeLessThan(1);
    expect(runs.slice(1).some((p) => p.outcome === "won" && p.bossFights?.ink_warden?.won === true)).toBe(true);
  }, 900_000);
});
