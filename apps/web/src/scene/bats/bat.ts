import {
  BufferAttribute,
  type BufferGeometry,
  Color,
  ConeGeometry,
  ExtrudeGeometry,
  Group,
  Matrix4,
  Shape,
  SphereGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { createInstances } from "../drawing/instances";
import { createOutlines, THIN_OUTLINE } from "../drawing/paint/outline";
import { createToonPaint } from "../drawing/paint/toon";

const FUR = "#3a2a3c";
const WING = "#b3173f";
const EYES = "#ff3a3a";

const WING_DEPTH = 0.03;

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

function createBody(): BufferGeometry {
  const pairs = [-1, 1].flatMap((side) => [
    dye(
      new ConeGeometry(0.05, 0.15, 5).rotateZ(-side * 0.2).translate(side * 0.07, 0.23, 0.05),
      FUR,
    ),
    dye(new SphereGeometry(0.03, 8, 6).translate(side * 0.055, 0.125, 0.165), EYES),
  ]);

  return mergeGeometries([
    dye(new SphereGeometry(0.11, 12, 9).scale(1, 1, 1.25).translate(0, 0, -0.05), FUR),
    dye(new SphereGeometry(0.115, 12, 9).translate(0, 0.1, 0.07), FUR),
    ...pairs,
  ]);
}

/** The left wing, lying down from the body to +X, with three scallops at the back. */
function createWing(): BufferGeometry {
  const shape = new Shape();

  shape.moveTo(0, 0.09);
  shape.quadraticCurveTo(0.12, 0.22, 0.28, 0.24);
  shape.quadraticCurveTo(0.5, 0.2, 0.62, -0.06);
  shape.quadraticCurveTo(0.52, 0.02, 0.44, -0.02);
  shape.quadraticCurveTo(0.42, -0.1, 0.36, -0.16);
  shape.quadraticCurveTo(0.3, -0.05, 0.22, -0.06);
  shape.quadraticCurveTo(0.18, -0.14, 0.12, -0.18);
  shape.quadraticCurveTo(0.08, -0.08, 0, -0.08);

  return dye(
    new ExtrudeGeometry(shape, { depth: WING_DEPTH, bevelEnabled: false, curveSegments: 5 })
      .translate(0, 0, -WING_DEPTH / 2)
      .rotateX(Math.PI / 2),
    WING,
  );
}

/** Prepares the shape and the paint once, for every bat. */
export function createBatMaker(): () => Bat {
  const material = createToonPaint({ vertexColors: true });
  const body = createBody();
  const wing = createWing();

  function draw(geometry: BufferGeometry): Group {
    return new Group().add(
      createOutlines(geometry, HERE, THIN_OUTLINE),
      createInstances({ geometry, material }, HERE),
    );
  }

  return () => {
    const left = draw(wing);
    const right = draw(wing);
    const object = new Group().add(draw(body), left, right);

    left.position.x = 0.07;
    right.position.x = -0.07;

    return {
      object,
      flap(time) {
        const angle = Math.sin(time * FLAPS_PER_SECOND * Math.PI * 2) * FLAP + 0.15;

        left.rotation.z = angle;
        right.rotation.set(0, Math.PI, 0);
        right.rotation.z = angle;
      },
    };
  };
}
