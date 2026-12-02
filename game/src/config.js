// NEON SERPENT CIRCUIT — shared tuning constants.
// One place for every number that shapes the game's feel, so the pacing can
// be audited at a glance: speed curve, combo window, arena shrink, scoring.

export const VIEW = { width: 1280, height: 720 };

// The circuit grid. The playfield is centred under the HUD band.
export const GRID = { cols: 48, rows: 24, cell: 24 };
export const FIELD = {
  x: (VIEW.width - GRID.cols * GRID.cell) / 2, // 64
  y: 96,
  width: GRID.cols * GRID.cell, // 1152
  height: GRID.rows * GRID.cell, // 576
};

// HUD band across the top of the screen.
export const HUD = { height: 88 };

// Movement rhythm: a comfortable base speed, +5% per wave, hard-capped so a
// long run never turns into a reflex test. Difficulty arrives first from the
// longer body, then the shrinking arena, then this gentle speed curve.
export const SPEED = {
  base: 7.0, // cells per second on wave 1
  perWave: 1.05, // multiplier per wave cleared
  cap: 14.0, // cells per second, never faster
  boostFactor: 1.3, // speed-zone overdrive multiplier
  boostSeconds: 3.0,
};

export function waveSpeed(wave) {
  return Math.min(SPEED.cap, SPEED.base * Math.pow(SPEED.perWave, wave - 1));
}

// The arena starts shrinking on wave 3, one cell per side per wave, capped.
export function waveInset(wave) {
  return Math.min(5, Math.max(0, wave - 2));
}

// Orbs needed to clear a wave: a short first wave, then slowly longer.
export function waveQuota(wave) {
  return 5 + wave; // wave 1 -> 6, wave 2 -> 7, ...
}

export const COMBO = {
  windowSeconds: 4.0, // eat again within this to keep the chain
  maxMultiplier: 5,
};

export const SCORE = {
  orb: 10, // times the combo multiplier (times 2 in overdrive)
  waveClear: 50, // times the wave number
};

export const LIVES_START = 3;
export const SHIELD_EVERY_ORBS = 5; // a shield pickup spawns every 5th orb
export const INVULN_SECONDS = 2.0; // grace after losing a life
export const STUN_SECONDS = 0.35; // pause when a shield eats a crash
export const BANNER_SECONDS = 1.4; // wave-clear breather

// Palette: deep-space background, neon circuit colours, flat and readable.
export const COLORS = {
  bg: '#070a14',
  hudBg: '#0b1020',
  gridLine: 'rgba(64, 96, 178, 0.16)',
  wall: '#1d2b52',
  wallEdge: '#3d5bdb',
  snakeHead: '#7dffcb',
  snakeBody: '#22c98d',
  snakeTail: '#0f7a5c',
  orb: '#ffd94d',
  orbCore: '#fff3b0',
  shield: '#57c7ff',
  zone: 'rgba(255, 145, 48, 0.16)',
  zoneEdge: 'rgba(255, 145, 48, 0.55)',
  text: '#eaf2ff',
  dim: '#8fa3c8',
  accent: '#ff5d8f',
  good: '#7dffcb',
};
