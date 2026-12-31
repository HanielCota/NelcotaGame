import type { Object3D } from "three";

/**
 * Everything, also what the lens does not see from where it is and what is hidden now, or their
 * paints would only be prepared in the middle of a fight. Gives how to undo it.
 */
function showToAnyLens(world: Object3D): () => void {
  const culled: Object3D[] = [];
  const hidden: Object3D[] = [];

  world.traverse((part) => {
    if (part.frustumCulled) {
      part.frustumCulled = false;
      culled.push(part);
    }

    if (!part.visible) {
      part.visible = true;
      hidden.push(part);
    }
  });

  return () => {
    for (const part of culled) {
      part.frustumCulled = true;
    }

    for (const part of hidden) {
      part.visible = false;
    }
  };
}

/** Everything goes back to how it was, even if the graphics card fails in the middle. */
export async function whileShownToAnyLens(
  world: Object3D,
  prepare: () => Promise<unknown>,
): Promise<void> {
  const hideAgain = showToAnyLens(world);

  try {
    await prepare();
  } finally {
    hideAgain();
  }
}
