import { float, positionWorld, sin, time, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";

/**
 * How far the wind pushes a point, in meters. Neighbours move almost together, so the wind seems to
 * cross the meadow. The strength is 0 where the plant holds on, such as the root of the grass.
 */
export function windPush(strength: Node<"float">, place = positionWorld): Node<"vec3"> {
  const gust = sin(time.mul(1.4).add(place.x.mul(0.45)).add(place.z.mul(0.3)));
  const flutter = sin(time.mul(3.7).add(place.x.mul(2.1)).add(place.z.mul(1.7))).mul(0.3);
  const push = gust.add(flutter).mul(strength);

  return vec3(push, float(0), push.mul(0.5));
}
