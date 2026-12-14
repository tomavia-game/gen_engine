/**
 * The aggregator: raw telemetry batches folded into per-game accumulators (acc.ts), and the
 * files under `telemetry/` derived from them (summary, index, lessons, calibration), plus the
 * export run that reads raw batches after a cursor and writes the files (export.ts).
 * Test helpers that make synthetic sessions are in `./testing` (not exported here).
 */
export * from "./hist";
export * from "./acc";
export * from "./closed";
export * from "./epoch";
export * from "./baseline";
export * from "./summary";
export * from "./catalog";
export * from "./calibration";
export * from "./lessons";
export * from "./export";
export * from "./session";
export { sig3, stableJson } from "./util";
