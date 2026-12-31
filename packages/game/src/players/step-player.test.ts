import { describe, expect, test } from "bun:test";

import { canWalkAway } from "../combat/action";
import type { Foe } from "../combat/foe";
import { DODGE } from "../combat/skills";
import { spacedPoints } from "../geometry/curve";
import type { GroundPoint } from "../geometry/shapes";
import { BRIDGE, CAMPFIRE, HOUSE } from "../map/landmarks";
import { PLACES, WALK_RADIUS } from "../map/places";
import { terrainAt } from "../map/terrain";
import { TRAILS } from "../map/trails";
import { PIER } from "../map/waters";
import { BODY_RADIUS } from "../movement/body";
import { floorHeightAt, hasFloor } from "../movement/floor";
import { isInsideSolid } from "../movement/solids";
import { STEPS_PER_SECOND } from "../time";
import { cleanCommand, type Command, STANDING } from "./command";
import { HEROES } from "./hero";
import { FULL_HEALTH, isDodging, placePlayer, type Player } from "./player";
import { RUN_METERS_PER_SECOND, SPRINT_METERS_PER_SECOND, stepPlayer } from "./step-player";
import { hurtPlayer } from "./vitals/health";

const NOWHERE: GroundPoint = { x: 0, z: 0 };
const EAST: GroundPoint = { x: 1, z: 0 };
const NORTH: GroundPoint = { x: 0, z: -1 };

function stepWalking(player: Player, walk: GroundPoint): Player {
  return stepPlayer(player, cleanCommand({ ...STANDING, walk }), []);
}

function stepRolling(player: Player, walk: GroundPoint): Player {
  return stepPlayer(player, cleanCommand({ ...STANDING, walk, wants: ["dodge"] }), []);
}

function sprintFor(player: Player, walk: GroundPoint, seconds: number): Player {
  let last = player;

  for (let step = 0; step < seconds * STEPS_PER_SECOND; step += 1) {
    last = stepPlayer(last, cleanCommand({ ...STANDING, walk, isSprinting: true }), []);
  }

  return last;
}

function walkFor(from: GroundPoint, walk: GroundPoint, seconds: number): Player[] {
  const steps = [placePlayer(from)];

  for (let step = 0; step < seconds * STEPS_PER_SECOND; step += 1) {
    steps.push(stepWalking(steps.at(-1) ?? placePlayer(from), walk));
  }

  return steps;
}

function lastOf(steps: Player[]): Player {
  return steps.at(-1) ?? placePlayer(NOWHERE);
}

function biggestStep(heights: number[]): number {
  return Math.max(
    ...heights.slice(1).map((height, index) => Math.abs(height - (heights[index] ?? 0))),
  );
}

/** How many dodges begin when somebody never lets go of the key. */
function countDodges(steps: Player[]): number {
  return steps.filter((step, index) => isDodging(step) && !isDodging(steps[index - 1] ?? step))
    .length;
}

/** Follows a trail as a person who looks at it does, and tells where the way was closed. */
function findClosedPoint(points: readonly GroundPoint[]): GroundPoint | null {
  let player = placePlayer(points[0] ?? NOWHERE);

  for (const goal of points) {
    let steps = 0;

    while (Math.hypot(goal.x - player.x, goal.z - player.z) > 1.1) {
      player = stepWalking(player, { x: goal.x - player.x, z: goal.z - player.z });
      steps += 1;

      if (steps > 3 * STEPS_PER_SECOND) {
        return goal;
      }
    }
  }

  return null;
}

describe("walking", () => {
  test("starts softly, reaches the running speed and stops when nothing is asked", () => {
    const steps = walkFor(PLACES.ranch, EAST, 0.5);
    const first = stepWalking(placePlayer(PLACES.ranch), EAST);

    expect(first.speed).toBeLessThan(RUN_METERS_PER_SECOND / 2);
    expect(lastOf(steps).speed).toBeCloseTo(RUN_METERS_PER_SECOND, 1);

    let player = lastOf(steps);

    for (let step = 0; step < STEPS_PER_SECOND; step += 1) {
      player = stepWalking(player, NOWHERE);
    }

    expect(player.speed).toBe(0);
  });

  test("half of the command is half of the speed, and asking for more gives nothing", () => {
    const half = lastOf(walkFor(PLACES.stoneCircle, { x: 0.5, z: 0 }, 1));
    const greedy = lastOf(walkFor(PLACES.stoneCircle, { x: 900, z: 900 }, 1));

    expect(half.speed).toBeCloseTo(RUN_METERS_PER_SECOND / 2, 1);
    expect(greedy.speed).toBeCloseTo(RUN_METERS_PER_SECOND, 1);
  });

  test.each([Number.NaN, Infinity, -Infinity])("a command of %p moves nobody", (broken) => {
    const player = lastOf(walkFor(PLACES.ranch, { x: broken, z: 0 }, 0.2));

    expect({ x: player.x, z: player.z }).toEqual(PLACES.ranch);
  });

  test("turns to where it goes by the shortest side", () => {
    const steps = walkFor(PLACES.stoneCircle, { x: -0.1, z: -1 }, 0.5);

    expect(lastOf(steps).heading).toBeCloseTo(Math.atan2(-0.1, -1), 1);
    expect(Math.max(...steps.map(({ heading }) => heading))).toBeLessThanOrEqual(0);
  });
});

function firstChanceToLeave(start: Player, attack: Command): Player {
  let player = start;

  for (let step = 0; step < STEPS_PER_SECOND; step += 1) {
    player = stepPlayer(player, attack, []);

    if (canWalkAway(player.action)) {
      return player;
    }
  }

  throw new Error(`${start.hero} could not walk away from the first attack.`);
}

test.each(HEROES)("%s keeps the attack while walking until the button is released", (hero) => {
  const attack: Command = { ...STANDING, walk: EAST, wants: ["swing"] };
  const player = firstChanceToLeave(placePlayer(PLACES.stoneCircle, { hero }), attack);

  expect(stepPlayer(player, attack, []).action.kind).toBe(player.action.kind);
  expect(stepWalking(player, EAST).action.kind).toBe("free");
});

test("whoever turns back makes a small curve, always ahead of the body", () => {
  let player = lastOf(walkFor(PLACES.stoneCircle, { x: 0.1, z: 1 }, 0.5));

  for (let step = 0; step < STEPS_PER_SECOND / 2; step += 1) {
    const next = stepWalking(player, NORTH);
    const way = Math.atan2(next.x - player.x, next.z - player.z);

    expect(Math.cos(way - next.heading)).toBeCloseTo(1, 5);

    player = next;
  }

  expect(Math.cos(player.heading)).toBeCloseTo(-1, 2);
});

describe("sprinting", () => {
  test("goes faster than running, and slows down to the run when the key is released", () => {
    const fast = sprintFor(placePlayer(PLACES.stoneCircle), EAST, 0.5);

    expect(fast.speed).toBeCloseTo(SPRINT_METERS_PER_SECOND, 1);

    let player = fast;

    for (let step = 0; step < STEPS_PER_SECOND / 2; step += 1) {
      player = stepWalking(player, EAST);
    }

    expect(player.speed).toBeCloseTo(RUN_METERS_PER_SECOND, 1);
  });

  test("moves nobody who does not walk, and half of the walk is half of the speed", () => {
    const start = placePlayer(PLACES.stoneCircle);

    expect(sprintFor(start, NOWHERE, 0.5)).toMatchObject(PLACES.stoneCircle);
    expect(sprintFor(start, { x: 0.5, z: 0 }, 1).speed).toBeCloseTo(
      SPRINT_METERS_PER_SECOND / 2,
      1,
    );
  });

  test("passes through no wall", () => {
    const south = placePlayer({ x: HOUSE.x, z: HOUSE.z + 9 });

    for (let seconds = 0.2; seconds < 3; seconds += 0.2) {
      expect(isInsideSolid(sprintFor(south, NORTH, seconds), BODY_RADIUS)).toBe(false);
    }
  });
});

describe("the way", () => {
  test.each(TRAILS.map((trail, index) => [index, trail] as const))(
    "trail %i can be walked from one end to the other",
    (_, { points }) => {
      expect(findClosedPoint(spacedPoints(points, 1))).toBeNull();
      expect(findClosedPoint(spacedPoints(points, 1).reverse())).toBeNull();
    },
  );

  test.each(Object.entries(PLACES))("somebody can stand in: %s", (_, place) => {
    expect(hasFloor(place)).toBe(true);
    expect(isInsideSolid(place, BODY_RADIUS)).toBe(false);
  });

  test("a wall stops a body, which slides along it", () => {
    const south = { x: HOUSE.x + 1, z: HOUSE.z + 9 };
    const steps = walkFor(south, { x: 0.3, z: -1 }, 3);

    expect(steps.some((step) => isInsideSolid(step, BODY_RADIUS))).toBe(false);
    expect(lastOf(steps).x).toBeGreaterThan(south.x + 1);
  });

  test("nobody passes through the fire, even dodging", () => {
    let player = placePlayer({ x: CAMPFIRE.x - 2, z: CAMPFIRE.z });

    for (let step = 0; step < 2 * STEPS_PER_SECOND; step += 1) {
      player = stepRolling(player, EAST);

      expect(isInsideSolid(player, BODY_RADIUS)).toBe(false);
    }
  });
});

describe("the water and the wood over it", () => {
  test("nobody enters the deep water or leaves the map, from any side", () => {
    for (let angle = 0; angle < Math.PI * 2; angle += 0.4) {
      const walk = { x: Math.sin(angle), z: Math.cos(angle) };
      const steps = [...walkFor(PLACES.lagoon, walk, 3), ...walkFor(PLACES.crossroads, walk, 14)];

      expect(steps.every(hasFloor)).toBe(true);
      expect(Math.max(...steps.map(({ x, z }) => Math.hypot(x, z)))).toBeLessThanOrEqual(
        WALK_RADIUS,
      );
    }
  });

  test("nobody walks past the last plank of the pier, over the deep water", () => {
    const { x, z } = PLACES.lagoon;
    const west = lastOf(walkFor({ x, z }, { x: -1, z: 0 }, 1));
    const north = lastOf(walkFor({ x, z }, NORTH, 1));
    const south = lastOf(walkFor({ x, z }, { x: 0, z: 1 }, 1));

    expect(west.x).toBeGreaterThan(PIER.to.x);
    expect(north.z).toBeGreaterThan(z - PIER.halfWidth - 0.2);
    expect(south.z).toBeLessThan(z + PIER.halfWidth + 0.2);
  });

  test("the brook between the marsh and the lagoon can be crossed on foot", () => {
    for (const start of [
      { x: -35.5, z: -13 },
      { x: -36, z: -11.6 },
    ]) {
      const crossing = walkFor(start, EAST, 1);

      expect(terrainAt(lastOf(crossing).x, lastOf(crossing).z).water).toBeGreaterThan(0);
      expect(lastOf(crossing).x - start.x).toBeCloseTo(RUN_METERS_PER_SECOND, 0);
    }
  });

  test("nobody crosses the brook of the bridge beside it", () => {
    for (const x of [-4, -2, 5, 7]) {
      const steps = walkFor({ x, z: -11.5 }, NORTH, 2);

      expect(lastOf(steps).z).toBeGreaterThan(-16.5);
    }
  });

  test("the floor climbs over the bridge without steps", () => {
    const heights = Array.from({ length: 121 }, (_, index) => {
      const along = (index - 60) / 10;
      const point = {
        x: BRIDGE.x + Math.cos(BRIDGE.turn) * along,
        z: BRIDGE.z - Math.sin(BRIDGE.turn) * along,
      };

      return floorHeightAt(point);
    });

    expect(Math.max(...heights)).toBeCloseTo(0.77, 1);
    expect(floorHeightAt({ x: BRIDGE.x, z: BRIDGE.z + 3.6 })).toBeLessThan(0.3);
    expect(terrainAt(BRIDGE.x, BRIDGE.z).water).toBeLessThan(-1);
    expect(biggestStep(heights)).toBeLessThan(0.15);
  });
});

describe("dodging", () => {
  test("rolls three meters forward, even without walking", () => {
    let player = stepRolling(placePlayer(PLACES.stoneCircle), NOWHERE);
    let steps = 1;

    while (isDodging(player)) {
      player = stepWalking(player, NOWHERE);
      steps += 1;
    }

    expect(player.z - PLACES.stoneCircle.z).toBeCloseTo(3.03, 1);
    expect(steps / STEPS_PER_SECOND).toBeCloseTo(DODGE.seconds, 1);
  });

  test("rests before the next one, even when nobody lets go of the key", () => {
    const steps = [placePlayer(PLACES.stoneCircle)];

    for (let step = 0; step < 2 * STEPS_PER_SECOND; step += 1) {
      steps.push(stepRolling(lastOf(steps), NOWHERE));
    }

    expect(countDodges(steps)).toBe(3);
  });

  test("keeps the direction in which it started", () => {
    let player = stepRolling(placePlayer(PLACES.stoneCircle), EAST);

    while (isDodging(player)) {
      player = stepWalking(player, NORTH);
    }

    expect(player.z).toBeCloseTo(PLACES.stoneCircle.z, 5);
    expect(player.x).toBeGreaterThan(PLACES.stoneCircle.x + 2.5);
  });
});

test("an enemy does not push who fell", () => {
  const foe: Foe = {
    id: "stoneCashew",
    x: PLACES.crossroads.x + 0.3,
    z: PLACES.crossroads.z,
    radius: 1,
  };
  const fallen = hurtPlayer(placePlayer(PLACES.crossroads), FULL_HEALTH);

  const after = stepPlayer(fallen, STANDING, [foe]);

  expect(after).toMatchObject(PLACES.crossroads);
});
