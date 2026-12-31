import {
  BufferAttribute,
  type BufferGeometry,
  OctahedronGeometry,
  TetrahedronGeometry,
  TorusGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const TUBE_SHARE = 0.03;
const POINTS = 4;

/** The second circle, inside the first one, and the signs between them. In shares of the radius. */
const INNER = 0.8;
const SIGNS = 0.9;
const SIGNS_PER_METER = 22;

/** What each piece is made of, for the paint: silver, or the violet stone of the points. */
function markStone(shape: BufferGeometry, isStone: boolean): BufferGeometry {
  const { count } = shape.getAttribute("position");

  return shape.setAttribute(
    "stone",
    new BufferAttribute(new Float32Array(count).fill(Number(isStone)), 1),
  );
}

/** One piece in each of so many places around the circle, always looking to outside. */
function around(count: number, create: (index: number) => BufferGeometry): BufferGeometry[] {
  return Array.from({ length: count }, (_, index) =>
    create(index).rotateZ((index / count) * Math.PI * 2),
  );
}

/** Two circles of silver with small signs between them and four points with a stone. Its axis is Z. */
export function createRingShape(radius: number): BufferGeometry {
  const tube = TUBE_SHARE * Math.sqrt(radius);
  const signs = around(Math.round(radius * SIGNS_PER_METER), (index) => {
    // A dot, a line and a diamond, one after the other.
    const [wide, tall] = [
      [0.7, 0.7],
      [0.35, 1.7],
      [1, 1.5],
    ][index % 3] ?? [1, 1];

    return new TetrahedronGeometry(0.035)
      .scale(wide ?? 1, tall ?? 1, 0.5)
      .translate(0, radius * SIGNS, 0);
  });
  const points = around(POINTS, () =>
    new OctahedronGeometry(0.1).scale(1, 2.3, 0.6).translate(0, radius + 0.05, 0),
  );
  const stones = around(POINTS, () =>
    new OctahedronGeometry(0.06).scale(1, 2, 1.3).translate(0, radius + 0.05, 0),
  );
  const silver = [
    new TorusGeometry(radius, tube, 6, 56).toNonIndexed(),
    new TorusGeometry(radius * INNER, tube * 0.55, 5, 56).toNonIndexed(),
    ...signs,
    ...points,
  ];

  return mergeGeometries([
    ...silver.map((shape) => markStone(shape, false)),
    ...stones.map((shape) => markStone(shape, true)),
  ]);
}
