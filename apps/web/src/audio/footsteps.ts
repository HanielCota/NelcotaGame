import { type HeroKind, RUN_METERS_PER_SECOND } from "@nelcota/game";

import type { HeardBody } from "./cue";

/** The run was drawn with one step in this length. */
const STEP_METERS = 3;

/** Slower than this, somebody is only settling their feet. */
const SLOWEST_SPEED = RUN_METERS_PER_SECOND * 0.25;

/** The first foot comes down halfway, as in the drawing. */
const FIRST_STEP_METERS = STEP_METERS / 2;

/** Niri never puts a foot on the ground. */
function isFloating(hero: HeroKind): boolean {
  return hero === "gravityMage";
}

/** Tells the moments when a foot touches the ground. */
export function createFootsteps(): (body: HeardBody, seconds: number) => boolean {
  let walked = FIRST_STEP_METERS;

  return ({ hero, action, speed }, seconds) => {
    if (isFloating(hero) || action.kind !== "free" || speed < SLOWEST_SPEED) {
      walked = FIRST_STEP_METERS;

      return false;
    }

    walked += speed * seconds;

    if (walked < STEP_METERS) {
      return false;
    }

    walked %= STEP_METERS;

    return true;
  };
}
