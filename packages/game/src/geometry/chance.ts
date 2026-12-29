/**
 * Numbers from 0 to 1 that look random and are always the same for the same seed, so every player
 * and the server see the same world. It is Mulberry32, a public domain generator.
 */
export function createChance(seed: number): () => number {
  let state = seed;

  return () => {
    state += 0x6d2b79f5;

    let mixed = Math.imul(state ^ (state >>> 15), state | 1);

    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);

    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}
