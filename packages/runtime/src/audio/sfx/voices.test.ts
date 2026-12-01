import { describe, expect, it } from "vitest";
import { VoiceAllocator, type VoicePolicy } from "./voices";

const policy: VoicePolicy = { maxVoices: 4, defaultPerSound: 3, mergeWindow: 0.03, perSound: { step: 1 } };

describe("VoiceAllocator", () => {
  it("merges identical sounds requested within the merge window", () => {
    const v = new VoiceAllocator(policy);
    expect(v.request("hit", 5, 1, 1.2).ok).toBe(true);
    expect(v.request("hit", 5, 1.01, 1.2).ok).toBe(false);
    expect(v.request("hit", 5, 1.05, 1.2).ok).toBe(true);
  });

  it("caps copies of one sound by cutting the oldest", () => {
    const v = new VoiceAllocator(policy);
    const first = v.request("step", 1, 0, 1);
    const second = v.request("step", 1, 0.1, 1);
    expect(second.ok).toBe(true);
    expect(second.steal.map((s) => s.id)).toEqual([first.id]);
  });

  it("steals the lowest-priority, oldest voice when full, and refuses less important newcomers", () => {
    const v = new VoiceAllocator(policy);
    v.request("a", 2, 0, 5);
    const low = v.request("b", 1, 0.1, 5);
    v.request("c", 6, 0.2, 5);
    v.request("d", 6, 0.3, 5);
    const big = v.request("boss", 9, 0.4, 5);
    expect(big.ok).toBe(true);
    expect(big.steal.map((s) => s.id)).toEqual([low.id]);
    expect(v.count).toBe(4);
    const tiny = v.request("step", 0, 0.5, 5);
    expect(tiny.ok).toBe(false);
  });

  it("frees voices once they end", () => {
    const v = new VoiceAllocator(policy);
    for (let i = 0; i < 4; i++) v.request(`s${i}`, 5, 0, 0.5);
    expect(v.request("late", 0, 1, 2).ok).toBe(true);
    expect(v.count).toBe(1);
  });

  it("turns down stacked copies so a crowd does not pile up", () => {
    const v = new VoiceAllocator({ ...policy, maxVoices: 20, defaultPerSound: 10 });
    const gains = [0, 0.05, 0.1, 0.15].map((t) => v.request("hit", 5, t, 1).gain);
    expect(gains[0]).toBe(1);
    for (let i = 1; i < gains.length; i++) expect(gains[i]!).toBeLessThan(gains[i - 1]!);
  });
});
