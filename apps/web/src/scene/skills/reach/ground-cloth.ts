import { type GroundPoint, headingTo, metersBetween } from "@nelcota/game";
import { BufferAttribute, BufferGeometry, Vector2 } from "three";
import { positionGeometry, uniform, varying, vec2 } from "three/tsl";

import { projectFloor } from "./project-floor";

/** A fixed grid. X runs from start to end, Y from the right edge to the left. */
export function createGroundCloth(columns: number, rows: number): BufferGeometry {
  const count = (columns + 1) * (rows + 1);
  const points = new BufferAttribute(new Float32Array(count * 3), 3);
  const corners: number[] = [];

  for (let column = 0; column <= columns; column += 1) {
    for (let row = 0; row <= rows; row += 1) {
      const first = column * (rows + 1) + row;
      const next = first + rows + 1;
      points.setXYZ(first, column / columns, (row / rows) * 2 - 1, 0);
      if (column < columns && row < rows) {
        corners.push(first, first + 1, next, next, first + 1, next + 1);
      }
    }
  }

  return new BufferGeometry().setAttribute("position", points).setIndex(corners);
}

/** Meters along the way and to its left. Only the ends and the width change each frame. */
export function createGroundStrip(columns: number, rows: number) {
  const origin = uniform(new Vector2());
  const forward = uniform(new Vector2());
  const length = uniform(0);
  const width = uniform(0);
  const extra = uniform(0);
  const along = positionGeometry.x.mul(length.add(extra.mul(2))).sub(extra);
  const aside = positionGeometry.y.mul(width);
  const left = vec2(forward.y, forward.x.negate());
  const point = origin.add(forward.mul(along)).add(left.mul(aside));

  const floor = projectFloor(point);

  return {
    shape: createGroundCloth(columns, rows),
    positionNode: floor.positionNode,
    place: varying(vec2(along, aside)),
    length,
    lay(from: GroundPoint, to: GroundPoint, halfWidth: number, margin = 0) {
      const meters = metersBetween(from, to);
      const heading = meters === 0 ? 0 : headingTo(from, to);

      floor.follow(from);
      origin.value.set(from.x, from.z);
      forward.value.set(Math.sin(heading), Math.cos(heading));
      length.value = meters;
      width.value = halfWidth;
      extra.value = margin;
    },
  };
}
