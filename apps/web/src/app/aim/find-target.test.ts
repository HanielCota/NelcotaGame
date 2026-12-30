import { expect, test } from "bun:test";

import { floorHeightAt, type GroundPoint, PLACES } from "@nelcota/game";
import { Vector3 } from "three";

import type { Body } from "../../scene/view/aim";
import { GameCamera } from "../../scene/view/camera";
import { findTarget } from "./find-target";

const PICTURE = { left: 40, top: 60, width: 1600, height: 900 };
const HERO = PLACES.ranch;
const FOE: Body = { id: "foe", radius: 0.5, x: HERO.x + 5, z: HERO.z };

function createCamera(): GameCamera {
  const camera = new GameCamera();

  camera.lens.aspect = PICTURE.width / PICTURE.height;
  camera.lens.updateProjectionMatrix();
  camera.jumpTo(HERO);
  camera.update(1 / 60);
  camera.lens.updateMatrixWorld();

  return camera;
}

/** Points at something this high over a place. */
function pointAt(place: GroundPoint, up: number, bodies: readonly Body[]): GroundPoint | null {
  const camera = createCamera();
  const spot = new Vector3(place.x, floorHeightAt(place) + up, place.z).project(camera.lens);
  const mouse = {
    x: PICTURE.left + ((spot.x + 1) / 2) * PICTURE.width,
    y: PICTURE.top + ((1 - spot.y) / 2) * PICTURE.height,
  };

  return findTarget(mouse, PICTURE, camera, { feet: floorHeightAt(HERO), bodies });
}

test.each([0.1, 0.8, 1.2, 1.6])(
  "the mouse %d m above the feet of somebody aims at their feet, and not behind them",
  (up) => {
    // Only the place: the server refuses a message with more.
    expect(pointAt(FOE, up, [FOE])).toEqual({ x: FOE.x, z: FOE.z });
  },
);

test("the mouse over nobody aims at the ground under it", () => {
  const ground = { x: HERO.x + 2, z: HERO.z + 1 };
  const target = pointAt(ground, 0, [FOE]);

  expect(target?.x).toBeCloseTo(ground.x, 0);
  expect(target?.z).toBeCloseTo(ground.z, 0);
});

test("without a mouse there is no aim", () => {
  expect(findTarget(null, PICTURE, createCamera(), { feet: 0, bodies: [FOE] })).toBeNull();
});
