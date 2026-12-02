// NEON SERPENT CIRCUIT — boot and game flow: the screen state machine
// (title → play → game over → play again), the real-time loop that drives
// world.js, the local leaderboard, and the ?shot= staging hook the
// screenshot driver uses. No network requests anywhere: the leaderboard is
// this machine's own top-5, kept in localStorage.

import { BANNER_SECONDS } from './config.js';
import { createRng } from './random.js';
import {
  EVENT,
  createWorld,
  currentSpeed,
  queueDirection,
  stepWorld,
  tickTimers,
} from './world.js';
import {
  SCREEN_OVER,
  SCREEN_PLAY,
  SCREEN_TITLE,
  buttonsFor,
  drawOver,
  drawPlay,
  drawTitle,
} from './render.js';
import { bindKeyboard, bindMouse } from './input.js';
import {
  setMuted,
  sfxBoost,
  sfxClick,
  sfxCrash,
  sfxGameOver,
  sfxOrb,
  sfxShieldBreak,
  sfxShieldPickup,
  sfxWave,
  unlockAudio,
} from './audio.js';
import { stageShot } from './shots.js';

const LB_KEY = 'neon-serpent-circuit-top5';

function loadLeaderboard() {
  try {
    const raw = window.localStorage.getItem(LB_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((e) => e && Number.isFinite(e.score) && Number.isFinite(e.wave))
      .slice(0, 5);
  } catch {
    return [];
  }
}

function recordScore(entries, score, wave) {
  const entry = { score, wave };
  const next = [...entries, entry].sort((a, b) => b.score - a.score).slice(0, 5);
  try {
    window.localStorage.setItem(LB_KEY, JSON.stringify(next));
  } catch {
    // Storage can be unavailable (private mode); the table still shows.
  }
  return { entries: next, highlight: next.indexOf(entry) };
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const shotSeed = Number(params.get('seed') ?? '1') || 1;

const G = {
  screen: SCREEN_TITLE,
  state: null,
  rng: createRng((Date.now() % 2147483647) || 1),
  acc: 0,
  bannerT: 0,
  bannerWave: 1,
  paused: false,
  muted: false,
  entries: loadLeaderboard(),
  highlight: -1,
  lastTs: 0,
};

function best() {
  return G.entries.length > 0 ? G.entries[0].score : 0;
}

function startGame() {
  G.state = createWorld(G.rng);
  G.screen = SCREEN_PLAY;
  G.paused = false;
  G.highlight = -1;
  G.acc = 0;
  G.bannerWave = 1;
  G.bannerT = BANNER_SECONDS * 0.7; // a short "WAVE 1" breath, then go
}

function toTitle() {
  G.state = createWorld(G.rng);
  G.screen = SCREEN_TITLE;
  G.paused = false;
}

function gameOver() {
  const { entries, highlight } = recordScore(G.entries, G.state.score, G.state.wave);
  G.entries = entries;
  G.highlight = highlight;
  G.screen = SCREEN_OVER;
  sfxGameOver();
}

function handleEvents(events) {
  if (events & EVENT.ORB) sfxOrb(G.state.combo);
  if (events & EVENT.SHIELD_PICKUP) sfxShieldPickup();
  if (events & EVENT.SHIELD_BREAK) sfxShieldBreak();
  if (events & EVENT.BOOST) sfxBoost();
  if (events & EVENT.WAVE) {
    sfxWave();
    G.bannerWave = G.state.wave;
    G.bannerT = BANNER_SECONDS;
  }
  if ((events & EVENT.CRASH) && !(events & EVENT.OVER)) sfxCrash();
  if (events & EVENT.OVER) gameOver();
}

function update(dt) {
  if (G.screen !== SCREEN_PLAY || G.paused || G.state === null) return;
  if (G.bannerT > 0) {
    G.bannerT -= dt; // the breather: banner up, circuit held, no danger
    return;
  }
  tickTimers(G.state, dt);
  G.acc += dt;
  let interval = 1 / currentSpeed(G.state);
  let guard = 0;
  while (G.acc >= interval && guard < 8) {
    G.acc -= interval;
    guard += 1;
    const events = stepWorld(G.state, G.rng, interval);
    handleEvents(events);
    if (G.screen !== SCREEN_PLAY) return; // game over mid-batch
    if (G.bannerT > 0) {
      G.acc = 0; // wave cleared: discard leftover time into the breather
      return;
    }
    interval = 1 / currentSpeed(G.state);
  }
}

function draw(time) {
  const view = {
    state: G.state,
    best: best(),
    time,
    muted: G.muted,
    entries: G.entries,
    highlight: G.highlight,
    bannerWave: G.bannerT > 0 ? G.bannerWave : 0,
    paused: G.paused,
  };
  if (G.screen === SCREEN_TITLE) drawTitle(ctx, view);
  else if (G.screen === SCREEN_OVER) drawOver(ctx, view);
  else drawPlay(ctx, view);
}

function frame(ts) {
  const time = ts / 1000;
  const dt = Math.min(0.05, G.lastTs === 0 ? 0 : time - G.lastTs);
  G.lastTs = time;
  if (shotName === null) update(dt);
  draw(time);
  window.requestAnimationFrame(frame);
}

// ---- input wiring ----

bindKeyboard({
  onDirection(dir) {
    unlockAudio();
    if (G.screen === SCREEN_PLAY && !G.paused) queueDirection(G.state, dir);
  },
  onAction(name) {
    unlockAudio();
    if (name === 'mute') {
      G.muted = !G.muted;
      setMuted(G.muted);
      return;
    }
    if (name === 'pause') {
      if (G.screen === SCREEN_PLAY) G.paused = !G.paused;
      return;
    }
    if (name === 'start') {
      if (G.screen === SCREEN_TITLE || G.screen === SCREEN_OVER) startGame();
      return;
    }
    if (name === 'restart') {
      if (G.screen !== SCREEN_TITLE) startGame();
    }
  },
});

bindMouse(canvas, (x, y) => {
  unlockAudio();
  const screen = G.paused ? 'pause' : G.screen;
  for (const b of buttonsFor(screen)) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      sfxClick();
      if (b.id === 'start' || b.id === 'restart') startGame();
      else if (b.id === 'menu') toTitle();
      else if (b.id === 'resume') G.paused = false;
      return;
    }
  }
});

// ---- boot ----

if (shotName !== null) {
  const staged = stageShot(shotName, shotSeed);
  G.state = staged.state;
  G.screen = staged.screen;
  if (staged.demoScore !== null && shotName !== 'end') {
    G.entries = recordScore(G.entries, staged.demoScore, 1).entries;
  }
  if (shotName === 'end') {
    const rec = recordScore(G.entries, staged.state.score, staged.state.wave);
    G.entries = rec.entries;
    G.highlight = rec.highlight;
  }
} else {
  G.state = createWorld(G.rng);
}

// Exposed for the headless playtest (and curious players in devtools).
window.__game = {
  get screen() {
    return G.screen;
  },
  get state() {
    return G.state;
  },
  get entries() {
    return G.entries;
  },
  start: startGame,
  title: toTitle,
};

window.requestAnimationFrame(frame);
// In shot mode the scene is staged synchronously above; flag readiness once
// the first frame has had a chance to paint.
if (shotName !== null) {
  window.requestAnimationFrame(() => {
    window.__shotReady = true;
  });
}
