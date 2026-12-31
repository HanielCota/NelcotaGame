import { type GroundPoint, headingTo, type LandName, pointAhead, smoothstep } from "@nelcota/game";

/**
 * From the middle of each land: open ground close to where everybody arrives, so they are the first
 * thing that people see, and away from the campfire, where who fell lies.
 */
export const CHASE_SPOTS: Readonly<Record<LandName, GroundPoint>> = {
  heart: { x: 0, z: 0 },
  meadow: { x: 0.4, z: 32.9 },
  beach: { x: 30.2, z: 14.6 },
  backlands: { x: -28, z: 30.6 },
};

/** Every place here is measured from the middle of the circle. */
const CIRCLE_MIDDLE: GroundPoint = { x: 0, z: 0 };

/** One time around. */
export const LOOP_SECONDS = 4.6;

const CIRCLE_METERS = 2.1;

/** The rounds start in the west, so no leap is in the north, where the screen of who arrives ends. */
const START = -Math.PI / 2;

const FLIGHT_METERS = 1.65;
/** The bird goes up when a cat leaps, never in time to look afraid. */
const ESCAPE_METERS = 0.6;
const ESCAPE = 0.9;

const LEAP_METERS = 0.95;
/** How far from its middle the leap starts and ends, in radians of the circle. */
const HALF_LEAP = 0.58;
const CLOSEST_LAG = 0.2;
/** Before and after the leap, a cat runs to be under the bird, and falls behind again. */
const CLOSING_IN = 1.5;

/** After the middle of a leap, in radians: when he starts to laugh and when he stops. */
const LAUGH = { starts: 0.2, isLoud: 0.55, fades: 2.1, ends: 2.6 } as const;

const NEXT_MOMENT_SECONDS = 0.02;

/** The cats run side by side, and leap in turns: one in the west of the circle and one in the east. */
export const RUNNERS = {
  black: { leapsAt: 0, lag: 0.68, aside: -0.36 },
  tuxedo: { leapsAt: Math.PI, lag: 0.86, aside: 0.36 },
} as const;

export type CatName = keyof typeof RUNNERS;

export interface PetPlace extends GroundPoint {
  /** Over the ground. */
  height: number;
  heading: number;
}

type Spot = Omit<PetPlace, "heading">;

function turnAt(seconds: number): number {
  return (seconds / LOOP_SECONDS) * Math.PI * 2;
}

/** Radians from the closest of the moments that repeat, before it or after it. */
function distanceTo(turn: number, moment: number, every: number): number {
  const since = turn - moment;

  return Math.abs(since - Math.round(since / every) * every);
}

function birdSpotAt(seconds: number): Spot {
  const turn = turnAt(seconds);
  const escape = 1 - smoothstep(distanceTo(turn, 0, Math.PI), 0, ESCAPE);

  return {
    ...pointAhead(CIRCLE_MIDDLE, START + turn, CIRCLE_METERS),
    height: FLIGHT_METERS + ESCAPE_METERS * escape + Math.sin(turn * 5) * 0.07,
  };
}

/** From 0, on the ground, to 1, at the top of the leap. */
export function leapAt(seconds: number, cat: CatName): number {
  const away = distanceTo(turnAt(seconds), RUNNERS[cat].leapsAt, Math.PI * 2);

  return Math.max(1 - (away / HALF_LEAP) ** 2, 0);
}

function catSpotAt(seconds: number, cat: CatName): Spot {
  const { leapsAt, lag, aside } = RUNNERS[cat];
  const turn = turnAt(seconds);
  const behind = smoothstep(distanceTo(turn, leapsAt, Math.PI * 2), 0, CLOSING_IN);

  return {
    ...pointAhead(
      CIRCLE_MIDDLE,
      START + turn - CLOSEST_LAG - (lag - CLOSEST_LAG) * behind,
      CIRCLE_METERS + aside * behind,
    ),
    height: leapAt(seconds, cat) * LEAP_METERS,
  };
}

/** Riquinho flies in a circle, always a little higher than a cat can reach. */
export function birdAt(seconds: number): PetPlace {
  const spot = birdSpotAt(seconds);

  return { ...spot, heading: headingTo(spot, birdSpotAt(seconds + NEXT_MOMENT_SECONDS)) };
}

/** Both run after him, and each one leaps once in each round. */
export function catAt(seconds: number, cat: CatName): PetPlace {
  const spot = catSpotAt(seconds, cat);

  return { ...spot, heading: headingTo(spot, catSpotAt(seconds + NEXT_MOMENT_SECONDS, cat)) };
}

/** How loud he laughs at who missed, from 0 to 1. */
export function laughAt(seconds: number): number {
  const sinceLeap = ((turnAt(seconds) % Math.PI) + Math.PI) % Math.PI;

  return (
    smoothstep(sinceLeap, LAUGH.starts, LAUGH.isLoud) *
    (1 - smoothstep(sinceLeap, LAUGH.fades, LAUGH.ends))
  );
}
