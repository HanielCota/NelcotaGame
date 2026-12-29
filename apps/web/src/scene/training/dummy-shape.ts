import type { DummyKind } from "@nelcota/game";
import {
  type BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  MathUtils,
  SphereGeometry,
  Vector2,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { WOOD_COLOR } from "../props/wood";

const STRAW = "#e2b34f";
const DARK_STRAW = "#c08d33";
const ROPE = "#8a5a2c";
const SACK = "#ecd9ae";
const INK = "#4a2f1d";

const QUARTER = Math.PI / 2;

/** The body, from the bottom to the neck: how wide it is at each height. */
const BODY = [
  [0.02, 0.42],
  [0.3, 0.45],
  [0.24, 0.62],
  [0.36, 0.86],
  [0.38, 1.05],
  [0.3, 1.26],
  [0.12, 1.4],
  [0.02, 1.42],
] as const;

const CLOTHS: Record<DummyKind, { hat: string; band: string }> = {
  straw: { hat: "#d9a441", band: "#3f7fc4" },
  striker: { hat: "#b5432f", band: "#ffd66b" },
};

function painted(shape: BufferGeometry, code: string): BufferGeometry {
  const { r, g, b } = new Color(code);
  const corners = shape.getAttribute("position").count;

  shape.setAttribute(
    "color",
    new Float32BufferAttribute(Array.from({ length: corners }, () => [r, g, b]).flat(), 3),
  );

  return shape;
}

/** A bunch of straw that opens at its end, along x. */
function createBunch(side: 1 | -1): BufferGeometry {
  return painted(new CylinderGeometry(0.17, 0.09, 0.3, 9), STRAW)
    .rotateZ(-QUARTER * side)
    .translate(0.62 * side, 1.12, 0);
}

function createFace(): BufferGeometry[] {
  const eye = (side: number): BufferGeometry =>
    painted(new SphereGeometry(0.035, 8, 6).scale(1, 1.3, 0.5), INK).translate(
      0.085 * side,
      1.68,
      0.205,
    );
  const mouth = Array.from({ length: 5 }, (_, stitch) => {
    const along = MathUtils.lerp(-0.09, 0.09, stitch / 4);

    return painted(new SphereGeometry(0.018, 6, 5), INK).translate(
      along,
      1.585 + along ** 2 * 3,
      0.213,
    );
  });

  return [eye(1), eye(-1), ...mouth];
}

/** The post, which stays in the ground. */
export function createPost(): BufferGeometry {
  return painted(new CylinderGeometry(0.075, 0.09, 0.6, 9), WOOD_COLOR).translate(0, 0.28, 0);
}

/** What swings with a blow: a body of straw, the head of a sack and a hat. Its foot is at 0. */
export function createBody(kind: DummyKind): BufferGeometry {
  const { hat, band } = CLOTHS[kind];
  const outline = BODY.map(([radius, height]) => new Vector2(radius, height));

  return mergeGeometries([
    painted(new LatheGeometry(outline, 16), STRAW),
    painted(new CylinderGeometry(0.385, 0.385, 0.06, 16), ROPE).translate(0, 1.02, 0),
    painted(new CylinderGeometry(0.275, 0.275, 0.06, 16), ROPE).translate(0, 0.64, 0),
    painted(new CylinderGeometry(0.34, 0.27, 0.12, 16), DARK_STRAW).translate(0, 0.42, 0),
    painted(new SphereGeometry(0.235, 16, 12).scale(1, 1.05, 0.95), SACK).translate(0, 1.63, 0),
    painted(new CylinderGeometry(0.13, 0.17, 0.08, 12), band).translate(0, 1.42, 0),
    painted(new CylinderGeometry(0.4, 0.43, 0.035, 18), hat).translate(0, 1.78, 0),
    painted(new CylinderGeometry(0.215, 0.23, 0.07, 16), band).translate(0, 1.82, 0),
    painted(new ConeGeometry(0.22, 0.26, 16), hat).translate(0, 1.95, 0),
    ...createFace(),
  ]);
}

/** Short arms of who only waits. */
export function createShortArms(): BufferGeometry {
  return mergeGeometries([
    painted(new CylinderGeometry(0.045, 0.045, 1.1, 8), WOOD_COLOR)
      .rotateZ(QUARTER)
      .translate(0, 1.12, 0),
    createBunch(1),
    createBunch(-1),
  ]);
}

/** Two long arms with a heavy sack at each end, for who strikes back. */
export function createLongArms(reach: number): BufferGeometry {
  const sacks = [1, -1].flatMap((side) => [
    painted(new SphereGeometry(0.21, 12, 10).scale(1.15, 1, 1), "#c4452f").translate(
      (reach - 0.24) * side,
      1.02,
      0,
    ),
    painted(new CylinderGeometry(0.1, 0.1, 0.07, 10), ROPE)
      .rotateZ(QUARTER)
      .translate((reach - 0.5) * side, 1.02, 0),
  ]);

  return mergeGeometries([
    painted(new CylinderGeometry(0.05, 0.05, reach * 2 - 0.6, 8), WOOD_COLOR)
      .rotateZ(QUARTER)
      .translate(0, 1.02, 0),
    ...sacks,
  ]);
}
