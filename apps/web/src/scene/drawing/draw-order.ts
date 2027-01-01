/**
 * What is behind is drawn first. On some AMD cards, a surface drawn later shows through the one in
 * front of it, in small blocks. Everything without an order of its own is drawn at 0. Who is
 * hidden comes later, because it asks what is already in front of it, and the smoke hides nobody.
 */
export const DRAW_ORDER = {
  water: -4,
  ground: -3,
  outline: -1,
  /** Where a body is, so the light line that comes next stays out of it. */
  mask: 0.4,
  halo: 0.5,
  hidden: 1,
  smoke: 2,
  /** Drawings that stay on the ground, under the marks that warn of a blow. */
  print: 2.05,
  mark: 2.1,
  /** The blows of the enemies, over every other mark: nothing of a friend hides them. */
  danger: 2.15,
  /** Covers the world, but not the light of the skills. */
  night: 2.5,
  effect: 3,
  front: 4,
} as const;
