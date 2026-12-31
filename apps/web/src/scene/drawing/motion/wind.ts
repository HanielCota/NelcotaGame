import type { GroundPoint } from "@nelcota/game";
import { Vector2 } from "three";
import { float, positionWorld, sin, smoothstep, time, uniform, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";

/** The place that trembles now, and how much. The great tree does when the last boss wakes up. */
const quakePlace = uniform(new Vector2());
const quakeStrength = uniform(0);
const QUAKE_METERS = { whole: 8, none: 13 };

/** Everything with leaves around this place trembles. 0 makes it stop. */
export function shakeLeaves({ x, z }: GroundPoint, strength: number): void {
  quakePlace.value.set(x, z);
  quakeStrength.value = strength;
}

/**
 * How far the wind pushes a point, in meters. Neighbours move almost together, so the wind seems to
 * cross the meadow. The strength is 0 where the plant holds on, such as the root of the grass.
 */
export function windPush(strength: Node<"float">, place = positionWorld): Node<"vec3"> {
  const gust = sin(time.mul(1.4).add(place.x.mul(0.45)).add(place.z.mul(0.3)));
  const flutter = sin(time.mul(3.7).add(place.x.mul(2.1)).add(place.z.mul(1.7))).mul(0.3);
  const away = place.xz.sub(quakePlace).length();
  const quake = sin(time.mul(46).add(place.x.mul(3)).add(place.y.mul(5)))
    .mul(smoothstep(QUAKE_METERS.none, QUAKE_METERS.whole, away))
    .mul(quakeStrength);
  const push = gust.add(flutter).add(quake).mul(strength);

  return vec3(push, float(0), push.mul(0.5));
}
