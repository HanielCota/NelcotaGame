import { expect, test } from "bun:test";

import { createStains, STAINS } from "./stains";

const FRAME = 1 / 60;

test("who runs leaves a trail, and who stands leaves one now and then", () => {
  const run = createStains();
  const stand = createStains();

  const trail = Array.from({ length: 60 }, (_, frame) =>
    run({ x: frame * 0.09, z: 0 }, true, FRAME),
  );
  const spot = Array.from({ length: 60 }, () => stand({ x: 0, z: 0 }, true, FRAME));

  expect(trail.at(-1)).toHaveLength(8);
  expect(spot.at(-1)).toHaveLength(2);
});

test("the trail stays for a while after the cut closes, and then goes away", () => {
  const show = createStains();

  show({ x: 0, z: 0 }, true, FRAME);

  expect(show({ x: 5, z: 0 }, false, 1)).toMatchObject([{ x: 0, z: 0 }]);
  expect(show({ x: 5, z: 0 }, false, 2.5)).toEqual([]);
});

test("the trail never has more than what the scene can draw", () => {
  const show = createStains();
  const last = Array.from({ length: 100 }, (_, frame) => show({ x: frame, z: 0 }, true, FRAME));

  expect(last.at(-1)).toHaveLength(STAINS);
});
