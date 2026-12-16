/**
 * Play data for the human stage of verification (stream G; the file is stream H's).
 *
 * The calibration file reaches the pipeline through the host seam (`PipelineHost.playData`, stream H's
 * one method for the committed `telemetry/` files), never by an import here, so a host that gives none
 * (the fake host, the identity test's) runs exactly as before. Its effect is clamped inside @gen/verify (HUMAN_CALIBRATION) and has a switch:
 * PIPELINE_TELEMETRY=0 leaves every verify call as it was.
 */
import { parseCalibration, type Calibration, type PipelineHost, type VerifyOptions } from "@gen/spec";
import { hasPlayData } from "@gen/verify";

type PlayHost = Pick<PipelineHost, "env" | "playData">;
const LOADED = new WeakMap<PlayHost, Promise<Calibration | undefined>>();

/** The host's calibration file when it has usable data and play data is not switched off; else undefined. Never throws. */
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

/**
 * Verify options with the calibration added for the human stage. The very same object when there is
 * none, for a static-only call, or when the caller already chose (`human.off` or its own calibration).
 */
export function withCalibration(options: VerifyOptions, cal: Calibration | undefined): VerifyOptions {
  if (!cal || options.staticOnly || options.human?.off || options.human?.calibration !== undefined) return options;
  return { ...options, human: { ...options.human, calibration: cal } };
}
