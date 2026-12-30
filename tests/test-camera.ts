import { GameCamera } from "../apps/web/src/scene/view/camera";
import { placeOnScreen } from "../apps/web/src/scene/view/place-on-screen";
import { floorHeightAt, type GroundPoint } from "../packages/game/src/game";

interface Sight {
  width: number;
  height: number;
  /** Who the camera looks at, standing still. */
  from: GroundPoint;
}

/** For the tests: the pixel where a point over the ground is, in a window of this size. */
export function findPixel(
  { width, height, from }: Sight,
  point: GroundPoint,
  meters = 0,
): { x: number; y: number } {
  const camera = new GameCamera();

  camera.lens.aspect = width / height;
  camera.lens.updateProjectionMatrix();
  camera.jumpTo(from);
  camera.update(0);
  camera.lens.updateMatrixWorld();

  return placeOnScreen(
    camera.lens,
    { x: point.x, y: floorHeightAt(point) + meters, z: point.z },
    { clientWidth: width, clientHeight: height },
  );
}
