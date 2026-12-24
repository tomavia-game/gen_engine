export const RECORD = {
  sampleSeconds: 1,

  stuckFirst: 45,
  stuckTail: 20,
  stuckCap: 360,
  idleSpeed: 0.2,
  idleRadius: 1.5,
  circleRadius: 6,
  farTiles: 24,
  closeShare: 0.25,
  closeMin: 4,
  pushShare: 0.5,
  pushSpeed: 1,
  spellActions: 4,

  idleSeconds: 10,
  pathSeconds: 5,

  attackerSeconds: 4,
  nearFoe: 3,
  nearVehicle: 2.5,
  vehicleSpeed: 3,
  needSeconds: 20,

  gridSide: 48,
  gridMinCell: 2,

  pendingEvents: 480,
  byteMargin: 512,
  maxFrameMs: 1000,
  maxTickJump: 600,
} as const;
