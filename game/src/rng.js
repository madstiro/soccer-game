// A tiny seeded random generator (mulberry32), so a staged screenshot and
// the autopilot play the same match from the same seed every time.
export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number in [min, max) from `rng`. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one element of `items` with `rng`. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
