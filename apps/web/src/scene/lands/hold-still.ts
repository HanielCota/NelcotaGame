import type { Object3D } from "three";

/** The ground and what stands on it never move, and their wind and water are in the shaders. */
export function holdStill(land: Object3D): void {
  land.updateMatrixWorld(true);
  land.traverse((part) => {
    part.matrixAutoUpdate = false;
    part.matrixWorldAutoUpdate = false;
  });
}
