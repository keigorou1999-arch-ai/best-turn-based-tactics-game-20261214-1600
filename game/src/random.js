// A small seeded generator (mulberry32), so a battle with the same seed rolls the same shots.

export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A roll from 1 to 100. */
export function rollPercent(random) {
  return Math.floor(random() * 100) + 1;
}
