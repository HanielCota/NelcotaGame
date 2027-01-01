import { Group, IcosahedronGeometry, Matrix4 } from "three";

import { createInstances } from "../../../drawing/instances";
import { createOutlines } from "../../../drawing/paint/outline";
import { createToonPaint } from "../../../drawing/paint/toon";
import { placeInFlight, type ThrownNut } from "../thrown-nut";

const RADIUS = 0.42;
const MUD = "#7f9a2b";
const WOBBLE = 22; // in radians per second

const HERE = [new Matrix4()];

/** What the muddy boss spits: the same green of the pool that it leaves. */
export function createMudBallMaker(): () => ThrownNut {
  const geometry = new IcosahedronGeometry(RADIUS, 2);
  const material = createToonPaint({ color: MUD });

  return () => {
    const object = new Group();

    object.add(createOutlines(geometry, HERE), createInstances({ geometry, material }, HERE));

    return {
      object,
      show(flying) {
        const squash = 1 + Math.sin(flying.seconds * WOBBLE) * 0.18;

        placeInFlight(object, flying);
        object.scale.set(squash, 2 - squash, squash);
      },
    };
  };
}
