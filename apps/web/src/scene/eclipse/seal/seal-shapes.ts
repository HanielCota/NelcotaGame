import { type BufferGeometry, Path, Shape, ShapeGeometry } from "three";

/** Half of the height and half of the width of a shard, in meters. */
const TALL = 0.44;
const WIDE = 0.23;

/** The light around the small eclipse has points of two sizes. */
const RAYS = 16;
const LONG_RAY = 0.52;
const SHORT_RAY = 0.4;
const BETWEEN_RAYS = 0.29;

type Corner = readonly [x: number, y: number];

function trace<Line extends Path>(line: Line, corners: readonly Corner[]): Line {
  for (const [index, corner] of corners.entries()) {
    if (index === 0) {
      line.moveTo(...corner);
      continue;
    }

    line.lineTo(...corner);
  }

  line.closePath();

  return line;
}

/** The four corners of a shard, from the top. */
function cornersOf(share: number): readonly Corner[] {
  return [
    [0, TALL * share],
    [WIDE * share, 0],
    [0, -TALL * share],
    [-WIDE * share, 0],
  ];
}

export function createDiamond(share: number): BufferGeometry {
  return new ShapeGeometry(trace(new Shape(), cornersOf(share)));
}

/** The left half of a shard, which takes the light. */
export function createHalfDiamond(share: number): BufferGeometry {
  const [top, , bottom, left] = cornersOf(share);

  return new ShapeGeometry(
    trace(
      new Shape(),
      [top, bottom, left].filter((corner) => corner !== undefined),
    ),
  );
}

export function createFrame(inside: number): BufferGeometry {
  const frame = trace(new Shape(), cornersOf(1));

  frame.holes.push(trace(new Path(), cornersOf(inside)));

  return new ShapeGeometry(frame);
}

export function createCorona(): BufferGeometry {
  const corners = Array.from({ length: RAYS }, (_, ray): Corner => {
    const tip = ray % 4 === 0 ? LONG_RAY : SHORT_RAY;
    const reach = ray % 2 === 0 ? tip : BETWEEN_RAYS;
    const angle = (ray / RAYS) * Math.PI * 2;

    return [Math.sin(angle) * reach, Math.cos(angle) * reach];
  });

  return new ShapeGeometry(trace(new Shape(), corners));
}
