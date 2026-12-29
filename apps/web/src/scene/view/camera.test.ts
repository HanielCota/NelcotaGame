import { expect, test } from "bun:test";

import { type GroundPoint, PLACES, WALK_RADIUS } from "@nelcota/game";
import { Plane, Raycaster, Vector2, Vector3 } from "three";

import { GROUND_HALF_SIZE } from "../terrain/tiles";
import { GameCamera } from "./camera";

const ONE_FRAME = 1 / 60;
const VIEW = { width: 1600, height: 900 };

/** The point of the ground under one pixel of the screen. */
function groundUnder(camera: GameCamera, x: number, y: number): Vector3 {
  const finger = new Raycaster();
  const point = new Vector3();

  camera.lens.aspect = VIEW.width / VIEW.height;
  camera.lens.updateProjectionMatrix();
  camera.lens.updateMatrixWorld();
  finger.setFromCamera(
    new Vector2((x / VIEW.width) * 2 - 1, 1 - (y / VIEW.height) * 2),
    camera.lens,
  );

  return finger.ray.intersectPlane(new Plane(new Vector3(0, 1, 0)), point) ?? point;
}

function followFor(camera: GameCamera, point: GroundPoint): Vector3 {
  let looked = new Vector3();

  for (let frame = 0; frame < 180; frame += 1) {
    camera.follow(point);
    looked = camera.update(ONE_FRAME);
  }

  return looked;
}

test("the camera follows somebody little by little, and jumps at once when asked", () => {
  const camera = new GameCamera();
  const { x, z } = PLACES.crossroads;

  camera.jumpTo(PLACES.crossroads);
  camera.follow({ x: x + 5, z });

  const first = camera.update(ONE_FRAME).x;

  expect(first).toBeGreaterThan(x);
  expect(first).toBeLessThan(x + 5);

  camera.jumpTo(PLACES.lagoon);

  expect(camera.update(ONE_FRAME).x).toBeCloseTo(PLACES.lagoon.x, 5);
});

test("the zoom has an end on both sides", () => {
  const camera = new GameCamera();

  camera.jumpTo(PLACES.crossroads);
  camera.zoom(-100);
  followFor(camera, PLACES.crossroads);

  const closest = camera.distance;

  camera.zoom(100);
  followFor(camera, PLACES.crossroads);

  expect(closest).toBeGreaterThan(8);
  expect(camera.distance).toBeGreaterThan(closest * 2);
  expect(camera.distance).toBeLessThan(30);
});

test("who walks stays inside the picture, even on the edge of the map", () => {
  const camera = new GameCamera();

  for (let angle = 0; angle < Math.PI * 2; angle += 0.3) {
    const place = { x: Math.sin(angle) * WALK_RADIUS, z: Math.cos(angle) * WALK_RADIUS };

    camera.jumpTo(place);
    followFor(camera, place);
    camera.lens.updateMatrixWorld();

    const { x, y } = new Vector3(place.x, 1, place.z).project(camera.lens);

    expect(Math.max(Math.abs(x), Math.abs(y))).toBeLessThan(0.5);
  }
});

test("the camera moves away to show the whole stone circle", () => {
  const camera = new GameCamera();

  camera.jumpTo(PLACES.bandstand);
  camera.update(ONE_FRAME);

  const usual = camera.distance;

  camera.jumpTo(PLACES.stoneCircle);
  camera.update(ONE_FRAME);

  expect(camera.distance).toBeGreaterThan(usual * 1.3);
});

test("a common wide screen never shows the end of the ground", () => {
  const camera = new GameCamera();

  for (let angle = 0; angle < Math.PI * 2; angle += 0.2) {
    camera.jumpTo({ x: Math.cos(angle) * WALK_RADIUS, z: Math.sin(angle) * WALK_RADIUS });
    camera.zoom(100);
    followFor(camera, { x: Math.cos(angle) * WALK_RADIUS, z: Math.sin(angle) * WALK_RADIUS });

    for (const [x, y] of [
      [0, 0],
      [VIEW.width, 0],
      [0, VIEW.height],
      [VIEW.width, VIEW.height],
    ] as const) {
      const corner = groundUnder(camera, x, y);

      expect(Math.max(Math.abs(corner.x), Math.abs(corner.z))).toBeLessThan(GROUND_HALF_SIZE);
    }
  }
});

test("the mouse finds the ground under it, and nothing in the sky", () => {
  const camera = new GameCamera();

  camera.jumpTo(PLACES.crossroads);
  camera.update(ONE_FRAME);

  const seen = groundUnder(camera, 1200, 300);

  expect(camera.groundAt(0.5, 1 / 3, 0)?.x).toBeCloseTo(seen.x, 4);
  expect(camera.groundAt(0.5, 1 / 3, 0)?.z).toBeCloseTo(seen.z, 4);
  expect(camera.groundAt(0, 9, 0)).toBeNull();
});

/** How far a blow pushes the camera from its way, at most, and where it is when it ends. */
function shakeOf(isStill: boolean): { strongest: number; last: number } {
  const shaken = new GameCamera();
  const calm = new GameCamera();

  shaken.isStill = isStill;
  shaken.shake(50);

  const distances = Array.from({ length: 60 }, () => {
    shaken.update(ONE_FRAME);
    calm.update(ONE_FRAME);

    return shaken.lens.position.distanceTo(calm.lens.position);
  });

  return { strongest: Math.max(...distances), last: Number(distances.at(-1)) };
}

test("a blow shakes the camera a little and for a moment, never for who asks for less movement", () => {
  const { strongest, last } = shakeOf(false);

  expect(strongest).toBeGreaterThan(0.05);
  expect(strongest).toBeLessThan(0.3);
  expect(last).toBe(0);
  expect(shakeOf(true).strongest).toBe(0);
});
