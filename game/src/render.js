// NEON SERPENT CIRCUIT — rendering. Everything is drawn flat on one canvas:
// no tilt, no strobe, high-contrast text. The playfield sits centred under
// the HUD band; the score is top-centre and big; lives live in the top-right
// corner; the wave number sits beside the score. Menu buttons are large
// (56px tall) and bottom-centre, where the cursor rests.

import { COLORS, COMBO, FIELD, GRID, HUD, VIEW } from './config.js';
import { bounds } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

// Button layout shared by the drawing code and main.js's click hit-test.
export function buttonsFor(screen) {
  if (screen === SCREEN_TITLE) {
    return [{ id: 'start', x: 500, y: 584, w: 280, h: 56, label: '▶  START' }];
  }
  if (screen === SCREEN_OVER) {
    return [
      { id: 'restart', x: 430, y: 596, w: 280, h: 56, label: '↻  PLAY AGAIN' },
      { id: 'menu', x: 726, y: 596, w: 150, h: 56, label: 'MENU' },
    ];
  }
  if (screen === 'pause') {
    return [{ id: 'resume', x: 520, y: 420, w: 240, h: 56, label: 'RESUME' }];
  }
  return [];
}

function cellRect(state, cx, cy) {
  return {
    x: FIELD.x + cx * GRID.cell,
    y: FIELD.y + cy * GRID.cell,
    w: GRID.cell,
    h: GRID.cell,
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawButton(ctx, b, hot) {
  ctx.save();
  ctx.fillStyle = hot ? '#274b2f' : '#12261a';
  ctx.strokeStyle = COLORS.good;
  ctx.lineWidth = 2;
  roundRect(ctx, b.x, b.y, b.w, b.h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COLORS.good;
  ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  ctx.restore();
}

function drawButtons(ctx, screen) {
  for (const b of buttonsFor(screen)) drawButton(ctx, b, false);
}

function drawField(ctx, state, time) {
  const b = bounds(state);
  // Backdrop + grid.
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#0a0f1e';
  ctx.fillRect(FIELD.x, FIELD.y, FIELD.width, FIELD.height);
  ctx.strokeStyle = COLORS.gridLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 1; x < GRID.cols; x += 1) {
    ctx.moveTo(FIELD.x + x * GRID.cell, FIELD.y);
    ctx.lineTo(FIELD.x + x * GRID.cell, FIELD.y + FIELD.height);
  }
  for (let y = 1; y < GRID.rows; y += 1) {
    ctx.moveTo(FIELD.x, FIELD.y + y * GRID.cell);
    ctx.lineTo(FIELD.x + FIELD.width, FIELD.y + y * GRID.cell);
  }
  ctx.stroke();

  // Walled-off margin (the shrunk arena) reads as solid circuit wall.
  ctx.fillStyle = 'rgba(29, 43, 82, 0.55)';
  const px = FIELD.x + b.minX * GRID.cell;
  const py = FIELD.y + b.minY * GRID.cell;
  const pw = (b.maxX - b.minX + 1) * GRID.cell;
  const ph = (b.maxY - b.minY + 1) * GRID.cell;
  if (state.inset > 0) {
    ctx.fillRect(FIELD.x, FIELD.y, FIELD.width, b.minY * GRID.cell);
    ctx.fillRect(FIELD.x, FIELD.y + (b.maxY + 1) * GRID.cell, FIELD.width, FIELD.height - (b.maxY + 1) * GRID.cell);
    ctx.fillRect(FIELD.x, py, b.minX * GRID.cell, ph);
    ctx.fillRect(FIELD.x + (b.maxX + 1) * GRID.cell, py, FIELD.width - (b.maxX + 1) * GRID.cell, ph);
  }
  ctx.strokeStyle = COLORS.wallEdge;
  ctx.lineWidth = 3;
  ctx.strokeRect(px - 2, py - 2, pw + 4, ph + 4);

  // Speed zones: warm patches with chevrons — a visible, deliberate risk.
  for (const z of state.zones) {
    const zx = FIELD.x + z.x * GRID.cell;
    const zy = FIELD.y + z.y * GRID.cell;
    ctx.fillStyle = COLORS.zone;
    ctx.fillRect(zx, zy, z.w * GRID.cell, z.h * GRID.cell);
    ctx.strokeStyle = COLORS.zoneEdge;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(zx + 1, zy + 1, z.w * GRID.cell - 2, z.h * GRID.cell - 2);
    ctx.fillStyle = COLORS.zoneEdge;
    ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('» »', zx + (z.w * GRID.cell) / 2, zy + (z.h * GRID.cell) / 2);
  }

  // Energy orb: a gently pulsing sun (slow sine, never a strobe).
  if (state.orb) {
    const r = cellRect(state, state.orb.x, state.orb.y);
    const cx = r.x + GRID.cell / 2;
    const cy = r.y + GRID.cell / 2;
    const rad = 8 + 2 * Math.sin(time * 3.2);
    ctx.save();
    ctx.shadowColor = COLORS.orb;
    ctx.shadowBlur = 14;
    ctx.fillStyle = COLORS.orb;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.orbCore;
    ctx.beginPath();
    ctx.arc(cx, cy, rad * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Shield pickup: a cyan hexagon.
  if (state.pickup) {
    const r = cellRect(state, state.pickup.x, state.pickup.y);
    const cx = r.x + GRID.cell / 2;
    const cy = r.y + GRID.cell / 2;
    ctx.save();
    ctx.strokeStyle = COLORS.shield;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = COLORS.shield;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      const vx = cx + 9 * Math.cos(a);
      const vy = cy + 9 * Math.sin(a);
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  drawSnake(ctx, state, time);
}

function drawSnake(ctx, state, time) {
  const n = state.snake.length;
  const blink = state.invulnT > 0 ? 0.55 + 0.35 * Math.sin(time * 6) : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0.35, blink);
  for (let i = n - 1; i >= 0; i -= 1) {
    const seg = state.snake[i];
    const r = cellRect(state, seg.x, seg.y);
    const t = n <= 1 ? 0 : i / (n - 1);
    ctx.fillStyle = i === 0 ? COLORS.snakeHead : mix(COLORS.snakeBody, COLORS.snakeTail, t);
    roundRect(ctx, r.x + 2, r.y + 2, r.w - 4, r.h - 4, i === 0 ? 7 : 5);
    ctx.fill();
    if (i === 0) {
      // Eyes look along the direction of travel.
      const d = state.dir;
      const cx = r.x + GRID.cell / 2;
      const cy = r.y + GRID.cell / 2;
      const ex = d.x * 3.5;
      const ey = d.y * 3.5;
      const px = d.y * 4.5;
      const py = d.x * 4.5;
      ctx.fillStyle = '#06281a';
      ctx.beginPath();
      ctx.arc(cx + ex + px, cy + ey + py, 2.6, 0, Math.PI * 2);
      ctx.arc(cx + ex - px, cy + ey - py, 2.6, 0, Math.PI * 2);
      ctx.fill();
      if (state.shield) {
        ctx.strokeStyle = COLORS.shield;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, GRID.cell * 0.72, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function mix(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

function drawHud(ctx, state, best) {
  ctx.fillStyle = COLORS.hudBg;
  ctx.fillRect(0, 0, VIEW.width, HUD.height);
  ctx.fillStyle = COLORS.wallEdge;
  ctx.fillRect(0, HUD.height - 2, VIEW.width, 2);

  ctx.textBaseline = 'middle';
  // Best, top-left.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.dim;
  ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('BEST', 24, 26);
  ctx.fillStyle = COLORS.text;
  ctx.font = '700 24px Consolas, monospace';
  ctx.fillText(String(Math.max(best, state.score)).padStart(6, '0'), 24, 56);

  // Score, top-centre, the biggest text on the screen.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.dim;
  ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('S C O R E', VIEW.width / 2, 20);
  ctx.fillStyle = COLORS.text;
  ctx.font = '700 38px Consolas, monospace';
  ctx.fillText(String(state.score).padStart(6, '0'), VIEW.width / 2, 54);

  // Combo multiplier + its decay bar, under the score.
  if (state.combo >= 2) {
    ctx.fillStyle = COLORS.accent;
    ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`COMBO ×${state.mult}`, VIEW.width / 2, 80);
    const w = 120 * Math.max(0, state.comboT / COMBO.windowSeconds);
    ctx.fillStyle = 'rgba(255, 93, 143, 0.35)';
    ctx.fillRect(VIEW.width / 2 - 60, 86, 120, 3);
    ctx.fillStyle = COLORS.accent;
    ctx.fillRect(VIEW.width / 2 - 60, 86, w, 3);
  }

  // Wave + orb quota, right of the score.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.dim;
  ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('WAVE', 800, 26);
  ctx.fillStyle = COLORS.text;
  ctx.font = '700 24px Consolas, monospace';
  ctx.fillText(String(state.wave), 800, 56);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`orbs ${state.orbsThisWave}/${state.quota}`, 880, 56);

  // Lives in the top-right corner, as serpent diamonds.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.dim;
  ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('LIVES', VIEW.width - 24, 26);
  for (let i = 0; i < 3; i += 1) {
    const cx = VIEW.width - 40 - i * 30;
    const cy = 58;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = i < state.lives ? COLORS.snakeHead : 'rgba(143, 163, 200, 0.25)';
    ctx.fillRect(-7, -7, 14, 14);
    ctx.restore();
  }
  if (state.shield) {
    ctx.fillStyle = COLORS.shield;
    ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('SHIELD UP', VIEW.width - 24, 80);
  }
  if (state.boostT > 0) {
    ctx.fillStyle = '#ff9148';
    ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('OVERDRIVE ×2', 880, 26);
  }
}

function drawFooter(ctx, muted) {
  ctx.fillStyle = COLORS.dim;
  ctx.font = '500 14px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `Arrows / WASD steer · P pause · M ${muted ? 'unmute' : 'mute'} · eat orbs, chain combos, grab shields, ride the » zones`,
    VIEW.width / 2,
    FIELD.y + FIELD.height + 26,
  );
}

function drawLeaderboard(ctx, x, y, w, entries, highlight) {
  ctx.save();
  ctx.fillStyle = 'rgba(11, 16, 32, 0.92)';
  ctx.strokeStyle = COLORS.wallEdge;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, 236, 10);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.orb;
  ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('★ TOP RUNS — THIS MACHINE', x + w / 2, y + 26);
  ctx.font = '600 15px Consolas, monospace';
  if (entries.length === 0) {
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('no runs yet — set the first record', x + w / 2, y + 80);
  }
  entries.slice(0, 5).forEach((e, i) => {
    const ry = y + 58 + i * 34;
    if (i === highlight) {
      ctx.fillStyle = 'rgba(125, 255, 203, 0.14)';
      ctx.fillRect(x + 10, ry - 14, w - 20, 28);
    }
    ctx.fillStyle = i === highlight ? COLORS.good : COLORS.text;
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.`, x + 22, ry);
    ctx.textAlign = 'right';
    ctx.fillText(String(e.score).padStart(6, '0'), x + w - 90, ry);
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(`W${e.wave}`, x + w - 22, ry);
  });
  ctx.restore();
}

/** The gameplay frame: field, HUD, footer, optional banner / pause overlay. */
export function drawPlay(ctx, view) {
  const { state, best, time, muted, bannerWave, paused } = view;
  drawField(ctx, state, time);
  drawHud(ctx, state, best);
  drawFooter(ctx, muted);
  if (bannerWave > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(7, 10, 20, 0.72)';
    ctx.fillRect(0, 300, VIEW.width, 120);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.good;
    ctx.font = '800 52px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`WAVE ${bannerWave}`, VIEW.width / 2, 348);
    ctx.fillStyle = COLORS.dim;
    ctx.font = '600 17px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('speed +5% · clear the orb quota to advance', VIEW.width / 2, 392);
    ctx.restore();
  }
  if (paused) {
    ctx.save();
    ctx.fillStyle = 'rgba(7, 10, 20, 0.78)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.text;
    ctx.font = '800 54px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('PAUSED', VIEW.width / 2, 330);
    ctx.fillStyle = COLORS.dim;
    ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('P / Esc to resume', VIEW.width / 2, 372);
    drawButtons(ctx, 'pause');
    ctx.restore();
  }
}

/** The title / start menu, over a dimmed attract-mode circuit. */
export function drawTitle(ctx, view) {
  const { state, best, time, entries } = view;
  drawField(ctx, state, time);
  ctx.fillStyle = 'rgba(7, 10, 20, 0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawHud(ctx, state, best);

  ctx.textAlign = 'center';
  ctx.save();
  ctx.shadowColor = COLORS.snakeBody;
  ctx.shadowBlur = 26;
  ctx.fillStyle = COLORS.snakeHead;
  ctx.font = '900 84px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('NEON SERPENT', VIEW.width / 2, 168);
  ctx.restore();
  ctx.fillStyle = COLORS.orb;
  ctx.font = '800 30px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('C I R C U I T', VIEW.width / 2, 214);

  // How to play — left column.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.text;
  ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
  const lines = [
    'Pilot the light-serpent around the circuit.',
    '●  Eat energy orbs to grow and score.',
    '●  Chain orbs fast to raise the COMBO ×5.',
    '●  Grab a ⬡ shield — it eats one crash.',
    '●  Ride the » speed zones for OVERDRIVE ×2.',
    '●  Clear each wave quota before the walls',
    '    close in and the circuit speeds up.',
    '',
    'STEER  Arrows or WASD (queued turns, no',
    '           unfair reversals — ever)',
    'PAUSE  P / Esc      MUTE  M',
  ];
  lines.forEach((line, i) => {
    ctx.fillText(line, 110, 268 + i * 27);
  });

  drawLeaderboard(ctx, 730, 250, 440, entries, -1);
  drawButtons(ctx, SCREEN_TITLE);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '500 15px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Click START or press Enter — three lives, how deep can you run the circuit?', VIEW.width / 2, 664);
}

/** The game-over screen: final score, the leaderboard, PLAY AGAIN. */
export function drawOver(ctx, view) {
  const { state, best, time, entries, highlight } = view;
  drawField(ctx, state, time);
  ctx.fillStyle = 'rgba(7, 10, 20, 0.8)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawHud(ctx, state, best);

  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.accent;
  ctx.font = '900 64px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('GAME OVER', VIEW.width / 2, 158);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '600 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', VIEW.width / 2, 204);
  ctx.fillStyle = COLORS.text;
  ctx.font = '800 56px Consolas, monospace';
  ctx.fillText(String(state.score).padStart(6, '0'), VIEW.width / 2, 254);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`reached wave ${state.wave} · ${state.orbsEaten} orbs eaten · best ${Math.max(best, state.score)}`, VIEW.width / 2, 292);

  drawLeaderboard(ctx, 420, 316, 440, entries, highlight);
  drawButtons(ctx, SCREEN_OVER);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '500 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('R — play again instantly', VIEW.width / 2, 676);
}
