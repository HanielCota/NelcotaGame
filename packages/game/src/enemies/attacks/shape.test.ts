import { expect, test } from "bun:test";

import { pointAhead } from "../../geometry/shapes";
import { circle, isInShape, lane, middleOf, ring, type Shape, slice } from "./shape";

const HERE = { x: 3, z: -2 };

test.each<[string, Shape, [number, number], boolean]>([
  ["the middle of a circle", circle(HERE, 2), [0, 0], true],
  ["the border of a circle", circle(HERE, 2), [1, 1.99], true],
  ["out of a circle", circle(HERE, 2), [1, 2.01], false],
  ["the safe middle of a ring", ring(HERE, 2, 4), [1, 1.9], false],
  ["inside a ring", ring(HERE, 2, 4), [1, 3], true],
  ["in front of a slice", slice(HERE, 1, { radius: 5, halfAngle: 0.5 }), [1.4, 4], true],
  ["beside a slice", slice(HERE, 1, { radius: 5, halfAngle: 0.5 }), [1.6, 4], false],
  ["behind a slice", slice(HERE, 1, { radius: 5, halfAngle: 0.5 }), [1 + Math.PI, 1], false],
  [
    "a slice that crosses half a turn",
    slice(HERE, 3, { radius: 5, halfAngle: 0.5 }),
    [-3, 4],
    true,
  ],
  ["ahead in a lane", lane(HERE, 2, { meters: 8, halfWidth: 1 }), [2, 7.9], true],
  ["after the end of a lane", lane(HERE, 2, { meters: 8, halfWidth: 1 }), [2, 8.1], false],
  ["behind a lane", lane(HERE, 2, { meters: 8, halfWidth: 1 }), [2 + Math.PI, 0.5], false],
  ["beside a lane", lane(HERE, 2, { meters: 8, halfWidth: 1 }), [2.3, 5], false],
])("somebody %s", (_, shape, [heading, meters], isInside) => {
  expect(isInShape(shape, pointAhead(HERE, heading, meters))).toBe(isInside);
});

test("the middle of a shape is inside it, unless it has a hole", () => {
  const shapes = [
    circle(HERE, 2),
    slice(HERE, 1, { radius: 5, halfAngle: 0.3 }),
    lane(HERE, 2, { meters: 8, halfWidth: 1 }),
  ];

  expect(shapes.filter((shape) => !isInShape(shape, middleOf(shape)))).toEqual([]);
});
