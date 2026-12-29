import { expect, test } from "bun:test";

import { floorHeightAt } from "@nelcota/game";
import { Vector3 } from "three";

import { GameCamera } from "./camera";
import { gatherFor } from "./gathering";

const HEAD_METERS = 2.35;

/** The title is over this part of the window, and the buttons under the other one, both from 0 to 1. */
const TITLE_SHARE = 0.09;
const BUTTONS_SHARE = 0.76;

test.each([
  ["a phone", 390 / 844],
  ["a small phone", 320 / 640],
  ["a tablet", 768 / 1024],
  ["a square window", 1.1],
  ["a computer", 1280 / 720],
  ["a phone held sideways", 740 / 360],
  ["a very wide window", 21 / 9],
])("four people fit between the title and the buttons in %s", (_, aspect) => {
  const camera = new GameCamera();
  const { spots, portrait } = gatherFor(aspect);

  camera.lens.aspect = aspect;
  camera.lens.updateProjectionMatrix();
  camera.portray(portrait);
  camera.update(0);
  camera.lens.updateMatrixWorld();

  const points = spots.flatMap(({ x, z }) =>
    [0, HEAD_METERS].map((height) => {
      const point = new Vector3(x, floorHeightAt({ x, z }) + height, z).project(camera.lens);

      return { x: (point.x + 1) / 2, y: (1 - point.y) / 2 };
    }),
  );
  const across = points.map(({ x }) => x);
  const downward = points.map(({ y }) => y);

  expect(spots).toHaveLength(4);
  expect(Math.min(...across)).toBeGreaterThan(0.1);
  expect(Math.max(...across)).toBeLessThan(0.9);
  expect(Math.min(...downward)).toBeGreaterThan(TITLE_SHARE);
  expect(Math.max(...downward)).toBeLessThan(BUTTONS_SHARE);
});
