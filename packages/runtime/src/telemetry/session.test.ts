import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { TelemetryBatch } from "@gen/spec";
import { automatedBrowser, classifyDevice, gameVersion, newSessionId, sessionHeader, telemetryKind } from "./session";

describe("session id", () => {
  it("is 22 base64url characters and different every time", () => {
    const ids = new Set<string>();
    for (let i = 0; i < 500; i++) {
      const id = newSessionId();
      expect(id).toMatch(/^[A-Za-z0-9_-]{22}$/);
      ids.add(id);
    }
    expect(ids.size).toBe(500);
  });

  it("encodes the bytes it is given, and falls back without crypto", () => {
    const zero = { getRandomValues: <T extends ArrayBufferView | null>(a: T) => a };
    expect(newSessionId(zero as unknown as Crypto)).toBe("A".repeat(22));
    const ff = { getRandomValues: (a: Uint8Array) => (a.fill(255), a) };
    expect(newSessionId(ff as unknown as Crypto)).toBe("_".repeat(21) + "w");
    expect(newSessionId(null)).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });
});

describe("device class", () => {
  it("reads the pointer and the smaller screen side", () => {
    expect(classifyDevice(false, 390)).toBe("desktop");
    expect(classifyDevice(false, 1080)).toBe("desktop");
    expect(classifyDevice(true, 390)).toBe("phone");
    expect(classifyDevice(true, 820)).toBe("tablet");
  });
});

describe("session header", () => {
  const want: Record<string, string> = {
    side_emberwake: "side",
    top_lanternfox: "top",
    open_saltmarrow: "open_city",
    open_sundered_vale: "open_survival",
  };

  for (const [name, spec] of Object.entries(FIXTURES)) {
    it(`${name}: kind ${want[name]} and a header the wire format accepts`, () => {
      expect(telemetryKind(spec)).toBe(want[name]);
      const r = spec.open ? "3d" : "2d";
      const h = sessionHeader({
        spec, gameId: "abcd1234efgh", version: "3", build: "b202612141200",
        session: newSessionId(), dev: "desktop", inp: "keyboard", r, cam: "chase",
      });
      expect(h).not.toBeNull();
      expect(h!.diff).toBe(spec.meta.difficulty);
      expect(h!.gv).toBe(3);
      expect(h!.cam).toBe(spec.open ? "chase" : undefined);
      const batch = { v: 1, ...h!, seq: 0, played: 0, wall: 0, ev: [] };
      expect(TelemetryBatch.safeParse(batch).success).toBe(true);
    });
  }

  it("a draft is version 0, and odd versions are 0", () => {
    expect(gameVersion("draft")).toBe(0);
    expect(gameVersion(undefined)).toBe(0);
    expect(gameVersion("2.5")).toBe(0);
    expect(gameVersion("12")).toBe(12);
  });

  it("no header for a game id the route would refuse; a bad build is left out", () => {
    const spec = FIXTURES.side_emberwake!;
    const base = { spec, session: newSessionId(), dev: "phone" as const, inp: "touch" as const, r: "2d" as const };
    expect(sessionHeader({ ...base })).toBeNull();
    expect(sessionHeader({ ...base, gameId: "Not-An-Id" })).toBeNull();
    expect(sessionHeader({ ...base, gameId: "abcd1234", version: "draft" })).toBeNull();
    const h = sessionHeader({ ...base, gameId: "abcd1234", version: "3", build: "has spaces" });
    expect(h?.gv).toBe(3);
    expect(h && "build" in h).toBe(false);
  });
});

describe("screen, load and probe", () => {
  const base = { spec: FIXTURES.side_emberwake!, gameId: "abcdefgh1234", version: "1", session: "s".repeat(22), dev: "desktop" as const, inp: "keyboard" as const, r: "2d" as const, automated: false };
  it("are classes and a mark, and absent when unknown", () => {
    expect(sessionHeader({ ...base, probe: true, width: 1000, loadSeconds: 5 })).toMatchObject({ probe: true, scr: "m", load: "ok" });
    const plain = sessionHeader({ ...base, probe: false, width: 0 })!;
    for (const k of ["probe", "scr", "load"]) expect(plain).not.toHaveProperty(k);
  });
});

describe("drafts and automated browsers", () => {
  const base = { spec: FIXTURES.side_emberwake!, gameId: "abcdefgh1234", session: "s".repeat(22), dev: "desktop" as const, inp: "keyboard" as const, r: "2d" as const };
  it("sends nothing for an unpublished draft", () => {
    expect(sessionHeader({ ...base, version: "draft", automated: false })).toBeNull();
    expect(sessionHeader({ ...base, version: undefined, automated: false })).toBeNull();
    expect(sessionHeader({ ...base, version: "1", automated: false })).not.toBeNull();
  });
  it("marks a session from an automated browser, and only then", () => {
    expect(sessionHeader({ ...base, version: "2", automated: true })!.auto).toBe(true);
    expect("auto" in sessionHeader({ ...base, version: "2", automated: false })!).toBe(false);
    expect(automatedBrowser({ webdriver: true })).toBe(true);
    expect(automatedBrowser({ webdriver: false })).toBe(false);
    expect(automatedBrowser({})).toBe(false);
    expect(automatedBrowser(undefined)).toBe(false);
  });
});
