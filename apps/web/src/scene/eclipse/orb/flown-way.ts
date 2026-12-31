import { type ArrowKind, ARROWS } from "@nelcota/game";
import type { Vector3 } from "three";

import { leadLeft } from "./orb-births";
import type { ShownSpell } from "./spell-flights";

/** From where a shot was a moment ago to where it is, which is how long its light is. */
export function flownWay(
  { arrow, birth }: ShownSpell<ArrowKind>,
  meters: number,
  way: Vector3,
): Vector3 {
  const { metersPerSecond } = ARROWS[arrow.kind];
  const age = arrow.seconds - birth.bornAt;
  const past = Math.min(age, meters / metersPerSecond);
  const flown = past * metersPerSecond;

  return way
    .set(Math.sin(arrow.heading) * flown, 0, Math.cos(arrow.heading) * flown)
    .addScaledVector(birth.lead, leadLeft(age) - leadLeft(age - past));
}
