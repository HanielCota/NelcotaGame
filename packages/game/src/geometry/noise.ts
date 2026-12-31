import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";

/** The same fixed permutation for the page and server, independent of the match seed. */
const terrain = new ImprovedNoise();

export function noiseAt(x: number, y: number, z: number): number {
  return terrain.noise(x, y, z);
}
