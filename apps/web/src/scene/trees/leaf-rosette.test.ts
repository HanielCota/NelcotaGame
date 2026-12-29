import { expect, test } from "bun:test";

import { Triangle, Vector3 } from "three";

import { createLeafRosette } from "./leaf-rosette";

test("shows the top of every leaf to a camera above the tree", () => {
  const corners = createLeafRosette().getAttribute("position");
  const triangle = new Triangle();
  const facing = new Vector3();
  let facingDown = 0;

  for (let first = 0; first < corners.count; first += 3) {
    triangle.setFromAttributeAndIndices(corners, first, first + 1, first + 2);
    triangle.getNormal(facing);
    facingDown += Number(facing.y < 0);
  }

  expect(corners.count).toBeGreaterThan(0);
  expect(facingDown).toBe(0);
});
