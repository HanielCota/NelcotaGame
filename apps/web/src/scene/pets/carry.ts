import { type GroundPoint, HAUL, lerp, pointAhead, smoothstep } from "@nelcota/game";

import type { CatName, PetPlace } from "./chase";

/** Somebody on the ground, whom the pets take to the campfire. */
export interface TakenBody extends GroundPoint {
  readonly id: string;
  /** To where they are taken. */
  readonly heading: number;
  /** Since the pets appeared. */
  readonly seconds: number;
}

/** One of them beside the body, from 0, not there yet, to 1. */
export interface CarryPlace extends PetPlace {
  readonly size: number;
}

/** From the middle of the body to the teeth that pull it. */
const GRIP_METERS = 1.35;
const SIDES = { black: -1, tuxedo: 1 } as const satisfies Record<CatName, number>;
const ASIDE_METERS = 0.4;

const RUN_METERS = 3;
const GROW_SECONDS = 0.25;
const QUARTER = Math.PI / 2;

const FLIGHT_METERS = 1.75;
const LEAD_METERS = 1.1;

/** How much of the way to the body, or away from it, is left, from 1 to 0. */
function comingAt(seconds: number): number {
  return 1 - smoothstep(seconds, 0, HAUL.dragsAt);
}

function leavingAt(seconds: number): number {
  return smoothstep(seconds, HAUL.laysAt + 0.2, HAUL.seconds);
}

function sizeAt(seconds: number): number {
  return (
    smoothstep(seconds, 0, GROW_SECONDS) *
    (1 - smoothstep(seconds, HAUL.seconds - GROW_SECONDS, HAUL.seconds))
  );
}

/** Each cat holds one side, and walks backward with its eyes on the body. Then both run ahead. */
export function carryingCat(body: TakenBody, cat: CatName): CarryPlace {
  const { heading, seconds } = body;
  const leaving = leavingAt(seconds);
  const run = RUN_METERS * Math.max(comingAt(seconds), leaving);
  const grip = pointAhead(body, heading, GRIP_METERS + run);

  return {
    ...pointAhead(grip, heading + QUARTER, SIDES[cat] * ASIDE_METERS),
    height: 0,
    heading: leaving > 0 ? heading : heading + Math.PI,
    size: sizeAt(seconds),
  };
}

/** Riquinho shows them the way, and works as little as he can. */
export function carryingBird(body: TakenBody): CarryPlace {
  const { heading, seconds } = body;

  return {
    ...pointAhead(body, heading, LEAD_METERS),
    height: lerp(FLIGHT_METERS, 3.4, Math.max(comingAt(seconds), leavingAt(seconds))),
    heading,
    size: sizeAt(seconds),
  };
}
