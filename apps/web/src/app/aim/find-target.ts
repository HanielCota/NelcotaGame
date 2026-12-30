import type { GroundPoint } from "@nelcota/game";

import type { MouseSpot } from "../../input/mouse";
import { type Body, findBodyAt, type Picture } from "../../scene/view/aim";
import type { GameCamera } from "../../scene/view/camera";

/** What the mouse may point at. */
interface Pointable {
  /** The height of the ground where who aims stands. */
  readonly feet: number;
  readonly bodies: readonly Body[];
}

/**
 * Where the mouse aims: the feet of who is under it, or the ground. The camera looks from above, so
 * the ground behind a head is more than a meter away from the feet, and an arrow would miss.
 */
export function findTarget(
  spot: MouseSpot | null,
  picture: Picture,
  camera: GameCamera,
  { feet, bodies }: Pointable,
): GroundPoint | null {
  if (spot === null) {
    return null;
  }

  const body = findBodyAt(camera.lens, spot, bodies, picture);

  if (body !== null) {
    return { x: body.x, z: body.z };
  }

  const right = ((spot.x - picture.left) / Math.max(picture.width, 1)) * 2 - 1;
  const up = 1 - ((spot.y - picture.top) / Math.max(picture.height, 1)) * 2;

  return camera.groundAt(right, up, feet);
}
