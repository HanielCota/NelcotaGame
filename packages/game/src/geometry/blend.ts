export function clamp(value: number, lowest: number, highest: number): number {
  return Math.max(lowest, Math.min(highest, value));
}

/** From one number to another: 0 gives the first and 1 gives the second. */
export function lerp(from: number, to: number, share: number): number {
  return (1 - share) * from + share * to;
}

/** 0 before the start, 1 after the end, and a soft climb between them. */
export function smoothstep(value: number, start: number, end: number): number {
  const share = clamp((value - start) / (end - start), 0, 1);

  return share * share * (3 - 2 * share);
}

/** How much of the way to a goal is done in this time, at the same pace on every computer. */
export function approach(perSecond: number, seconds: number): number {
  return 1 - Math.exp(-perSecond * seconds);
}

/** The shortest turn from one heading to another, from half a turn to the left to half to the right. */
export function turnBetween(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

/**
 * The same direction, within half a turn to each side. Turns that add up without it grow for as long
 * as a match goes on, and the page refuses numbers that are too big.
 */
export function wrapTurn(heading: number): number {
  return Math.abs(heading) <= Math.PI ? heading : turnBetween(0, heading);
}

/** From one heading to another, by the shortest turn: 0 gives the first and 1 gives the second. */
export function turnTowards(from: number, to: number, share: number): number {
  return wrapTurn(from + turnBetween(from, to) * share);
}
