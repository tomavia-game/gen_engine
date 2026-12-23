export const SIDE_REF = {
  runToTopFrames: [3, 12],
  stopFrames: [2, 9],
  airAccelShare: [0.5, 1],
  coyoteFrames: [4, 8],
  bufferFrames: [4, 8],
  minHopShare: [0.25, 0.5],
  apexHangShare: [0.4, 0.7],
  apexHangBand: [0.25, 0.5],
  fallGravityMul: [1.5, 2.5],
  terminalOverJump: [1.5, 2.3],
  headCornerBodies: [0.3, 0.55],
  ledgeSnapTiles: [0.1, 0.35],
  wallJumpLockFrames: [4, 12],
  wallJumpReachBodies: [0.25, 0.5],
  wallSlideShare: [0.08, 0.3],
  dashTiles: [3, 5],
  dashFrames: [6, 15],
  dashCooldown: [0.2, 0.6],
  hurtInvuln: [0.75, 1.5],
} as const;

export const TOP_REF = {
  walkToTopFrames: [1, 6],
  stopFrames: [1, 6],
  diagonalRatio: [0.99, 1.01],
  dodgeBodies: [2, 4.5],
  dodgeSeconds: [0.1, 0.25],
  dodgeInvulnShare: [0.5, 1],
  dodgeCooldown: [0.2, 0.6],
  dodgeBufferFrames: [6, 12],
  dodgeRecoveryFrames: [0, 6],
  hurtInvuln: [0.75, 1.5],
  knockbackBodies: [1, 2],
  hurtLockFrames: [12, 20],
  swingStartupFrames: [0, 8],
  swingTotalFrames: [12, 24],
  attackBufferFrames: [6, 12],
} as const;

export type Range = readonly [number, number];
export const within = (v: number, r: Range): boolean => v >= r[0] - 1e-9 && v <= r[1] + 1e-9;
