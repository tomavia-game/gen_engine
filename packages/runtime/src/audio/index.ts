import type { GameSpec } from "@gen/spec";
import type { AudioEngine } from "../contracts";

/** Synthesised sound effects and generative music. Stub: replaced by the audio work. */
export function createAudio(_spec: GameSpec): AudioEngine {
  return {
    async resume() {},
    handle() {},
    ui() {},
    setVolume() {},
    setPaused() {},
    destroy() {},
  };
}
