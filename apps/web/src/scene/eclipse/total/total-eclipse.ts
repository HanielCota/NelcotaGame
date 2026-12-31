import { beamWay, floorHeightAt, metersBetween, TOTAL_ECLIPSE } from "@nelcota/game";
import { CylinderGeometry, Group, Mesh, type Object3D, Vector3 } from "three";
import { vec3 } from "three/tsl";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { createGlowPaint } from "../../drawing/paint/brush";
import type { StrikeEffect } from "../../strikes/strike-effect";
import { createBeam } from "./beam";
import { createFireLane } from "./fire-lane";
import { createFloatingStones } from "./floating-stones";
import { createHandSun } from "./hand-sun";
import { momentAt } from "./moments";
import { createSilverRings } from "./silver-rings";

const THREAD_RADIUS = 0.028;
/** The palm is raised over the middle of the black sun, which stays closer to the ground. */
const UNDER_THE_PALM = 0.3;

const UP = new Vector3(0, 1, 0);

/** The thin light that goes from the palm to the black sun, and comes back at the end. */
function createThread(): Mesh {
  const thread = new Mesh(
    new CylinderGeometry(THREAD_RADIUS, THREAD_RADIUS, 1, 6),
    createGlowPaint({ colorNode: vec3(1), opacity: 0.95 }),
  );

  thread.renderOrder = DRAW_ORDER.front;
  thread.frustumCulled = false;

  return thread;
}

/**
 * The light of the ultimate. It is born in the open palm, wherever the body takes it: the black sun,
 * the rings and the beam follow it, on the same line as the blow.
 */
export function createTotalEclipse(palm: Object3D): StrikeEffect {
  const sun = createHandSun();
  const rings = createSilverRings();
  const beam = createBeam();
  const lane = createFireLane();
  const stones = createFloatingStones();
  const thread = createThread();
  /** What looks to where she aims, with the black sun at the origin. */
  const axis = new Group().add(rings.object, beam.object);
  const object = new Group().add(axis, sun.object, lane.object, stones.object, thread);
  const hand = new Vector3();
  const middle = new Vector3();
  const along = new Vector3();

  function pullThread(isPulled: boolean): void {
    thread.visible = isPulled;
    along.subVectors(middle, hand);
    thread.position.lerpVectors(hand, middle, 0.5);
    thread.scale.y = Math.max(along.length(), 0.001);
    thread.quaternion.setFromUnitVectors(UP, along.normalize());
  }

  return {
    object,
    show({ x, z, heading, action, actionSeconds }) {
      object.visible = action.kind === "totalEclipse";

      if (!object.visible) {
        return;
      }

      const moment = momentAt(actionSeconds);
      const way = beamWay({ x, z }, heading);

      palm.getWorldPosition(hand);
      middle.set(way.from.x, hand.y - UNDER_THE_PALM, way.from.z);
      axis.position.copy(middle);
      axis.rotation.y = heading;
      stones.object.position.set(x, floorHeightAt({ x, z }), z);

      sun.show(moment, middle);
      rings.show(moment);
      beam.show(moment, metersBetween(way.from, way.to));
      lane.show(moment, way);
      stones.show(moment);
      pullThread(actionSeconds >= TOTAL_ECLIPSE.firesAt);
    },
  };
}
