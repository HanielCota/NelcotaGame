import { expect, test } from "bun:test";

import { CatmullRomCurve3, Vector3 } from "three";

import { SmoothPiece } from "./smooth-piece";

const STEPS = 6;

/** The biggest distance, in meters, from our curve to the one of Three.js. */
function farthestFromThree(way: Vector3[]): number {
  const curve = new CatmullRomCurve3(way);
  const piece = new SmoothPiece();
  const point = new Vector3();
  const pieces = way.length - 1;

  const distances = way.slice(1).flatMap((to, index) => {
    piece.follow(way[index] ?? to, to, way[index - 1], way[index + 2]);

    return Array.from({ length: STEPS + 1 }, (_, step) => {
      piece.writePoint(step / STEPS, point);

      return point.distanceTo(curve.getPoint((index + step / STEPS) / pieces));
    });
  });

  return Math.max(...distances);
}

test("draws the same curve as Three.js through uneven points", () => {
  const way = [
    new Vector3(0, 1, 0),
    new Vector3(0.1, 1.2, 0.1),
    new Vector3(0.9, 1.4, -0.4),
    new Vector3(1, 0.4, -1.8),
    new Vector3(0.2, 0.3, -1.9),
  ];

  expect(farthestFromThree(way)).toBeLessThan(1e-9);
});

test("goes straight between only two points", () => {
  expect(farthestFromThree([new Vector3(1, 2, 3), new Vector3(3, 2, 1)])).toBeLessThan(1e-9);
});

test("a blade that turns around its hand does not break the curve", () => {
  const hand = new Vector3(1, 1, 1);

  expect(farthestFromThree([hand, hand.clone(), hand.clone(), new Vector3(1, 2, 1)])).toBeLessThan(
    1e-9,
  );
});
