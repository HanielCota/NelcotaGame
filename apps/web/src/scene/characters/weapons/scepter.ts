import { STEP_SECONDS, TOTAL_ECLIPSE } from "@nelcota/game";
import { Group, Matrix4, type Object3D, Vector3 } from "three";

import scepterUrl from "../../../../assets/models/characters/scepter.glb";
import { createInstances } from "../../drawing/instances";
import { loadParts, type PaintedPart } from "../../drawing/model";
import { createOutlines, THIN_OUTLINE } from "../../drawing/paint/outline";
import { createToonPaint } from "../../drawing/paint/toon";
import type { Weapons } from "../character";
import type { Pose } from "../pose";
import { Pendulum } from "./pendulum";

const HERE = [new Matrix4()];

/** The ring around the black sun is never level, and turns slowly. */
const RING_TILT = 0.42;
const RING_TURNS_PER_SECOND = 0.22;

/** The three small cashews. How long the chain of each one is, in meters of the model. */
const CHARMS = { hatCharm: 0.1, hipCharm: 0.13, scepterCharm: 0.1 } as const;

/** What the beam blows back, in meters per second, each second. */
const BEAM_WIND = 24;
const FLUTTER = 0.45;

function markOf(body: Object3D, name: string): Object3D {
  const mark = body.getObjectByName(name);

  if (mark === undefined) {
    throw new Error(`The model of the eclipse mage or of her scepter has no "${name}" mark.`);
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

/** Makes scepters with the hand at the origin and the black sun up. */
export async function loadScepter(): Promise<() => Group> {
  const parts = await loadParts(scepterUrl);
  const drawn = new Group().add(...parts.map(drawPart));

  return () => drawn.clone();
}

/** The wind of the beam, which blows from the hand to behind her. */
function windOf({ action, actionSeconds, heading }: Pose, wind: Vector3): Vector3 {
  const { firesAt, implodesAt } = TOTAL_ECLIPSE;
  const isBlowing =
    action.kind === "totalEclipse" && actionSeconds >= firesAt && actionSeconds < implodesAt;
  const strength = isBlowing
    ? BEAM_WIND * (1 + FLUTTER * Math.sin(actionSeconds / STEP_SECONDS / 2))
    : 0;

  return wind.set(-Math.sin(heading) * strength, strength / 4, -Math.cos(heading) * strength);
}

/** The scepter goes in the right hand. The three cashews swing after everything that moved. */
export function holdScepter(body: Object3D, scepter: Group): Weapons {
  const ring = markOf(scepter, "ring");
  const wind = new Vector3();

  const charms = [
    new Pendulum(markOf(body, "hatCharm"), CHARMS.hatCharm),
    new Pendulum(markOf(body, "hipCharm"), CHARMS.hipCharm),
    new Pendulum(markOf(scepter, "charm"), CHARMS.scepterCharm),
  ];

  markOf(body, "scepterGrip").add(scepter);
  ring.rotation.set(RING_TILT, 0, 0, "XYZ");

  return {
    blades: [],
    palm: markOf(body, "leftPalm"),
    orb: ring,
    show(pose, seconds) {
      ring.rotateY(RING_TURNS_PER_SECOND * Math.PI * 2 * seconds);
      windOf(pose, wind);

      for (const charm of charms) {
        charm.swing(wind, seconds);
      }
    },
  };
}
