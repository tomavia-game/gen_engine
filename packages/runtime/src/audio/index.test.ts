import { describe, expect, it } from "vitest";
import { createAudio } from "./index";
import { testSpec, testState } from "./testkit";

describe("createAudio", () => {
  it("returns a silent engine where Web Audio does not exist (SSR, Node)", async () => {
    expect(typeof AudioContext).toBe("undefined");
    const a = createAudio(testSpec());
    await a.resume();
    a.handle([{ t: "toast", text: "hi" }], testState());
    a.ui("ui_select");
    a.setVolume(0.5, 0.5);
    a.setPaused(true);
    a.setPaused(false);
    a.destroy();
  });
});
