import { createToonPaint } from "../drawing/paint/toon";

/** The wood of the posts, rails and planks that the game makes by itself. */
export const WOOD_COLOR = "#a9763f";

/** One paint for everything that is made of it. */
export const WOOD_PAINT = createToonPaint({ color: WOOD_COLOR });

export const OLD_WOOD_COLORS = ["#b07c45", "#a16c39", "#bb8a52"] as const;
