/**
 * Seeded, serializable PRNG (mulberry32).
 *
 * Pure functional API: state is a 32-bit unsigned integer carried inside
 * SimulationState, so identical seeds always reproduce identical runs
 * regardless of playback speed or step granularity.
 */

/** Derives the initial PRNG state from a seed. */
export function seedRng(seed: number): number {
  // Mix the seed so that small seeds (0, 1, 2…) diverge immediately.
  let h = (seed >>> 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 16), 0x21f0aaad);
  h = Math.imul(h ^ (h >>> 15), 0x735a2d97);
  return (h ^ (h >>> 15)) >>> 0;
}

/** Advances the PRNG. Returns the next value in [0, 1) and the new state. */
export function nextRandom(state: number): { value: number; state: number } {
  let t = (state + 0x6d2b79f5) >>> 0;
  const newState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, state: newState };
}
