import { floorHeightAt, type GroundPoint } from "@nelcota/game";
import { MathUtils, type PerspectiveCamera, Raycaster, Vector2, Vector3 } from "three";

/** Somebody that the mouse can point at. */
export interface Body extends GroundPoint {
  readonly id: string;
  readonly radius: number;
}

/** Where the game is drawn in the window, in pixels. */
export type Picture = Pick<DOMRect, "left" | "top" | "width" | "height">;

/** From the feet to the head of who is pointed at. */
const BODY_METERS = 1.7;

/** Who fights moves all the time, so a mouse this close to a body still counts. */
const SLACK_PIXELS = 10;

/** The aim stays this long on who escaped the mouse, so the cursor does not blink. */
const MEMORY_SECONDS = 0.1;

const finger = new Raycaster();
const pointer = new Vector2();
const feet = new Vector3();
const head = new Vector3();
const touched = new Vector3();

/** Who is under a point of the picture, or almost. Between two, the closest to the point. */
export function findBodyAt(
  lens: PerspectiveCamera,
  spot: { x: number; y: number },
  bodies: readonly Body[],
  picture: Picture,
): Body | null {
  const slackPerMeter =
    (SLACK_PIXELS * 2 * Math.tan(MathUtils.degToRad(lens.fov) / 2)) / Math.max(picture.height, 1);
  let best: Body | null = null;
  let bestOffset = Number.POSITIVE_INFINITY;

  pointer.set(
    ((spot.x - picture.left) / Math.max(picture.width, 1)) * 2 - 1,
    1 - ((spot.y - picture.top) / Math.max(picture.height, 1)) * 2,
  );
  finger.setFromCamera(pointer, lens);

  for (const body of bodies) {
    const { x, z, radius } = body;
    const floor = floorHeightAt(body);

    feet.set(x, floor + radius, z);
    head.set(x, floor + BODY_METERS - radius, z);

    // Rounding may leave a hair below zero when the line crosses the middle of the body.
    const meters = Math.sqrt(Math.max(finger.ray.distanceSqToSegment(feet, head, touched), 0));
    const slack = slackPerMeter * touched.distanceTo(finger.ray.origin);

    if (meters <= radius + slack && meters < bestOffset) {
      best = body;
      bestOffset = meters;
    }
  }

  return best;
}

/** Remembers for a moment who was under the mouse. It receives who is there now and gives who counts. */
export function rememberAim(): (found: Body | null, seconds: number) => string | null {
  let held: string | null = null;
  let awaySeconds = 0;

  return (found, seconds) => {
    awaySeconds = found === null ? awaySeconds + seconds : 0;

    if (found !== null) {
      held = found.id;
    }

    if (awaySeconds > MEMORY_SECONDS) {
      held = null;
    }

    return held;
  };
}
