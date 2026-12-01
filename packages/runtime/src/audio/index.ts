import type { GameSpec } from "@gen/spec";
import type { AudioEngine } from "../contracts";
import { WebAudioEngine, silentEngine, type AudioOptions } from "./engine";

/**
 * Synthesised sound effects and generative music for a game. No audio files.
 *
 * Creates its own AudioContext (suspended until `resume()` is called from a
 * user gesture). Where Web Audio is unavailable (SSR, Node) it returns a
 * silent engine with the same interface. `opts` is for tests and offline
 * rendering and may be omitted.
 */
export function createAudio(spec: GameSpec, opts: AudioOptions = {}): AudioEngine {
  if (!opts.context && typeof AudioContext === "undefined") return silentEngine();
  try {
    return new WebAudioEngine(spec, opts);
  } catch {
    return silentEngine();
  }
}

export { WebAudioEngine, type AudioOptions } from "./engine";
