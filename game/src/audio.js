// NEON SERPENT CIRCUIT — sound: small WebAudio synth blips, no audio files,
// nothing loaded from the network. Every call is fire-and-forget and wrapped
// so a missing or suspended AudioContext can never stall the game loop.

let ctx = null;
let muted = false;

function ensureCtx() {
  if (ctx !== null) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Call from a user gesture so the browser lets the context start. */
export function unlockAudio() {
  const ac = ensureCtx();
  if (ac && ac.state === 'suspended') {
    ac.resume().catch(() => {});
  }
}

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function tone(freqFrom, freqTo, seconds, type, volume, delay = 0) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac || ac.state !== 'running') return;
  try {
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  } catch {
    // Sound is decoration; a failed blip is not an error worth surfacing.
  }
}

/** Orb eaten: a bright blip that climbs with the combo chain. */
export function sfxOrb(combo) {
  const base = 420 * Math.pow(1.09, Math.min(combo, 10));
  tone(base, base * 1.5, 0.09, 'square', 0.05);
}

/** Shield collected: a calm two-tone chime. */
export function sfxShieldPickup() {
  tone(660, 660, 0.08, 'sine', 0.07);
  tone(990, 990, 0.12, 'sine', 0.07, 0.07);
}

/** Shield spent on a crash: a dull descending thud. */
export function sfxShieldBreak() {
  tone(300, 90, 0.22, 'sawtooth', 0.06);
}

/** Life lost: a short low buzz. */
export function sfxCrash() {
  tone(180, 60, 0.3, 'sawtooth', 0.07);
}

/** Entering a speed zone: a quick rising whoosh. */
export function sfxBoost() {
  tone(300, 900, 0.16, 'sine', 0.05);
}

/** Wave cleared: a three-note rising arpeggio. */
export function sfxWave() {
  tone(523, 523, 0.09, 'square', 0.05);
  tone(659, 659, 0.09, 'square', 0.05, 0.09);
  tone(784, 784, 0.14, 'square', 0.05, 0.18);
}

/** Game over: a slow descending sweep. */
export function sfxGameOver() {
  tone(392, 392, 0.16, 'triangle', 0.07);
  tone(330, 330, 0.16, 'triangle', 0.07, 0.16);
  tone(262, 130, 0.34, 'triangle', 0.07, 0.32);
}

/** Menu button click. */
export function sfxClick() {
  tone(700, 900, 0.05, 'sine', 0.04);
}
