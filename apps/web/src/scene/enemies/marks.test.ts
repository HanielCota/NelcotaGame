import { expect, test } from "bun:test";

import { PlaneGeometry, Quaternion } from "three";

import { Marks } from "./marks";

test("the marks of nobody are neither drawn nor sent to the graphics card", () => {
  const marks = new Marks(new PlaneGeometry(), "#ffffff", 4);
  const { version } = marks.object.instanceMatrix;

  marks.start();
  marks.end();
  expect([marks.object.visible, marks.object.instanceMatrix.version]).toEqual([false, version]);

  marks.start();
  marks.put([1, 0, 2], 1, new Quaternion());
  marks.end();
  expect(marks.object).toMatchObject({ visible: true, count: 1 });
  expect(marks.object.instanceMatrix.version).toBe(version + 1);
});
