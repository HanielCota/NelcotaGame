import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../../geometry/shapes";
import { stopsArrow } from "../../movement/solids";
import { type Foe, gapToWay } from "../foe";

/** How often it looks for a wall. */
const LOOK_METERS = 0.1;

/** What goes straight ahead, from its start to its end. */
export interface StraightWay {
  readonly from: GroundPoint;
  readonly to: GroundPoint;
}

/** As far as it goes, or to the first wall. */
export function wayToWall(from: GroundPoint, heading: number, meters: number): StraightWay {
  let to = from;

  for (let gone = 0; gone < meters && !stopsArrow(to); gone += LOOK_METERS) {
    to = pointAhead(to, heading, LOOK_METERS);
  }

  return { from, to };
}

/** Who is on the way. Nobody behind the wall that stops it is, not even right behind. */
export function foesOnWay(
  { from, to }: StraightWay,
  halfWidth: number,
  foes: readonly Foe[],
): readonly Foe[] {
  const heading = headingTo(from, to);
  const length = metersBetween(from, to);

  return foes.filter((foe) => {
    const ahead = (foe.x - from.x) * Math.sin(heading) + (foe.z - from.z) * Math.cos(heading);

    return ahead - foe.radius <= length && gapToWay(from, to, foe) <= halfWidth;
  });
}
