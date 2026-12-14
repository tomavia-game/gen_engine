import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Job } from "@gen/spec";
import { getJobEntryForGame, getModelChoice, saveJobEntry, saveModelChoice } from "./creator";
import { asModelChoice, effectiveModel, jobModel, modelTag, offeredModels, SAVANT_COPY } from "./models";

function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, String(v)),
  };
}

describe("model choice helpers", () => {
  it("reads the offered choices from health, known non-default ones only", () => {
    expect(offeredModels({ models: ["savant"] })).toEqual(["savant"]);
    expect(offeredModels({ models: ["default", "savant", "savant"] })).toEqual(["savant"]);
    expect(offeredModels({ models: ["other" as never] })).toEqual([]);
    expect(offeredModels({})).toEqual([]);
    expect(offeredModels(null)).toEqual([]);
  });

  it("applies a remembered choice only while the server offers it", () => {
    expect(effectiveModel("savant", ["savant"])).toBe("savant");
    expect(effectiveModel("savant", [])).toBe("default");
    expect(effectiveModel("default", ["savant"])).toBe("default");
  });

  it("tags only jobs that say they run on Savant", () => {
    expect(jobModel({ model: "savant" } as Job)).toBe("savant");
    expect(jobModel({} as Job)).toBe("default");
    expect(jobModel(undefined)).toBe("default");
    expect(modelTag("savant")).toBe("Written with SubQ Savant");
    expect(modelTag("default")).toBeUndefined();
    expect(modelTag(undefined)).toBeUndefined();
    expect(asModelChoice("savant")).toBe("savant");
    expect(asModelChoice("gpt")).toBe("default");
    expect(asModelChoice(3)).toBe("default");
  });

  it("words the switch plainly, without dashes", () => {
    for (const text of Object.values(SAVANT_COPY)) expect(text).not.toMatch(/[–—]/);
    expect(SAVANT_COPY.label).toBe("Write it with SubQ Savant");
    // The help says how long a game can take (the worker's wall) and that a slow day can make an open world regional.
    expect(SAVANT_COPY.help).toMatch(/up to fifteen minutes/);
    expect(SAVANT_COPY.help).toMatch(/open world may be made as a smaller game with regions/);
  });
});

describe("remembered choice in this browser", () => {
  beforeEach(() => vi.stubGlobal("localStorage", memoryStorage()));
  afterEach(() => vi.unstubAllGlobals());

  it("stores Savant under a versioned key and forgets it when switched off", () => {
    expect(getModelChoice()).toBe("default");
    saveModelChoice("savant");
    expect(localStorage.getItem("gen.model.v1")).toBe('"savant"');
    expect(getModelChoice()).toBe("savant");
    saveModelChoice("default");
    expect(localStorage.getItem("gen.model.v1")).toBeNull();
    localStorage.setItem("gen.model.v1", '"something-else"');
    expect(getModelChoice()).toBe("default");
  });

  it("a remembered on is ignored when the server stops offering Savant", () => {
    saveModelChoice("savant");
    expect(effectiveModel(getModelChoice(), offeredModels({ models: ["savant"] }))).toBe("savant");
    expect(effectiveModel(getModelChoice(), offeredModels({}))).toBe("default");
    // It stays remembered, so the switch comes back on if the server offers Savant again.
    expect(getModelChoice()).toBe("savant");
  });

  it("finds the job a game came from, with its model, for the play page", () => {
    saveJobEntry({ id: "job_1", prompt: "p", model: "savant" });
    saveJobEntry({ id: "job_1", gameId: "g1" });
    expect(getJobEntryForGame("g1")?.model).toBe("savant");
    expect(getJobEntryForGame("g2")).toBeUndefined();
  });
});
