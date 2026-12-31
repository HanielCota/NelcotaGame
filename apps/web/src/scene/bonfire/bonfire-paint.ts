import type { FireTones } from "../eclipse/abyss/abyss-paint";

/** Orange fire with a white heart, the gold of her leaves, and the green of what heals. */
export const BONFIRE = {
  white: "#fffdf2",
  cream: "#ffeeb8",
  gold: "#ffc53d",
  orange: "#ff7a1c",
  red: "#d8341a",
  /** The color of the crosses, and of everything that she does for a friend. */
  leaf: "#4fe05a",
  forest: "#0f4a30",
} as const;

/** Black rock with light in the cracks. The black tells it from the red marks of the enemies. */
export const LAVA = {
  black: "#170a07",
  stone: "#3d231a",
  /** The sides of the rock that the sun reaches. */
  sunny: "#6f4634",
  red: "#9a2410",
  orange: "#ff6a14",
  yellow: "#ffcf4a",
  white: "#fff6cc",
} as const;

export const BONFIRE_TONES: FireTones = {
  outside: BONFIRE.orange,
  tips: BONFIRE.red,
  warm: BONFIRE.gold,
  hot: BONFIRE.white,
};
