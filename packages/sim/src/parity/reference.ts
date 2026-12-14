/**
 * Reference behaviours the simulation is held to, by mechanic family. Each parity test file
 * (`side.test.ts`, `top.test.ts`, ...) drives the real sim with scripted input, measures one
 * behaviour and checks it against a range here.
 *
 * Source: docs/feedback/research/mechanics-reference.md (the numbered "Reference behaviours" of
 * each section, with its confidence tags) and the stream brief's conventions. Frames are ticks at
 * 60 per second. Body widths are the player's collider width (SIDE.bodyW, TOP.bodyW).
 *
 * Each family is its own exported const so workers can add sections without touching each other's.
 */

/** Section 5, side-view platformer movement. */
export const SIDE_REF = {
  /** 5.4 #1: frames from rest to full run speed on the ground (Celeste 0.09 s = 5-6 f). */
  runToTopFrames: [3, 12],
  /** 5.4 #1: frames from full run speed to a stop with no input (under 0.15 s). */
  stopFrames: [2, 9],
  /** 5.4 #2: air acceleration as a share of ground acceleration (Celeste 0.65). */
  airAccelShare: [0.5, 1],
  /** 5.4 #3: airborne frames after walking off a ledge on which a jump still fires (Celeste 6 f). */
  coyoteFrames: [4, 8],
  /** 5.4 #4: frames from a jump press before landing to the take-off it still produces. */
  bufferFrames: [4, 8],
  /** 5.4 #5: height of a one-frame tap as a share of a held jump (Celeste ~25%, Sonic ~38%; brief 35-50%). */
  minHopShare: [0.25, 0.5],
  /** 5.4 #6: gravity near the apex, jump held, as a share of rising gravity (Celeste 0.5). */
  apexHangShare: [0.4, 0.7],
  /** 5.4 #6: the hang band, |vy| below this share of the jump speed (Celeste 40/105 = 0.38). */
  apexHangBand: [0.25, 0.5],
  /** Brief: falling gravity as a multiple of rising gravity (outside the hang band). */
  fallGravityMul: [1.5, 2.5],
  /** 5.4 #8: terminal fall speed as a multiple of the jump speed (Celeste 1.5, brief 1.5-2.3). */
  terminalOverJump: [1.5, 2.3],
  /** 5.4 #9: largest head overlap with a ceiling corner, in body widths, that is nudged round (Celeste 0.5). */
  headCornerBodies: [0.3, 0.55],
  /** Brief: landing this far short of a ledge top (tiles, a few pixels at 16 px a tile) snaps up onto it. */
  ledgeSnapTiles: [0.1, 0.35],
  /** 5.4 #10: frames of input lock-out toward the wall after a wall jump (Celeste 0.16 s = 10 f). */
  wallJumpLockFrames: [4, 12],
  /** 5.4 #10: a wall jump is allowed this far off the wall, in body widths (Celeste 3/8). */
  wallJumpReachBodies: [0.25, 0.5],
  /** 5.4 #11: wall slide speed as a share of the terminal fall speed (Celeste starts at 0.12). */
  wallSlideShare: [0.08, 0.3],
  /** 5.4 #12: dash length in tiles (Celeste 4.5), its duration in frames (Celeste 9) and cooldown in seconds (0.2-0.6). */
  dashTiles: [3, 5],
  dashFrames: [6, 15],
  dashCooldown: [0.2, 0.6],
  /** 6.3 #5, side view as well: seconds of invulnerability after a hit (0.75-1.5 s). */
  hurtInvuln: [0.75, 1.5],
} as const;

/** Section 6, top-view movement and dodging. */
export const TOP_REF = {
  /** 6.3 #1: frames to full walking speed, and to stop after release. */
  walkToTopFrames: [1, 6],
  stopFrames: [1, 6],
  /** 6.3 #2: diagonal speed over cardinal speed. */
  diagonalRatio: [0.99, 1.01],
  /** 6.3 #3: dodge length in body widths (2-4.5) and duration in seconds (0.1-0.25). */
  dodgeBodies: [2, 4.5],
  dodgeSeconds: [0.1, 0.25],
  /** 6.3 #3: share of the dodge that is invulnerable (at least half; the brief asks for "most but not all"). */
  dodgeInvulnShare: [0.5, 1],
  /** 6.3 #4: dodge cooldown in seconds, and how early a press during it is still kept (~6 f). */
  dodgeCooldown: [0.2, 0.6],
  dodgeBufferFrames: [6, 12],
  /** Brief: frames after a dodge ends before the player can attack or steer again. */
  dodgeRecoveryFrames: [0, 6],
  /** 6.3 #5: seconds of invulnerability after a hit, with the Invulnerable flag up throughout. */
  hurtInvuln: [0.75, 1.5],
  /** 6.3 #6: a contact hit moves the player this many body widths from the source, input locked 12-20 f. */
  knockbackBodies: [1, 2],
  hurtLockFrames: [12, 20],
  /** 6.2 / brief: frames from an Attack press to the first frame a melee swing can hit (under ~8). */
  swingStartupFrames: [0, 8],
  /** Brief: whole basic swing, start to end, in frames (startup 3-6, active 3-6, recovery 8-12). */
  swingTotalFrames: [12, 24],
  /** Brief and 3.3: an Attack press this many frames before the next swing is allowed still fires. */
  attackBufferFrames: [6, 12],
} as const;

export type Range = readonly [number, number];
export const within = (v: number, r: Range): boolean => v >= r[0] - 1e-9 && v <= r[1] + 1e-9;
