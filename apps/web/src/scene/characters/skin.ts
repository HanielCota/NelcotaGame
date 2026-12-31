import {
  BufferGeometry,
  GreaterDepth,
  MeshStandardMaterial,
  SkinnedMesh,
  type Texture,
} from "three";
import { cameraProjectionMatrix, modelScale, positionView, vec4 } from "three/tsl";
import { type Material, MeshBasicNodeMaterial, type Node } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { DRAWN_OUTLINE, OUTLINE_ATTRIBUTE, THIN_OUTLINE } from "../drawing/paint/outline";
import { createToonPaint } from "../drawing/paint/toon";

/** Clothes are often seen from the side, where the card would mix their colors into a blur. */
const SIDEWAYS_SAMPLES = 8;

/**
 * What hides a body only for less than this hides nothing: the grass, a training dummy, or the arm
 * and the cape of the body itself, which stretches a lot in a strike. A boss is as deep as it is tall.
 */
const DEEP_METERS = 2.2;

/** A flat shape that appears only where a tree or a roof is in front of the body. */
function createHiddenPaint(): MeshBasicNodeMaterial {
  const hidden = new MeshBasicNodeMaterial({
    color: "#f7b7a6",
    depthFunc: GreaterDepth,
    depthWrite: false,
  });
  const deep = modelScale.x.max(1).mul(DEEP_METERS);
  const closer = positionView.length().sub(deep).div(positionView.length());

  // Closer to the camera along the same line of sight, so it stays in the same pixel.
  hidden.vertexNode = cameraProjectionMatrix.mul(vec4(positionView.mul(closer), 1));

  return hidden;
}

const hiddenMaterial = createHiddenPaint();

/** The same body in another paint. The same bones move both, so they never separate. */
function repaint(skin: SkinnedMesh, material: Material): SkinnedMesh {
  const copy = new SkinnedMesh(skin.geometry, material);

  copy.bind(skin.skeleton, skin.bindMatrix);
  copy.frustumCulled = false;

  return copy;
}

/** Every body of the same model has the same outline. */
const outlineShapes = new WeakMap<BufferGeometry, BufferGeometry>();

function outlineOf(shape: BufferGeometry): BufferGeometry | null {
  const known = outlineShapes.get(shape);
  const directions = shape.attributes[OUTLINE_ATTRIBUTE];

  if (known !== undefined) {
    return known;
  }

  if (directions === undefined) {
    return null;
  }

  const outline = new BufferGeometry().copy(shape).setAttribute("normal", directions);

  outlineShapes.set(shape, outline);

  return outline;
}

/** The bigger copy that shows only around the edge of the body. */
function createOutline(skin: SkinnedMesh): SkinnedMesh {
  const shape = outlineOf(skin.geometry);

  if (shape === null) {
    return repaint(skin, THIN_OUTLINE);
  }

  const outline = repaint(skin, DRAWN_OUTLINE);

  outline.geometry = shape;

  return outline;
}

/** The color of a body from its picture, when something in it changes. */
type ColorOf = (picture: Texture) => Node<"vec4">;

/** Gives a body that bends the same paint and the same outline of the scenery. Tells the picture of it. */
export function paintSkin(skin: SkinnedMesh, colorOf?: ColorOf): Texture | null {
  const plain: unknown = skin.material;

  if (!(plain instanceof MeshStandardMaterial)) {
    throw new Error(`The part "${skin.name}" has no paint.`);
  }

  const outline = createOutline(skin);
  const hidden = repaint(skin, hiddenMaterial);

  outline.renderOrder = DRAW_ORDER.outline;
  hidden.renderOrder = DRAW_ORDER.hidden;
  skin.add(outline, hidden);

  if (plain.map !== null) {
    plain.map.anisotropy = SIDEWAYS_SAMPLES;
  }

  const { map } = plain;

  skin.material = createToonPaint(
    colorOf === undefined || map === null ? { map } : { colorNode: colorOf(map) },
  );
  skin.castShadow = true;
  skin.receiveShadow = true;

  // The box around a body is measured only once, and an arm or a sword may leave it later.
  skin.frustumCulled = false;

  return map;
}
