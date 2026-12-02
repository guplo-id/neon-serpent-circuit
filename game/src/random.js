// A tiny deterministic random source (mulberry32). Seeded runs — the
// screenshot scenes and the playtest — always unfold the same way.

export function createRng(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Random integer in [min, max], inclusive. */
export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** A random free cell inside the playable rect, or null when it is full. */
export function randomFreeCell(rng, state) {
  const taken = new Set();
  for (const seg of state.snake) taken.add(seg.x + ',' + seg.y);
  if (state.orb) taken.add(state.orb.x + ',' + state.orb.y);
  if (state.pickup) taken.add(state.pickup.x + ',' + state.pickup.y);
  const { minX, maxX, minY, maxY } = bounds(state);
  const free = [];
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      if (!taken.has(x + ',' + y)) free.push({ x, y });
    }
  }
  if (free.length === 0) return null;
  return free[Math.floor(rng() * free.length)];
}

/** The playable rectangle for the state's current arena inset. */
export function bounds(state) {
  return {
    minX: state.inset,
    maxX: state.cols - 1 - state.inset,
    minY: state.inset,
    maxY: state.rows - 1 - state.inset,
  };
}
