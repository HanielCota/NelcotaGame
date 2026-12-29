/** Where a person asks to go, in the directions of the screen. The length goes from 0 to 1. */
export interface Walk {
  right: number;
  down: number;
}

export const STOPPED: Walk = { right: 0, down: 0 };

export function lengthOf({ right, down }: Walk): number {
  return Math.hypot(right, down);
}

/** Two directions together must not go faster than one. */
export function limitWalk(walk: Walk): Walk {
  const over = Math.max(lengthOf(walk), 1);

  return { right: walk.right / over, down: walk.down / over };
}

/** A hand is never perfectly still: what is almost the middle counts as the middle. */
export function ignoreTremble(walk: Walk, tremble: number): Walk {
  const length = lengthOf(walk);

  if (length <= tremble) {
    return STOPPED;
  }

  // From 0 again after the tremble, so the first movement is not a jump.
  const share = (Math.min(length, 1) - tremble) / (1 - tremble) / length;

  return { right: walk.right * share, down: walk.down * share };
}
