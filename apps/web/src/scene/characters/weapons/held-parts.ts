import { Group, Matrix4, type Object3D } from "three";

import { createInstances } from "../../drawing/instances";
import { loadParts, type PaintedPart } from "../../drawing/model";
import { createOutlines, THIN_OUTLINE } from "../../drawing/paint/outline";
import { createToonPaint } from "../../drawing/paint/toon";

const HERE = [new Matrix4()];

/** A place inside a model, or a part of it, by its name. */
export function markOf(model: Object3D, name: string): Object3D {
  const mark = model.getObjectByName(name);

  if (mark === undefined) {
    throw new Error(`The model of a mage or of what she holds has no "${name}" mark.`);
  }

  return mark;
}

function drawPart({ name, geometry, map, position }: PaintedPart): Group {
  const part = new Group().add(
    createOutlines(geometry, HERE, THIN_OUTLINE),
    createInstances({ geometry, material: createToonPaint({ map }) }, HERE),
  );

  part.name = name;
  part.position.copy(position);

  return part;
}

/** Makes copies of something held, with the hand at the origin and each part with its own name. */
export async function loadHeld(url: string): Promise<() => Group> {
  const parts = await loadParts(url);
  const drawn = new Group().add(...parts.map(drawPart));

  return () => drawn.clone();
}
