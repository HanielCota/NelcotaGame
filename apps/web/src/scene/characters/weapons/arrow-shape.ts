import {
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Matrix4,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { createInstances } from "../../drawing/instances";
import { createOutlines, THIN_OUTLINE } from "../../drawing/paint/outline";
import { createToonPaint } from "../../drawing/paint/toon";

const SHAFT_METERS = 0.78;
const TIP_METERS = 0.18;
const TIP_RADIUS = 0.063;
const FEATHER_TURNS = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];

const SHAFT_COLOR = "#7c4630";
const TIP_COLOR = "#8fdcff";

/** They go around the shaft in this order. */
const FEATHER_COLORS = ["#dff6ff", "#f47a1c", "#8fdcff"];

const HERE = [new Matrix4()];

function dye(shape: BufferGeometry, code: string): BufferGeometry {
  const color = new Color(code);
  const { count } = shape.getAttribute("position");
  const colors = new Float32Array(count * 3);

  for (let corner = 0; corner < count; corner += 1) {
    color.toArray(colors, corner * 3);
  }

  return shape.setAttribute("color", new BufferAttribute(colors, 3));
}

/** An arrow that starts at the origin, where the string pushes it, and points to +Z. */
function createArrowShape(): BufferGeometry {
  const quarter = Math.PI / 2;

  return mergeGeometries([
    dye(
      new CylinderGeometry(0.014, 0.014, SHAFT_METERS, 6)
        .rotateX(quarter)
        .translate(0, 0, SHAFT_METERS / 2),
      SHAFT_COLOR,
    ),
    dye(
      new ConeGeometry(TIP_RADIUS, TIP_METERS, 6)
        .rotateX(quarter)
        .translate(0, 0, SHAFT_METERS + TIP_METERS / 2),
      TIP_COLOR,
    ),
    ...FEATHER_COLORS.map((color, index) =>
      dye(
        new BoxGeometry(0.012, 0.075, 0.17)
          .translate(0, 0.045, 0.1)
          .rotateZ(FEATHER_TURNS[index] ?? 0),
        color,
      ),
    ),
  ]);
}

/** Prepares the shape and the paint once, for every arrow. */
export function createArrowMaker(): () => Group {
  const geometry = createArrowShape();
  const material = createToonPaint({ vertexColors: true });

  return () =>
    new Group().add(
      createOutlines(geometry, HERE, THIN_OUTLINE),
      createInstances({ geometry, material }, HERE),
    );
}
