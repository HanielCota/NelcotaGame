import { type GroundPoint, headingTo, smoothstep } from "@nelcota/game";

/** The open ground north of where everybody arrives, so they are the first thing that people see. */
export const CHASE_MIDDLE: GroundPoint = { x: 0, z: 33.2 };

/** From one side to the other and back. They turn towards the camera, so nobody sees only their tails. */
export const LOOP_SECONDS = 6;

const HALF_SIDE_METERS = 3.4;
const HALF_DEPTH_METERS = 0.55;

/** How far behind the cat is, as a share of the way: close in the middle, where she leaps. */
const CLOSEST_LAG = 0.12;
const MORE_LAG_AT_SIDES = 0.5;

const LEAP_METERS = 0.95;
/** How far from the middle of the way the leap starts and ends, in radians. */
const HALF_LEAP = 0.42;

const FLIGHT_METERS = 1.65;
/** The bird goes up when the cat leaps, never in time to look afraid. */
const ESCAPE_METERS = 0.6;
const ESCAPE = 0.8;

/** Between the leap and the next one, from its top: when he starts to laugh and when he stops. */
const LAUGH = { starts: 0.15, isLoud: 0.4, fades: 2.2, ends: 2.6 } as const;

const NEXT_MOMENT_SECONDS = 0.02;

export interface PetPlace extends GroundPoint {
  /** Over the ground. */
  height: number;
  heading: number;
}

function placeAt(turn: number, height: number): Omit<PetPlace, "heading"> {
  return {
    x: CHASE_MIDDLE.x + Math.sin(turn) * HALF_SIDE_METERS,
    z: CHASE_MIDDLE.z - Math.sin(turn * 2) * HALF_DEPTH_METERS,
    height,
  };
}

/** Radians since the middle of the way, where the leap is: from minus to plus a quarter of a turn. */
function fromMiddle(turn: number): number {
  return turn - Math.round(turn / Math.PI) * Math.PI;
}

function turnAt(seconds: number): number {
  return (seconds / LOOP_SECONDS) * Math.PI * 2;
}

function birdPlaceAt(seconds: number): Omit<PetPlace, "heading"> {
  const turn = turnAt(seconds);
  const escape = 1 - smoothstep(Math.abs(fromMiddle(turn)), 0, ESCAPE);

  return placeAt(turn, FLIGHT_METERS + ESCAPE_METERS * escape + Math.sin(turn * 5) * 0.07);
}

/** From 0, on the ground, to 1, at the top of the leap. */
export function leapAt(seconds: number): number {
  return Math.max(1 - (fromMiddle(turnAt(seconds)) / HALF_LEAP) ** 2, 0);
}

function catPlaceAt(seconds: number): Omit<PetPlace, "heading"> {
  const turn = turnAt(seconds);
  const lag = CLOSEST_LAG + MORE_LAG_AT_SIDES * Math.sin(turn) ** 2;

  return placeAt(turn - lag, leapAt(seconds) * LEAP_METERS);
}

function lookAhead(
  placeOf: (seconds: number) => Omit<PetPlace, "heading">,
  seconds: number,
): PetPlace {
  const place = placeOf(seconds);

  return { ...place, heading: headingTo(place, placeOf(seconds + NEXT_MOMENT_SECONDS)) };
}

/** Riquinho flies from side to side, always a little higher than the cat can reach. */
export function birdAt(seconds: number): PetPlace {
  return lookAhead(birdPlaceAt, seconds);
}

/** She runs after him, and leaps each time that he passes by the middle. */
export function catAt(seconds: number): PetPlace {
  return lookAhead(catPlaceAt, seconds);
}

/** How loud he laughs at who missed, from 0 to 1. */
export function laughAt(seconds: number): number {
  const sinceLeap = ((turnAt(seconds) % Math.PI) + Math.PI) % Math.PI;

  return (
    smoothstep(sinceLeap, LAUGH.starts, LAUGH.isLoud) *
    (1 - smoothstep(sinceLeap, LAUGH.fades, LAUGH.ends))
  );
}
