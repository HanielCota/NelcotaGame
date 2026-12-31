import { describe, expect, test } from "bun:test";

import { type GroundPoint, hearthOf, landOf, LANDS, metersBetween } from "@nelcota/game";

import { birdAt, catAt, CHASE_SPOTS, laughAt, leapAt, LOOP_SECONDS } from "./chase";

const MOMENTS = Array.from({ length: 360 }, (_, index) => (index / 360) * LOOP_SECONDS);

/** The back of a cat is this high, and its paws reach a little more. */
const CAT_METERS = 0.9;

describe.each(["black", "tuxedo"] as const)("the %s cat", (cat) => {
  test("never catches the bird, but almost does", () => {
    const gaps = MOMENTS.map((moment) => {
      const [bird, hunter] = [birdAt(moment), catAt(moment, cat)];

      return Math.hypot(metersBetween(bird, hunter), bird.height - hunter.height - CAT_METERS);
    });

    expect(Math.min(...gaps)).toBeGreaterThan(0.3);
    expect(Math.min(...gaps)).toBeLessThan(0.7);
  });

  test("leaps once in each round", () => {
    const changes = MOMENTS.map(
      (moment) =>
        Math.sign(leapAt(moment, cat)) - Math.sign(leapAt(moment - LOOP_SECONDS / 360, cat)),
    );

    expect(changes.filter((change) => change === 1)).toHaveLength(1);
  });

  test.each(Object.values(LANDS))(
    "runs into nothing of the village of $name, nor over who arrives",
    ({ name, middle, landmarks, places }) => {
      const spot = CHASE_SPOTS[name];
      const inLand = ({ x, z }: GroundPoint): GroundPoint => ({
        x: middle.x + spot.x + x,
        z: middle.z + spot.z + z,
      });
      const things = Object.values(landmarks).flatMap((landmark) =>
        landmark.places.map((place) => ({ room: landmark.room, place })),
      );
      const crossed = [...things, { room: 0.4, place: places.ranch }].filter(({ room, place }) =>
        MOMENTS.some((moment) => metersBetween(inLand(catAt(moment, cat)), place) < room),
      );

      expect(crossed).toEqual([]);
    },
  );

  test("comes back to its start without a jump", () => {
    expect(metersBetween(catAt(0, cat), catAt(LOOP_SECONDS, cat))).toBeCloseTo(0);
  });
});

test.each([1, 4, 5] as const)("in phase %d they play away from who lies by the fire", (phase) => {
  const { name, middle } = landOf(phase);
  const spot = CHASE_SPOTS[name];

  expect(
    metersBetween({ x: middle.x + spot.x, z: middle.z + spot.z }, hearthOf(phase)),
  ).toBeGreaterThan(5.4);
});

test("the cats leap in turns and never run through each other", () => {
  const gaps = MOMENTS.map((moment) =>
    metersBetween(catAt(moment, "black"), catAt(moment, "tuxedo")),
  );

  expect(
    MOMENTS.filter((moment) => leapAt(moment, "black") * leapAt(moment, "tuxedo") > 0),
  ).toEqual([]);
  expect(Math.min(...gaps)).toBeGreaterThan(0.5);
});

test("the bird flies in a circle, and laughs only after each leap", () => {
  const radii = MOMENTS.map((moment) => metersBetween({ x: 0, z: 0 }, birdAt(moment)));

  expect(Math.max(...radii) - Math.min(...radii)).toBeCloseTo(0);
  expect(laughAt(0)).toBe(0);
  expect(laughAt(LOOP_SECONDS / 4)).toBe(1);
  expect(laughAt(LOOP_SECONDS / 2)).toBe(0);
  expect(laughAt((LOOP_SECONDS * 3) / 4)).toBe(1);
});
