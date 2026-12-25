import { describe, expect, it } from "vitest";
import { answerIndex } from "./Dialogue";

const key = (code: string, over: object = {}) => ({ code, repeat: false, ctrlKey: false, metaKey: false, altKey: false, ...over });

describe("the number in front of an answer is its key", () => {
  it("takes the number row and the number pad", () => {
    expect(answerIndex(key("Digit1"))).toBe(0);
    expect(answerIndex(key("Numpad3"))).toBe(2);
  });
  it("ignores zero, letters, a held key and a browser shortcut", () => {
    for (const k of [key("Digit0"), key("KeyE"), key("Digit1", { repeat: true }), key("Digit2", { ctrlKey: true })]) expect(answerIndex(k)).toBe(-1);
  });
});
