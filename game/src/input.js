// NEON SERPENT CIRCUIT — input: keyboard (arrows + WASD, one-handed either
// side) and mouse clicks on the big menu buttons render.js lays out.
// Gameplay itself needs no mouse at all; buttons are for menus only.

import { DIRS } from './world.js';

const KEY_DIRS = {
  ArrowUp: DIRS.up,
  KeyW: DIRS.up,
  ArrowDown: DIRS.down,
  KeyS: DIRS.down,
  ArrowLeft: DIRS.left,
  KeyA: DIRS.left,
  ArrowRight: DIRS.right,
  KeyD: DIRS.right,
};

/**
 * Wire keyboard input to callbacks:
 *   onDirection(dir) — a steering key
 *   onAction(name)   — 'start' | 'restart' | 'pause' | 'mute' | 'menu'
 */
export function bindKeyboard({ onDirection, onAction }) {
  window.addEventListener('keydown', (ev) => {
    const dir = KEY_DIRS[ev.code];
    if (dir) {
      ev.preventDefault();
      onDirection(dir);
      return;
    }
    switch (ev.code) {
      case 'Enter':
      case 'Space':
        ev.preventDefault();
        onAction('start');
        break;
      case 'KeyR':
        onAction('restart');
        break;
      case 'KeyP':
      case 'Escape':
        onAction('pause');
        break;
      case 'KeyM':
        onAction('mute');
        break;
      default:
        break;
    }
  });
}

/**
 * Wire mouse clicks: `hitTest(x, y)` (canvas coordinates) returns a button
 * id or null. Buttons are drawn by render.js at the same coordinates.
 */
export function bindMouse(canvas, onButton) {
  canvas.addEventListener('click', (ev) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((ev.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((ev.clientY - rect.top) / rect.height) * canvas.height;
    onButton(x, y);
  });
}
