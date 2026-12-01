import { describe, expect, it } from "vitest";
import { VirtualClock } from "../testing/fake";
import { isConnectionError, RefusalError, retryOnce, TimeoutError } from "./retry";

const connectionError = () => Object.assign(new Error("Connection error."), { name: "APIConnectionError" });

describe("retryOnce", () => {
  it("retries a connection that failed at once even when the deadline refuses retries", async () => {
    const clock = new VirtualClock();
    let calls = 0;
    const out = await retryOnce(async () => {
      if (calls++ === 0) throw connectionError();
      return "ok";
    }, clock, { canRetry: () => false });
    expect(out).toBe("ok");
    expect(calls).toBe(2);
  });

  it("does not retry a slow failure when the deadline refuses, and never retries a refusal", async () => {
    const clock = new VirtualClock();
    let calls = 0;
    await expect(retryOnce(async () => {
      calls++;
      await clock.sleep(5000);
      throw connectionError();
    }, clock, { canRetry: () => false })).rejects.toThrow(/Connection error/);
    expect(calls).toBe(1);

    calls = 0;
    await expect(retryOnce(async () => {
      calls++;
      throw new RefusalError("declined");
    }, clock, { canRetry: () => true })).rejects.toThrow(/declined/);
    expect(calls).toBe(1);
  });

  it("a timeout or a server answer is not a connection error", () => {
    expect(isConnectionError(connectionError())).toBe(true);
    expect(isConnectionError(new TimeoutError("x", 10))).toBe(false);
    expect(isConnectionError(Object.assign(new Error("overloaded"), { status: 529 }))).toBe(false);
  });
});
