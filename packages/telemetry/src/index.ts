/**
 * @gen/telemetry: play telemetry between the player and the files in `telemetry/`.
 *
 *   record/     what a play session becomes: a pure recorder fed with sim state and events
 *               (no DOM, no clock of its own), used by the browser collector in @gen/runtime
 *               and by the headless bot sessions that test the aggregator.
 *   aggregate/  raw batches folded into mergeable per-game accumulators, and the summaries,
 *               lessons and calibration derived from them.
 *
 * The wire format and the file formats are contracts in `@gen/spec` (telemetry.ts).
 * Nothing here imports a browser, a server or the pipeline; `./data` (not re-exported
 * here, so the browser bundle never carries it) holds the committed files for consumers.
 */
export * from "./record";
export * from "./aggregate";
