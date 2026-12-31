import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../../../geometry/shapes";
import { BODY_RADIUS, fitsBody } from "../../../movement/body";
import { stopsArrow } from "../../../movement/solids";

/** How often it looks at the way. */
const LOOK_METERS = 0.3;

/** How it looks around for some room, from the closest circle to the farthest one. */
const ROOM = { rings: 24, metersPerRing: 0.5, sides: 12 } as const;

/** Where somebody from the air may put the feet: right there, or as close as there is room. */
export function roomNear(place: GroundPoint, feet: number): GroundPoint {
  for (let ring = 0; ring <= ROOM.rings; ring += 1) {
    const sides = ring === 0 ? 1 : ROOM.sides;

    for (let side = 0; side < sides; side += 1) {
      const angle = (side / sides) * Math.PI * 2;
      const spot = pointAhead(place, angle, ring * ROOM.metersPerRing);

      if (fitsBody(spot, feet)) {
        return spot;
      }
    }
  }

  return { x: place.x, z: place.z };
}

export interface Landing {
  readonly place: GroundPoint;
  /** It did not get to the end, because of a wall. */
  readonly isWall: boolean;
}

/**
 * Where something that flies to a place falls. It goes over the water and over the fences, but not
 * through a wall, and never ends where its body has no room.
 */
export function landingOf(from: GroundPoint, target: GroundPoint, feet = BODY_RADIUS): Landing {
  const heading = headingTo(from, target);
  const meters = metersBetween(from, target);
  const looks = Math.ceil(meters / LOOK_METERS);
  let landing: GroundPoint | null = null;
  let isWall = false;

  for (let look = 0; look <= looks && !isWall; look += 1) {
    const place = pointAhead(from, heading, looks === 0 ? 0 : (meters * look) / looks);

    isWall = look > 0 && stopsArrow(place);

    if (!isWall && fitsBody(place, feet)) {
      landing = place;
    }
  }

  return { place: landing ?? roomNear(from, feet), isWall };
}
