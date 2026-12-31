import {
  BufferAttribute,
  type BufferGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  ExtrudeGeometry,
  Group,
  Matrix4,
  Shape,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { createInstances } from "../drawing/instances";
import { createOutlines, THIN_OUTLINE } from "../drawing/paint/outline";
import { createToonPaint } from "../drawing/paint/toon";

const FUR = "#33212b";
const FUR_LIGHT = "#5a3a48";
const EAR = "#7c0c2e";
const WING = "#a80f3c";
const EYES = "#ff2a1a";
const FANG = "#fff3dc";

const WING_DEPTH = 0.03;

/** From standing, at 0, to lying down. Between both, the wings are seen from above and from ahead. */
const WING_LEAN = 0.85;

const RIB_RADIUS = 0.013;

/** The arm and the two fingers that hold the skin of a wing, from the body to each tip. */
const RIBS = [
  [
    [0, 0.05],
    [0.17, 0.2],
    [0.4, 0.21],
    [0.61, -0.04],
  ],
  [
    [0.17, 0.2],
    [0.33, 0.08],
    [0.36, -0.14],
  ],
  [
    [0.15, 0.18],
    [0.15, 0.02],
    [0.125, -0.16],
  ],
] as const;

/** How far the wings go up and down, in radians, and how many times in a second. */
const FLAP = 0.75;
const FLAPS_PER_SECOND = 7;

const HERE = [new Matrix4()];

export interface Bat {
  object: Group;
  /** Moves the wings. It looks to +Z. */
  flap: (time: number) => void;
}

function dye(shape: BufferGeometry, code: string): BufferGeometry {
  const plain = shape.index === null ? shape : shape.toNonIndexed();
  const color = new Color(code);
  const { count } = plain.getAttribute("position");
  const colors = new Float32Array(count * 3);

  for (let corner = 0; corner < count; corner += 1) {
    color.toArray(colors, corner * 3);
  }

  return plain.setAttribute("color", new BufferAttribute(colors, 3));
}

/** One round ball of fur with big ears, angry eyes and two fangs. */
function createBody(): BufferGeometry {
  const pairs = [-1, 1].flatMap((side) => [
    dye(
      new ConeGeometry(0.062, 0.18, 5).rotateZ(-side * 0.22).translate(side * 0.085, 0.24, 0),
      FUR,
    ),
    dye(
      new ConeGeometry(0.036, 0.13, 4).rotateZ(-side * 0.22).translate(side * 0.083, 0.23, 0.035),
      EAR,
    ),
    dye(
      new SphereGeometry(0.036, 8, 6)
        .scale(1.25, 0.72, 0.6)
        .rotateZ(side * 0.5)
        .translate(side * 0.062, 0.085, 0.142),
      EYES,
    ),
    dye(
      new ConeGeometry(0.013, 0.045, 4).rotateX(Math.PI).translate(side * 0.036, 0.005, 0.148),
      FANG,
    ),
  ]);

  return mergeGeometries([
    dye(new SphereGeometry(0.155, 14, 10).translate(0, 0.05, 0), FUR),
    dye(new SphereGeometry(0.1, 10, 7).scale(1, 0.5, 1).translate(0, 0.165, 0.02), FUR_LIGHT),
    dye(new ConeGeometry(0.1, 0.13, 7).rotateX(Math.PI).translate(0, -0.12, -0.02), FUR),
    ...pairs,
  ]);
}

/** One wing, from the body to its side, with three scallops at the back. Its border is ahead and up. */
function createWing(side: number): BufferGeometry {
  const ribs = RIBS.map((line) => {
    const way = new CatmullRomCurve3(line.map(([x, y]) => new Vector3(x * side, y, 0)));

    return dye(new TubeGeometry(way, 8, RIB_RADIUS, 5).scale(1, 1, 1.8).rotateX(WING_LEAN), EAR);
  });
  const shape = new Shape();

  shape.moveTo(0, 0.09);
  shape.quadraticCurveTo(0.12 * side, 0.22, 0.28 * side, 0.24);
  shape.quadraticCurveTo(0.5 * side, 0.2, 0.62 * side, -0.06);
  shape.quadraticCurveTo(0.52 * side, 0.02, 0.44 * side, -0.02);
  shape.quadraticCurveTo(0.42 * side, -0.1, 0.36 * side, -0.16);
  shape.quadraticCurveTo(0.3 * side, -0.05, 0.22 * side, -0.06);
  shape.quadraticCurveTo(0.18 * side, -0.14, 0.12 * side, -0.18);
  shape.quadraticCurveTo(0.08 * side, -0.08, 0, -0.08);

  const skin = dye(
    new ExtrudeGeometry(shape, { depth: WING_DEPTH, bevelEnabled: false, curveSegments: 5 })
      .translate(0, 0, -WING_DEPTH / 2)
      .rotateX(WING_LEAN),
    WING,
  );

  return mergeGeometries([skin, ...ribs]);
}

/** Prepares the shape and the paint once, for every bat. */
export function createBatMaker(): () => Bat {
  const material = createToonPaint({ vertexColors: true });
  const body = createBody();
  const wings = { left: createWing(1), right: createWing(-1) };

  function draw(geometry: BufferGeometry): Group {
    return new Group().add(
      createOutlines(geometry, HERE, THIN_OUTLINE),
      createInstances({ geometry, material }, HERE),
    );
  }

  return () => {
    const left = draw(wings.left);
    const right = draw(wings.right);
    const object = new Group().add(draw(body), left, right);

    left.position.x = 0.07;
    right.position.x = -0.07;

    return {
      object,
      flap(time) {
        const angle = Math.sin(time * FLAPS_PER_SECOND * Math.PI * 2) * FLAP + 0.15;

        left.rotation.z = angle;
        right.rotation.z = -angle;
      },
    };
  };
}
