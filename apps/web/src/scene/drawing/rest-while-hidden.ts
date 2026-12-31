import type { Object3D } from "three";

/**
 * Three.js places every part of the scene again in each picture, also the hidden ones, which are
 * almost all of them. This one waits until it is seen, and then its parts follow it as always.
 */
export function restWhileHidden<Part extends Object3D>(part: Part): Part {
  const place = part.updateMatrixWorld.bind(part);

  part.updateMatrixWorld = (isForced) => {
    if (part.visible) {
      place(isForced);
    }
  };

  return part;
}
