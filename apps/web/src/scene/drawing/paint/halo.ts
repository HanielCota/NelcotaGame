import {
  AlwaysStencilFunc,
  BackSide,
  BufferGeometry,
  DoubleSide,
  Mesh,
  NotEqualStencilFunc,
  type Object3D,
  ReplaceStencilOp,
  SkinnedMesh,
} from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { modelScale, normalLocal, positionLocal } from "three/tsl";
import { type Material, MeshBasicNodeMaterial, type Node } from "three/webgpu";

import { DRAW_ORDER } from "../draw-order";
import { metersPerPixel } from "./outline";

/** The dark line of a body, which grows with it. */
const DARK_METERS = 0.013;

/** The light line has the same width around a small body and around a boss. */
const LIGHT_METERS = 0.02;
const THINNEST_LIGHT_PIXELS = 2;

/** Bright around who an attack reaches, and gray like the cursor around who it does not. */
const NEAR_COLOR = "#fffaf0";
const FAR_COLOR = "#8f8583";

const BODY_SIGN = 1;

function grown(meters: Node<"float"> | number): Node<"vec3"> {
  return positionLocal.add(normalLocal.mul(meters));
}

/** Paints nothing. It only writes down where the body and its dark line are. */
function createMask(): MeshBasicNodeMaterial {
  const mask = new MeshBasicNodeMaterial({
    side: DoubleSide,
    colorWrite: false,
    depthWrite: false,
    depthTest: false,
    stencilWrite: true,
    stencilRef: BODY_SIGN,
    stencilFunc: AlwaysStencilFunc,
    stencilZPass: ReplaceStencilOp,
  });

  mask.positionNode = grown(DARK_METERS);

  return mask;
}

/** A bigger copy of the body, which appears only out of the mask. */
function createLight(): MeshBasicNodeMaterial {
  const light = new MeshBasicNodeMaterial({
    color: NEAR_COLOR,
    side: BackSide,
    depthWrite: false,
    stencilWrite: true,
    stencilRef: BODY_SIGN,
    stencilFunc: NotEqualStencilFunc,
  });
  const width = metersPerPixel().mul(THINNEST_LIGHT_PIXELS).max(LIGHT_METERS);

  light.positionNode = grown(width.div(modelScale.x).add(DARK_METERS));

  return light;
}

const MASK = createMask();
const LIGHT = createLight();

function isOutline(part: Object3D): part is Mesh {
  return part instanceof Mesh && part.renderOrder === DRAW_ORDER.outline;
}

/** Many bodies wear the same shape. */
const closedShapes = new WeakMap<BufferGeometry, BufferGeometry>();

/** With one direction for each corner, a hat or a crown grows whole instead of opening at its edges. */
function closeEdges(outline: Mesh): BufferGeometry {
  const { geometry } = outline;

  // The bodies that bend were modeled with round edges.
  if (outline instanceof SkinnedMesh) {
    return geometry;
  }

  const known = closedShapes.get(geometry);

  if (known !== undefined) {
    return known;
  }

  const bare = new BufferGeometry().setIndex(geometry.index);

  bare.setAttribute("position", geometry.getAttribute("position"));

  const closed = mergeVertices(bare);

  closed.computeVertexNormals();
  closedShapes.set(geometry, closed);

  return closed;
}

/** One color for every line, because the mouse points at one body at a time. */
export function colorHalos(isInReach: boolean): void {
  LIGHT.color.set(isInReach ? NEAR_COLOR : FAR_COLOR);
}

/** The same shape in the same place, in another paint. */
function repaint(outline: Mesh, shape: BufferGeometry, material: Material, order: number): Mesh {
  const copy = outline.clone();

  copy.geometry = shape;
  copy.material = material;
  copy.renderOrder = order;
  outline.parent?.add(copy);

  return copy;
}

/**
 * A light line around the dark one of a body, with everything that it wears. It starts visible, so its
 * paint is prepared with the rest of the scene.
 */
export function createHalo(body: Object3D): (isShown: boolean) => void {
  const outlines: Mesh[] = [];

  body.traverse((part) => {
    if (isOutline(part)) {
      outlines.push(part);
    }
  });

  const copies = outlines.flatMap((outline) => {
    const shape = closeEdges(outline);

    return [
      repaint(outline, shape, MASK, DRAW_ORDER.mask),
      repaint(outline, shape, LIGHT, DRAW_ORDER.halo),
    ];
  });

  return (isShown) => {
    for (const copy of copies) {
      copy.visible = isShown;
    }
  };
}
