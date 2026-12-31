import { expect, test } from "bun:test";

import { BufferGeometry, Mesh, type Object3D } from "three";
import { vec3 } from "three/tsl";

import { createEarth, createGround } from "./ground";

function isGeometry(geometry: unknown): geometry is BufferGeometry {
  return geometry instanceof BufferGeometry;
}

function geometryOf(tile: Object3D): BufferGeometry {
  const geometry: unknown = tile instanceof Mesh ? tile.geometry : null;

  if (!isGeometry(geometry)) {
    throw new Error("Missing ground geometry");
  }

  return geometry;
}

test("tiles of the same detail share one index buffer while keeping their own positions", () => {
  const ground = createGround(
    [
      { x: 0, z: 0, isWet: true, isLevel: false },
      { x: 10, z: 0, isWet: true, isLevel: false },
      { x: 20, z: 0, isWet: false, isLevel: true },
    ],
    createEarth(vec3(1, 1, 1)),
  );
  const [first, second, dry] = ground.children.map(geometryOf);

  expect(first?.index?.count).toBeGreaterThan(6);
  expect(first?.index).toBe(second?.index);
  expect(first?.getAttribute("position")).not.toBe(second?.getAttribute("position"));
  expect(dry?.index?.count).toBe(6);
});
