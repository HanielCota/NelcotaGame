import { describe, expect, test } from "bun:test";

import { metersBetween } from "@nelcota/game";

import {
  birdOfPassage,
  catOfPassage,
  chestnutOfPassage,
  chestnutSpot,
  PASSAGE,
  type Passage,
  passageOf,
  trunkSpot,
} from "./passage-path";

const FALLEN = { x: 12, z: -20 };
const EYES = { x: 10, z: -12 };
const MOMENTS = Array.from({ length: 80 }, (_, index) => index / 10);

const isSeen = (place: unknown): boolean => place !== null;

function here<T>(place: T | null): T {
  if (place === null) {
    throw new Error("Nobody is here now.");
  }

  return place;
}

/** From the bird to one of the cats. Nothing while one of them is not here. */
function metersToCat(seconds: number, index: number, passage: Passage): number[] {
  const bird = birdOfPassage(seconds, FALLEN, passage);
  const { place } = catOfPassage(index, { seconds, fallen: FALLEN, passage });

  return bird === null || place === null
    ? []
    : [Math.hypot(metersBetween(bird, place), bird.height - place.height)];
}

test("the chestnut stays in the same map, flies to a new one and hides in the last tree", () => {
  expect(([1, 2, 3, 4, 5, 6] as const).map(passageOf)).toEqual([
    "stays",
    "stays",
    "flies",
    "flies",
    "hides",
    "stays",
  ]);
});

test("in the same map nobody takes it, and it ends with who is looking", () => {
  const passage = "stays";
  const last = chestnutOfPassage(PASSAGE.isOver - 0.01, { fallen: FALLEN, passage, eyes: EYES });

  expect(MOMENTS.map((at) => birdOfPassage(at, FALLEN, passage)).some(isSeen)).toBe(false);
  expect(chestnutOfPassage(0.5, { fallen: FALLEN, passage, eyes: EYES })).toBeNull();
  expect(chestnutOfPassage(4, { fallen: FALLEN, passage, eyes: EYES })?.size).toBe(1);
  expect(metersBetween(here(last), EYES)).toBeLessThan(0.1);
});

describe.each(["flies", "hides"] as const)("when it %s", (passage) => {
  test("Riquinho comes for it and takes it away before the next phase", () => {
    const path = { fallen: FALLEN, passage, eyes: EYES };
    const taken = birdOfPassage(PASSAGE.birdTakes, FALLEN, passage);

    expect(metersBetween(here(taken), chestnutSpot(FALLEN))).toBeLessThan(0.1);
    expect(birdOfPassage(2, FALLEN, passage)).toBeNull();
    expect(birdOfPassage(7.9, FALLEN, passage)).toBeNull();
    expect(chestnutOfPassage(7.9, path)).toBeNull();

    const nut = chestnutOfPassage(6, path);
    const bird = birdOfPassage(6, FALLEN, passage);

    expect(metersBetween(here(nut), here(bird))).toBe(0);
  });

  test("the cats come after him and never reach him", () => {
    const closest = MOMENTS.flatMap((seconds) =>
      [0, 1].flatMap((index) => metersToCat(seconds, index, passage)),
    );

    expect(closest.length).toBeGreaterThan(20);
    expect(Math.min(...closest)).toBeGreaterThan(0.6);
  });
});

test("all of them end inside the hole of the trunk", () => {
  const bird = birdOfPassage(PASSAGE.birdIsGone - 0.01, FALLEN, "hides");
  const { place } = catOfPassage(0, {
    seconds: PASSAGE.birdIsGone + 0.54,
    fallen: FALLEN,
    passage: "hides",
  });

  expect(metersBetween(here(bird), trunkSpot(FALLEN))).toBeLessThan(0.1);
  expect(metersBetween(here(place), trunkSpot(FALLEN))).toBeLessThan(0.2);
});
