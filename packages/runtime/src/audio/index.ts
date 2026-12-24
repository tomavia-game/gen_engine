import type { GameSpec } from "@gen/spec";
import type { AudioEngine } from "../contracts";
import { WebAudioEngine, silentEngine, type AudioOptions } from "./engine";

export function createAudio(spec: GameSpec, opts: AudioOptions = {}): AudioEngine {
  if (!opts.context && typeof AudioContext === "undefined") return silentEngine();
  try {
    return new WebAudioEngine(spec, opts);
  } catch {
    return silentEngine();
  }
}

export { WebAudioEngine, type AudioOptions } from "./engine";
