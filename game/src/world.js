// NEON SERPENT CIRCUIT — the world: pure game logic, no DOM, no timers.
// main.js drives it in real time; shots.js drives it in fast-forward; the
// playtest imports it in Node and checks the collision edge cases directly.
//
// Fairness rules baked in here:
//  - Collision is exact grid membership: the head dies only when its next
//    cell is truly a wall cell or a body cell. The tail tip is not lethal on
//    a non-growing step, because it vacates that cell in the same step.
//  - A crash is checked BEFORE the move. With a shield (or during the
//    post-life grace) the move is simply refused and the serpent waits —
//    it never dies from a turn that was queued legally.
//  - Turn inputs queue up to 2 deep and are validated against the last
//    direction actually applied, so a fast "up then left" while moving
//    right turns the corner instead of reversing into the neck.

import {
  COMBO,
  GRID,
  INVULN_SECONDS,
  LIVES_START,
  SCORE,
  SHIELD_EVERY_ORBS,
  STUN_SECONDS,
  waveInset,
  waveQuota,
  waveSpeed,
} from './config.js';
import { bounds, randomFreeCell } from './random.js';

export const EVENT = {
  NONE: 0,
  ORB: 1, // an energy orb was eaten
  SHIELD_PICKUP: 2, // a shield pickup was collected
  SHIELD_BREAK: 4, // a shield absorbed a crash
  CRASH: 8, // a life was lost
  WAVE: 16, // a wave was cleared
  OVER: 32, // the last life was lost
  BOOST: 64, // a speed zone was entered
};

export const DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

function sameDir(a, b) {
  return a.x === b.x && a.y === b.y;
}

function isReverse(a, b) {
  return a.x === -b.x && a.y === -b.y;
}

/** A fresh run: wave 1, three lives, a short serpent at the arena centre. */
export function createWorld(rng) {
  const state = {
    cols: GRID.cols,
    rows: GRID.rows,
    wave: 1,
    inset: waveInset(1),
    snake: [],
    dir: DIRS.right,
    dirQueue: [],
    score: 0,
    lives: LIVES_START,
    combo: 0,
    comboT: 0,
    mult: 1,
    orbsEaten: 0,
    orbsThisWave: 0,
    quota: waveQuota(1),
    orb: null,
    pickup: null,
    shield: false,
    boostT: 0,
    invulnT: 0,
    stunT: 0,
    zones: [],
    over: false,
    steps: 0,
  };
  resetSerpent(state);
  placeZones(state, rng);
  state.orb = randomFreeCell(rng, state);
  return state;
}

/** Put the serpent back at the centre of the current arena, length 4. */
export function resetSerpent(state) {
  const b = bounds(state);
  const cy = Math.floor((b.minY + b.maxY) / 2);
  const cx = Math.floor((b.minX + b.maxX) / 2) - 2;
  state.snake = [
    { x: cx + 3, y: cy },
    { x: cx + 2, y: cy },
    { x: cx + 1, y: cy },
    { x: cx, y: cy },
  ];
  state.dir = DIRS.right;
  state.dirQueue = [];
}

/** Two speed-zone patches per wave, clear of the centre spawn lane. */
export function placeZones(state, rng) {
  const b = bounds(state);
  const cy = Math.floor((b.minY + b.maxY) / 2);
  state.zones = [];
  let guard = 0;
  while (state.zones.length < 2 && guard < 60) {
    guard += 1;
    const w = 4;
    const h = 3;
    const x = b.minX + Math.floor(rng() * Math.max(1, b.maxX - b.minX - w - 4)) + 2;
    const y = b.minY + Math.floor(rng() * Math.max(1, b.maxY - b.minY - h - 2)) + 1;
    if (Math.abs(y + 1 - cy) <= 1 && x < state.cols / 2) continue; // keep spawn lane clear
    const overlaps = state.zones.some((z) => x < z.x + z.w && x + w > z.x && y < z.y + z.h && y + h > z.y);
    if (!overlaps) state.zones.push({ x, y, w, h });
  }
}

export function inZone(state, cell) {
  return state.zones.some((z) => cell.x >= z.x && cell.x < z.x + z.w && cell.y >= z.y && cell.y < z.y + z.h);
}

/** Queue a turn. Returns false when the queue is full or the turn is a no-op. */
export function queueDirection(state, dir) {
  if (state.dirQueue.length >= 2) return false;
  const last = state.dirQueue.length > 0 ? state.dirQueue[state.dirQueue.length - 1] : state.dir;
  if (sameDir(dir, last)) return false;
  state.dirQueue.push(dir);
  return true;
}

/**
 * Would the head's next cell (moving in `dir`) kill the serpent?
 * `growing` matters: when the next cell holds the orb the tail stays put,
 * so the tail tip counts as body for this check.
 */
export function lethalAt(state, dir, growing) {
  const head = state.snake[0];
  const nx = head.x + dir.x;
  const ny = head.y + dir.y;
  const b = bounds(state);
  if (nx < b.minX || nx > b.maxX || ny < b.minY || ny > b.maxY) return true;
  const body = growing ? state.snake : state.snake.slice(0, -1);
  for (const seg of body) {
    if (seg.x === nx && seg.y === ny) return true;
  }
  return false;
}

/**
 * Advance the serpent one cell. `dt` is the step's duration in seconds
 * (used for the stun timer). Returns an EVENT bitmask.
 */
export function stepWorld(state, rng, dt) {
  if (state.over) return EVENT.NONE;
  let events = EVENT.NONE;

  if (state.stunT > 0) {
    state.stunT -= dt;
    return events;
  }

  // Apply at most one queued turn per step, validated against the current
  // direction of travel: a true 180° reversal into the neck is dropped,
  // anything else — including the second half of a fast corner — applies.
  while (state.dirQueue.length > 0) {
    const next = state.dirQueue.shift();
    if (isReverse(next, state.dir)) continue;
    state.dir = next;
    break;
  }

  const head = state.snake[0];
  const target = { x: head.x + state.dir.x, y: head.y + state.dir.y };
  const growing = state.orb !== null && target.x === state.orb.x && target.y === state.orb.y;

  if (lethalAt(state, state.dir, growing)) {
    if (state.shield) {
      state.shield = false;
      state.stunT = STUN_SECONDS;
      return EVENT.SHIELD_BREAK;
    }
    if (state.invulnT > 0) {
      state.stunT = Math.min(STUN_SECONDS, state.invulnT);
      return EVENT.NONE; // grace: the move is refused, no death
    }
    state.lives -= 1;
    events |= EVENT.CRASH;
    if (state.lives <= 0) {
      state.over = true;
      return events | EVENT.OVER;
    }
    resetSerpent(state);
    state.invulnT = INVULN_SECONDS;
    if (state.orb === null || !insideArena(state, state.orb)) state.orb = randomFreeCell(rng, state);
    return events;
  }

  // Move: new head in, tail out unless growing.
  state.snake.unshift(target);
  if (!growing) state.snake.pop();
  state.steps += 1;

  const wasBoosted = state.boostT > 0;
  if (inZone(state, target) && !wasBoosted) {
    state.boostT = 3.0;
    events |= EVENT.BOOST;
  }

  if (growing) {
    state.combo = state.comboT > 0 ? state.combo + 1 : 1;
    state.comboT = COMBO.windowSeconds;
    state.mult = Math.min(COMBO.maxMultiplier, state.combo);
    state.score += SCORE.orb * state.mult * (wasBoosted ? 2 : 1);
    state.orbsEaten += 1;
    state.orbsThisWave += 1;
    events |= EVENT.ORB;
    state.orb = randomFreeCell(rng, state);
    if (state.orbsEaten % SHIELD_EVERY_ORBS === 0 && !state.shield && state.pickup === null) {
      const cell = randomFreeCell(rng, state);
      if (cell) state.pickup = cell;
    }
    if (state.orbsThisWave >= state.quota) {
      state.score += SCORE.waveClear * state.wave;
      state.wave += 1;
      state.inset = waveInset(state.wave);
      state.quota = waveQuota(state.wave);
      state.orbsThisWave = 0;
      resetSerpent(state);
      placeZones(state, rng);
      state.orb = randomFreeCell(rng, state);
      state.pickup = null;
      events |= EVENT.WAVE;
    }
  } else if (state.pickup !== null && target.x === state.pickup.x && target.y === state.pickup.y) {
    state.shield = true;
    state.pickup = null;
    events |= EVENT.SHIELD_PICKUP;
  }

  return events;
}

function insideArena(state, cell) {
  const b = bounds(state);
  return cell.x >= b.minX && cell.x <= b.maxX && cell.y >= b.minY && cell.y <= b.maxY;
}

/** The serpent's current speed in cells per second (overdrive included). */
export function currentSpeed(state) {
  const base = waveSpeed(state.wave);
  return state.boostT > 0 ? Math.min(18, base * 1.3) : base;
}

/** Per-frame timers (combo decay, boost, grace) — called by main.js only. */
export function tickTimers(state, dt) {
  if (state.comboT > 0) {
    state.comboT -= dt;
    if (state.comboT <= 0) {
      state.combo = 0;
      state.mult = 1;
    }
  }
  if (state.boostT > 0) state.boostT -= dt;
  if (state.invulnT > 0) state.invulnT -= dt;
}
