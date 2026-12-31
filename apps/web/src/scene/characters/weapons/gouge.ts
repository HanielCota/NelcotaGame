import { isFlat, OX_RIDE, PAGE_FOLD, smoothstep as stepOf } from "@nelcota/game";
import { Group, Matrix4, type Object3D, type Texture, Vector3 } from "three";

import gougeUrl from "../../../../assets/models/characters/weapons/gouge.glb";
import { createInstances } from "../../drawing/instances";
import { loadModel } from "../../drawing/model";
import { createOutlines, THIN_OUTLINE } from "../../drawing/paint/outline";
import { createToonPaint } from "../../drawing/paint/toon";
import { GALLOP, OX_FOLD, ROCKING } from "../../engraving/beasts/ox-look";
import { createPaperBeastMaker, type PaperBeast } from "../../engraving/beasts/paper-beast";
import { createGroundPrint, type GroundPrint } from "../../engraving/page/ground-print";
import { ENGRAVING, loadPaper } from "../../engraving/paper";
import type { Weapons } from "../character";
import type { Pose } from "../pose";
import type { BladeTrail } from "./sword";

const HERE = [new Matrix4()];

const GOUGE_TRAIL: BladeTrail = {
  start: new Vector3(0, 0.42, 0),
  end: new Vector3(0, 1.02, 0),
  colors: [ENGRAVING.blue, ENGRAVING.turquoise, ENGRAVING.paper],
};

/** He is inside the ground from here on, and only the drawing is seen. */
const DIVES_SECONDS = 0.22;

/** The body of a hero is this many times bigger than its model, and the beasts already have their size. */
const BODY_SCALE = 1.4;

const PRINT = { reach: 1.75, width: 2.1, height: 3.15 } as const;

/** What the engraver has in his hand, under his legs and in his place. */
export interface GougeParts {
  /** With the hand at the origin and the blade up. */
  readonly gouge: Group;
  readonly ox: PaperBeast;
  readonly print: GroundPrint;
}

/** Makes the gouge, the ox that he rides and the drawing that he becomes. */
export async function loadGouge(): Promise<() => GougeParts> {
  const [{ geometry, map }, ox, engraver] = await Promise.all([
    loadModel(gougeUrl),
    loadPaper("ox"),
    loadPaper("engraver"),
  ]);
  const drawn = new Group().add(
    createOutlines(geometry, HERE, THIN_OUTLINE),
    createInstances({ geometry, material: createToonPaint({ map }) }, HERE),
  );
  const createOx = createPaperBeastMaker(ox, OX_FOLD);

  return () => ({ gouge: drawn.clone(), ox: createOx(), print: createPrint(engraver) });
}

function createPrint(picture: Texture): GroundPrint {
  return createGroundPrint({ picture, ...PRINT, goes: "head", stepReach: null });
}

/** The ox comes up from the ground with him, and is only paper again when he gets off. */
function gallop({ object, walk }: PaperBeast, { action, actionSeconds }: Pose): void {
  object.visible = action.kind === "oxRide";

  if (object.visible) {
    object.scale.setScalar(1 / BODY_SCALE);
    object.scale.y *= Math.max(stepOf(actionSeconds, 0, OX_RIDE.risesFor), 0.01);
    object.rotation.x = Math.sin(actionSeconds * GALLOP) * ROCKING;
    walk(actionSeconds * GALLOP, 1);
  }
}

/** He goes into the page, slides as a drawing and jumps out of it. */
function fold(figure: Object3D, print: GroundPrint, pose: Pose): void {
  const { actionSeconds: seconds, heading, x, z } = pose;
  const isDrawing = isFlat(pose);

  figure.visible = !isDrawing || seconds < DIVES_SECONDS;
  print.object.visible = isDrawing;

  if (isDrawing) {
    const left = 1 - stepOf(seconds, PAGE_FOLD.flatFor - 0.1, PAGE_FOLD.flatFor);

    print.show({ place: { x, z }, heading, drawn: stepOf(seconds, 0.05, 0.25) * left, seconds });
  }
}

function markOf(body: Object3D, name: string): Object3D {
  const mark = body.getObjectByName(name);

  if (mark === undefined) {
    throw new Error(`The model of the engraver has no "${name}" mark.`);
  }

  return mark;
}

/** The gouge goes in the right hand, and the paper goes with the body. */
export function holdGouge(body: Group, { gouge, ox, print }: GougeParts): Weapons {
  const figure = new Group().add(...body.children);
  const world = new Group().add(print.object);

  markOf(figure, "gougeGrip").add(gouge);
  body.add(figure, ox.object, world);
  // The drawing knows its own place in the world, wherever the body is.
  world.matrixAutoUpdate = false;

  return {
    blades: [{ object: gouge, hand: "right", trail: GOUGE_TRAIL }],
    palm: markOf(figure, "leftPalm"),
    show(pose) {
      gallop(ox, pose);
      fold(figure, print, pose);
      // The body already is where this picture wants it, but its matrix is still the one of the last.
      body.updateMatrix();
      world.matrix.copy(body.matrix).invert();
      world.matrixWorldNeedsUpdate = true;
    },
  };
}
