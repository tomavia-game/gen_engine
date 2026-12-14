/**
 * The recorder's thresholds, in one place. Times are simulated seconds (ticks / TICK_HZ)
 * unless the name says otherwise; distances are tiles.
 */
export const RECORD = {
  /** Position samples (grid, stuck analysis) and the fallback quest scan run once per this many play seconds. */
  sampleSeconds: 1,

  /* ----------------------------------------------------------------- stuck */
  /** No objective progress for this long while playing gives the first `stuck` event of a spell. */
  stuckFirst: 45,
  /** Each further event of the same spell waits for a window twice as long as the last, up to this. */
  stuckCap: 360,
  /** Average speed under this (tiles per second over the window), or a spread under `idleRadius`: "idle". */
  idleSpeed: 0.2,
  idleRadius: 1.5,
  /** Moved more than idle but never left a circle of this radius around the window's centre: "circling". */
  circleRadius: 6,
  /** The guide's target is in this area and the player's median distance from it stayed at least this: "far"... */
  farTiles: 24,
  /** ...unless they closed in by at least this share of the starting distance (and by `closeMin` tiles). */
  closeShare: 0.25,
  closeMin: 4,

  /* ----------------------------------------------------------------- falls */
  /** An enemy that attacked, aimed or telegraphed this recently is taken as what knocked the player down. */
  attackerSeconds: 4,
  /** Without a recent attacker: a hostile within this distance of the fall is taken as the cause. */
  nearFoe: 3,
  /** A vehicle within this distance moving faster than `vehicleSpeed` tiles per second ran the player down. */
  nearVehicle: 2.5,
  vehicleSpeed: 3,
  /** A need ("hunger") that ran empty this recently is the cause when nothing else is. */
  needSeconds: 20,

  /* -------------------------------------------------------------- the grid */
  /** Grid cells on an area's longer side at most, and the smallest cell (tiles). */
  gridSide: 48,
  gridMinCell: 2,

  /* ------------------------------------------------------------- batching */
  /** Events kept waiting for the next batch at most (older low-value ones are dropped first). */
  pendingEvents: 480,
  /** Bytes left free in a batch below TELEMETRY_LIMITS.batchBytes, for the transport's own wrapping. */
  byteMargin: 512,
  /** A single frame longer than this (ms) counts as this much wall time: a tab that slept is not play. */
  maxFrameMs: 1000,
  /** A jump in state.tick larger than this (a loaded save, a new sim) is not counted as time played. */
  maxTickJump: 600,
} as const;
