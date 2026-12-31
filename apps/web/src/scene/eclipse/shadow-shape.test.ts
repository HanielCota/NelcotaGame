import { expect, test } from "bun:test";

import { Bone, BufferAttribute, BufferGeometry, Group, Skeleton, SkinnedMesh } from "three";

import { createShadowShape } from "./shadow-shape";

/** Two vertices share a cell. A third is farther away and moved by both bones. */
function mage() {
  const shape = new BufferGeometry()
    .setAttribute(
      "position",
      new BufferAttribute(new Float32Array([0, 0, 0, 0.01, 0, 0, -0.5, 0, 0]), 3),
    )
    .setAttribute(
      "skinIndex",
      new BufferAttribute(new Uint16Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0]), 4),
    )
    .setAttribute(
      "skinWeight",
      new BufferAttribute(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 0.5, 0.5, 0, 0]), 4),
    );
  const skin = new SkinnedMesh(shape);
  const root = new Bone();
  const hand = new Bone();
  skin.add(root, hand);
  skin.bind(new Skeleton([root, hand]));
  const body = new Group().add(skin);

  return { body, hand };
}

test("WebGL rebuilds the captured pose in mesh order even if the mage has moved", () => {
  const { body, hand } = mage();
  const shadow = createShadowShape(body);

  body.position.set(-4, 1, 8);
  hand.position.y = 1;
  shadow.capture();
  body.position.x = 5;
  hand.position.y = 0;
  body.updateMatrixWorld(true);
  shadow.draw(null);

  const { places } = shadow;
  expect(Array.from(places.array.slice(0, 12))).toEqual([-4, 1, 8, 1, -4.5, 1.5, 8, 1, 0, 0, 0, 0]);
  const version = places.version;
  shadow.draw(null);
  expect(places.version).toBe(version);

  // Collapse all three vertices into one cell. The old second fragment must disappear.
  hand.position.x = 1;
  shadow.capture();
  shadow.draw(null);
  expect(Array.from(places.array.slice(0, 8))).toEqual([5, 1, 8, 1, 0, 0, 0, 0]);
});

test("each shadow holds its own pose across the step", () => {
  const { body } = mage();
  const first = createShadowShape(body);
  const second = createShadowShape(body);

  first.capture();
  body.position.z = 4;
  second.capture();
  second.draw(null);
  first.draw(null);
  expect(first.places.getZ(0)).toBe(0);
  expect(second.places.getZ(0)).toBe(4);
});
