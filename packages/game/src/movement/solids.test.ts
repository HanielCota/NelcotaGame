import { expect, test } from "bun:test";

import { hangLastBoss, placeMiniBosses } from "../enemies/bosses";
import { ENEMIES } from "../enemies/traits";
import { type GroundPoint, pointAhead } from "../geometry/shapes";
import { BANDSTAND, CAMPFIRE } from "../map/landmarks";
import { landOf } from "../map/lands/lands";
import { PHASES } from "../phase";
import { BODY_RADIUS } from "./body";
import { hasFloor } from "./floor";
import { isInsideSolid, pushOut, stopsArrow } from "./solids";

test("a body reaches across cells, while arrows only stop at tall obstacles", () => {
  const beside = { x: BANDSTAND.x - 3.2, z: BANDSTAND.z };

  expect(isInsideSolid(beside, BODY_RADIUS)).toBe(true);
  expect(pushOut(beside, BODY_RADIUS).x).toBeCloseTo(BANDSTAND.x - 3 - BODY_RADIUS);
  expect(stopsArrow(beside)).toBe(false);
  expect(stopsArrow(BANDSTAND)).toBe(true);
  expect(stopsArrow(CAMPFIRE)).toBe(false);
  expect(isInsideSolid(CAMPFIRE, BODY_RADIUS)).toBe(true);
});

const STEP_METERS = 0.5;
const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

function keyOf({ x, z }: GroundPoint): string {
  return `${Math.round(x / STEP_METERS)},${Math.round(z / STEP_METERS)}`;
}

/** Every step that somebody can reach on foot from one place, without a skill. */
function walkFrom({ x, z }: GroundPoint): Set<string> {
  const start = {
    x: Math.round(x / STEP_METERS) * STEP_METERS,
    z: Math.round(z / STEP_METERS) * STEP_METERS,
  };
  const reached = new Set([keyOf(start)]);
  const waiting = [start];

  for (const from of waiting) {
    for (const [stepX, stepZ] of SIDES) {
      const next = { x: from.x + stepX * STEP_METERS, z: from.z + stepZ * STEP_METERS };
      const key = keyOf(next);

      if (!reached.has(key) && hasFloor(next) && !isInsideSolid(next, BODY_RADIUS)) {
        reached.add(key);
        waiting.push(next);
      }
    }
  }

  return reached;
}

test.each(PHASES)("in the phase %i everybody walks from home to every place and boss", (phase) => {
  const { places } = landOf(phase);
  const reached = walkFrom(places.ranch);
  const last = hangLastBoss(phase);
  // Who grows out of the wall is hit from the edge of the floor.
  const front = pointAhead(last.home, 0, Number(ENEMIES[last.kind].isRooted) * last.radius);
  const goals = [...Object.values(places), ...placeMiniBosses(phase), front];

  expect(goals.filter((goal) => !reached.has(keyOf(goal)))).toEqual([]);
});
