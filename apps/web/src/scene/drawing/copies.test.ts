import { expect, test } from "bun:test";

import { Matrix4, MeshBasicMaterial, PlaneGeometry, Vector3 } from "three";

import { Copies } from "./copies";

test("each thing has one copy, and nothing is drawn or sent when there are none", () => {
  const copies = new Copies(new PlaneGeometry(), new MeshBasicMaterial(), 2);
  const { version } = copies.object.instanceMatrix;

  copies.show([], () => undefined);
  expect([copies.object.visible, copies.object.instanceMatrix.version]).toEqual([false, version]);

  copies.show([3, 4, 5], (each, x) => {
    each.position.set(x, 0, 0);
  });

  const second = new Matrix4();

  copies.object.getMatrixAt(1, second);
  expect(copies.object).toMatchObject({ visible: true, count: 2 });
  expect(new Vector3().setFromMatrixPosition(second).x).toBe(4);
});
