// NEON SERPENT CIRCUIT — screenshot scenes behind ?shot=title|play|wave|end.
// Each scene plays the real rules forward from a fresh seeded world, steered
// by an autopilot, so every frame is a frame a real game can reach and the
// same seed always stages the same frame.
//
//  title — a short demo run is played to a finish first (its score is handed
//          back so main.js can put it on the local leaderboard), then a
//          fresh attract world idles behind the menu.
//  play  — the careful pilot chains orbs until the run looks lived-in.
//  wave  — the careful pilot plays on until wave 3, where the arena has
//          begun to shrink.
//  end   — the pilot builds a real score, then stops steering and meets the
//          wall: a genuine game over with a final score worth tabling.

import { createRng } from './random.js';
import { DIRS, createWorld, lethalAt, queueDirection, stepWorld } from './world.js';
import { bounds } from './random.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const ALL_DIRS = [DIRS.up, DIRS.down, DIRS.left, DIRS.right];

function isReverseOf(a, b) {
  return a.x === -b.x && a.y === -b.y;
}

/** Free-space flood from a cell (body treated as wall), capped — a safety sense. */
function openSpace(state, start, cap) {
  const b = bounds(state);
  const body = new Set(state.snake.map((s) => s.x + ',' + s.y));
  const seen = new Set([start.x + ',' + start.y]);
  const stack = [start];
  let count = 0;
  while (stack.length > 0 && count < cap) {
    const c = stack.pop();
    count += 1;
    for (const d of ALL_DIRS) {
      const nx = c.x + d.x;
      const ny = c.y + d.y;
      const key = nx + ',' + ny;
      if (nx < b.minX || nx > b.maxX || ny < b.minY || ny > b.maxY) continue;
      if (body.has(key) || seen.has(key)) continue;
      seen.add(key);
      stack.push({ x: nx, y: ny });
    }
  }
  return count;
}

/**
 * The careful pilot: never picks a lethal move when a safe one exists,
 * prefers the move that keeps the most open space, and drifts toward the
 * orb. Good enough to look like a competent player — not a perfect one.
 */
function carefulDir(state) {
  const head = state.snake[0];
  let best = null;
  let bestScore = -Infinity;
  for (const dir of ALL_DIRS) {
    if (isReverseOf(dir, state.dir)) continue;
    const target = { x: head.x + dir.x, y: head.y + dir.y };
    const growing = state.orb !== null && target.x === state.orb.x && target.y === state.orb.y;
    if (lethalAt(state, dir, growing)) continue;
    const space = openSpace(state, target, 140);
    const dist = state.orb ? Math.abs(state.orb.x - target.x) + Math.abs(state.orb.y - target.y) : 0;
    const score = space * 2 - dist * 3 + (dir === state.dir ? 1 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = dir;
    }
  }
  return best; // null only when every move is lethal
}

function runPilot(state, rng, pilot, maxSteps, until) {
  let steps = 0;
  while (steps < maxSteps && !state.over) {
    if (until && until(state)) break;
    if (pilot === 'careful') {
      const dir = carefulDir(state);
      if (dir) queueDirection(state, dir);
    }
    // 'reckless' never steers: it holds its line into whatever comes.
    stepWorld(state, rng, 0.12);
    steps += 1;
  }
  return steps;
}

/**
 * Stage the named scene. Returns { state, screen, demoScore } — demoScore is
 * a finished run's score for the leaderboard (title and end scenes), else
 * null.
 */
export function stageShot(name, seed) {
  const rng = createRng(seed);

  if (name === 'play') {
    const state = createWorld(rng);
    runPilot(state, rng, 'careful', 900, (s) => s.orbsEaten >= 6 && s.snake.length >= 10);
    return { state, screen: SCREEN_PLAY, demoScore: null };
  }

  if (name === 'wave') {
    const state = createWorld(rng);
    runPilot(state, rng, 'careful', 6000, (s) => s.wave >= 3 && s.orbsThisWave >= 2);
    return { state, screen: SCREEN_PLAY, demoScore: null };
  }

  if (name === 'end') {
    const state = createWorld(rng);
    runPilot(state, rng, 'careful', 900, (s) => s.orbsEaten >= 4);
    state.lives = 1;
    runPilot(state, rng, 'reckless', 900, null);
    return { state, screen: SCREEN_OVER, demoScore: state.score };
  }

  // title (and any unknown name): demo run first, then an attract world.
  const demo = createWorld(rng);
  runPilot(demo, rng, 'careful', 900, (s) => s.orbsEaten >= 3);
  demo.lives = 1;
  runPilot(demo, rng, 'reckless', 900, null);
  const state = createWorld(rng);
  runPilot(state, rng, 'careful', 26, null);
  state.lives = 3;
  state.score = 0;
  return { state, screen: SCREEN_TITLE, demoScore: demo.score };
}
