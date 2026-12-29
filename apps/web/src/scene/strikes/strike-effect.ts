import type { Object3D } from "three";

import type { Pose } from "../characters/pose";

/**
 * A drawing that follows what one body does. It is born visible, so its paint is prepared together
 * with the scenery, and the first picture hides it.
 */
export interface StrikeEffect {
  object: Object3D;
  show: (pose: Pose, seconds: number) => void;
}
