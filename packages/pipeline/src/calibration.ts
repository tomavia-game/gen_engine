import { parseCalibration, type Calibration, type PipelineHost, type VerifyOptions } from "@gen/spec";
import { hasPlayData } from "@gen/verify";

type PlayHost = Pick<PipelineHost, "env" | "playData">;
const LOADED = new WeakMap<PlayHost, Promise<Calibration | undefined>>();

export function playCalibration(host: PlayHost): Promise<Calibration | undefined> {
  let p = LOADED.get(host);
  if (!p) {
    p = load(host);
    LOADED.set(host, p);
  }
  return p;
}

async function load(host: PlayHost): Promise<Calibration | undefined> {
  if (host.env.PIPELINE_TELEMETRY === "0" || !host.playData) return undefined;
  try {
    const cal = parseCalibration((await host.playData())?.calibration);
    return hasPlayData(cal) ? cal : undefined;
  } catch {
    return undefined;
  }
}

export function withCalibration(options: VerifyOptions, cal: Calibration | undefined): VerifyOptions {
  if (!cal || options.staticOnly || options.human?.off || options.human?.calibration !== undefined) return options;
  return { ...options, human: { ...options.human, calibration: cal } };
}
