import { BackSide, type BufferGeometry, InstancedMesh, type Matrix4 } from "three";
import {
  attribute,
  cameraProjectionMatrix,
  float,
  modelViewMatrix,
  normalLocal,
  positionLocal,
  screenSize,
  vec3,
  vec4,
} from "three/tsl";
import { MeshBasicNodeMaterial, type Node } from "three/webgpu";

import { DRAW_ORDER } from "../draw-order";

export const OUTLINE_COLOR = "#3b2618";

/** A line thinner than a pixel of the drawing appears and disappears along the way, as dots. */
const THINNEST_LINE_PIXELS = 1.4;

/** How many meters one pixel of the drawing covers, there where the corner is. */
export function metersPerPixel(): Node<"float"> {
  const metersAway = modelViewMatrix.mul(vec4(positionLocal, 1)).z.negate();
  const pixelsPerMeterAtOne = cameraProjectionMatrix
    .mul(vec4(0, 1, 0, 0))
    .y.mul(screenSize.y)
    .mul(0.5);

  return metersAway.div(pixelsPerMeterAtOne);
}

interface OutlineLook {
  meters: number;
  /** From 0 to 1, how much of the width each corner takes. */
  share?: Node<"float">;
  /** Where the wind takes the shape, so its line goes along. */
  push?: Node<"vec3">;
  /** For a shape that its own paint moves as a whole, such as a wheel. */
  move?: (place: Node<"vec3">) => Node<"vec3">;
}

/** Paint for the bigger copy of a shape that shows only around its edge. */
export function createOutlinePaint({
  meters,
  share = float(1),
  push = vec3(0),
  move = (place) => place,
}: OutlineLook): MeshBasicNodeMaterial {
  // Pushed a little away from the camera, or it would leak where two parts of a shape cross.
  const outline = new MeshBasicNodeMaterial({
    color: OUTLINE_COLOR,
    side: BackSide,
    polygonOffset: true,
    polygonOffsetFactor: 3,
    polygonOffsetUnits: 1500,
  });
  const width = metersPerPixel().mul(THINNEST_LINE_PIXELS).max(meters);

  outline.positionNode = move(positionLocal.add(normalLocal.mul(width).mul(share)).add(push));

  return outline;
}

const COMMON_OUTLINE = createOutlinePaint({ meters: 0.022 });

/** For people. The line of the scenery would hide the small parts of their clothes. */
export const THIN_OUTLINE = createOutlinePaint({ meters: 0.013 });

/** What a model uses to draw its own line: a direction for each corner, and how thick it is there. */
export const OUTLINE_ATTRIBUTE = "_outline";

/** The thin line, for a model that says where it should be thinner. */
export const DRAWN_OUTLINE = createOutlinePaint({
  meters: 0.013,
  share: attribute<"vec4">(OUTLINE_ATTRIBUTE, "vec4").w,
});

/** The same shape, a little bigger and seen from behind, so only its edge appears. */
export function createOutlines(
  shape: BufferGeometry,
  places: Matrix4[],
  paint = COMMON_OUTLINE,
): InstancedMesh {
  const outlines = new InstancedMesh(shape, paint, places.length);

  places.forEach((place, index) => {
    outlines.setMatrixAt(index, place);
  });
  outlines.renderOrder = DRAW_ORDER.outline;

  return outlines;
}
