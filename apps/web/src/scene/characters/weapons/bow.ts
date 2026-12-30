import { CylinderGeometry, Matrix4, Mesh, MeshBasicMaterial, type Object3D, Vector3 } from "three";

import bowUrl from "../../../../assets/models/characters/bow.glb";
import { createInstances } from "../../drawing/instances";
import { loadModel } from "../../drawing/model";
import { createOutlines, THIN_OUTLINE } from "../../drawing/paint/outline";
import { createToonPaint } from "../../drawing/paint/toon";
import { createArrowMaker } from "./arrow-shape";

const STRING_RADIUS = 0.009;
const STRING_COLOR = "#fff3d6";
const UP = new Vector3(0, 1, 0);

const HERE = [new Matrix4()];

/** A mark inside a model. */
function findMark(body: Object3D, name: string): Object3D {
  const mark = body.getObjectByName(name);

  if (mark === undefined) {
    throw new Error(`The model of the hunter or of the bow has no "${name}" mark.`);
  }

  return mark;
}

const along = new Vector3();

function stretch(thread: Mesh, from: Vector3, to: Vector3): void {
  along.subVectors(to, from);
  thread.position.lerpVectors(from, to, 0.5);
  thread.scale.y = along.length();
  thread.quaternion.setFromUnitVectors(UP, along.normalize());
}

/** Puts a bow in a hand, with its string and the arrow that waits in it. */
export type HoldBow = (body: Object3D) => { show: () => void };

/**
 * The animation of the body moves the mark of the arrow, which is also the middle of the string. It
 * has no size while there is no arrow.
 */
export async function loadBow(): Promise<HoldBow> {
  const { geometry, map, root } = await loadModel(bowUrl);
  const material = createToonPaint({ map });
  const top = findMark(root, "stringTop").position;
  const bottom = findMark(root, "stringBottom").position;
  const threadShape = new CylinderGeometry(STRING_RADIUS, STRING_RADIUS, 1, 5);
  const threadPaint = new MeshBasicMaterial({ color: STRING_COLOR });
  const createArrow = createArrowMaker();

  return (body) => {
    const grip = findMark(body, "bowGrip");
    const arrow = findMark(body, "arrow");
    const upper = new Mesh(threadShape, threadPaint);
    const lower = new Mesh(threadShape, threadPaint);

    grip.add(
      createOutlines(geometry, HERE, THIN_OUTLINE),
      createInstances({ geometry, material }, HERE),
      upper,
      lower,
    );
    arrow.add(createArrow());

    return {
      show() {
        stretch(upper, top, arrow.position);
        stretch(lower, arrow.position, bottom);
      },
    };
  };
}
