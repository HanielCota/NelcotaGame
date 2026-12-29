import { type PerspectiveCamera, Vector3 } from "three";

/** Reused, because many texts and bars ask for their place in every picture. */
const point = new Vector3();

/** Where a point of the world is over an element that covers the game, in pixels. */
export function placeOnScreen(
  lens: PerspectiveCamera,
  { x, y, z }: { x: number; y: number; z: number },
  { clientWidth, clientHeight }: Pick<HTMLElement, "clientWidth" | "clientHeight">,
): { x: number; y: number } {
  point.set(x, y, z).project(lens);

  return { x: ((point.x + 1) / 2) * clientWidth, y: ((1 - point.y) / 2) * clientHeight };
}
