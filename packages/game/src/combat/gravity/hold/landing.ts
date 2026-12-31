import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../../../geometry/shapes";
import { BODY_RADIUS, fitsBody } from "../../../movement/body";
import { stopsArrow } from "../../../movement/solids";

/** How often it looks at the way. */
const LOOK_METERS = 0.3;

/**
 * Where something that flies to a place falls. It goes over the water and over the fences, but not
 * through a wall, and never ends where its body has no room.
 */
export function landingOf(from: GroundPoint, target: GroundPoint, feet = BODY_RADIUS): GroundPoint {
  const heading = headingTo(from, target);
  const meters = metersBetween(from, target);
  const looks = Math.ceil(meters / LOOK_METERS);
  let landing: GroundPoint = { x: from.x, z: from.z };

  for (let look = 1; look <= looks; look += 1) {
    const place = pointAhead(from, heading, (meters * look) / looks);

    if (stopsArrow(place)) {
      return landing;
    }

    if (fitsBody(place, feet)) {
      landing = place;
    }
  }

  return landing;
}
