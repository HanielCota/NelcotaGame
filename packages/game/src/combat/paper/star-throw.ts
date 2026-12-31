import { stepsIn } from "../../time";
import type { PaperAction } from "./paper-action";
import { STAR_THROW } from "./paper-skills";

/** To which side the star that leaves in this step goes, in radians, or null. */
export function starTurn({
  steps,
  combo,
}: Extract<PaperAction, { kind: "starThrow" }>): number | null {
  const { stars, releasesAt, secondsPerStar, spread } = STAR_THROW;
  const star = (steps - stepsIn(releasesAt)) / stepsIn(secondsPerStar);

  if (!Number.isInteger(star) || star < 0 || star >= stars[combo]) {
    return null;
  }

  // The first one goes straight, and the others open to one side and to the other.
  return Math.ceil(star / 2) * (star % 2 === 0 ? 1 : -1) * spread;
}
