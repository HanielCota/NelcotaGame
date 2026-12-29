import { LatheGeometry, SphereGeometry, Vector2 } from "three";

// Half of the outline of the fruit, from the bottom to the stem, in meters.
const APPLE_PROFILE = [
  [0, -0.3],
  [0.07, -0.29],
  [0.105, -0.24],
  [0.1, -0.17],
  [0.075, -0.09],
  [0.05, -0.03],
  [0, 0],
] as const;

export const APPLE_COLORS = ["#f5b51f", "#f58a1f", "#ea4a2a"] as const;
export const NUT_COLOR = "#8d8672";

export function createApple(): LatheGeometry {
  return new LatheGeometry(
    APPLE_PROFILE.map(([radius, height]) => new Vector2(radius, height)),
    12,
  );
}

/** The nut hangs below the fruit, bent like a small kidney. */
export function createNut(): SphereGeometry {
  const nut = new SphereGeometry(0.055, 10, 8);

  nut.scale(0.85, 1.15, 0.7);
  nut.rotateZ(0.5);
  nut.translate(0.012, -0.345, 0);

  return nut;
}
