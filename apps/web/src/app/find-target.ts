import type { GroundPoint } from "@nelcota/game";

import type { MouseSpot } from "../input/mouse";
import type { GameCamera } from "../scene/view/camera";

/** The point of the ground under the mouse, at the height of who aims. */
export function findTarget(
  spot: MouseSpot | null,
  box: HTMLElement,
  camera: GameCamera,
  feet: number,
): GroundPoint | null {
  if (spot === null) {
    return null;
  }

  const { left, top, width, height } = box.getBoundingClientRect();
  const right = ((spot.x - left) / Math.max(width, 1)) * 2 - 1;
  const up = 1 - ((spot.y - top) / Math.max(height, 1)) * 2;

  return camera.groundAt(right, up, feet);
}
