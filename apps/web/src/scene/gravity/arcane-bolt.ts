import { type ArrowKind, ARROWS } from "@nelcota/game";
import { Group, PlaneGeometry, Vector3 } from "three";
import { uniform } from "three/tsl";

import { createTail } from "../eclipse/dart/dart-shot";
import { flownWay } from "../eclipse/orb/flown-way";
import { leadLeft } from "../eclipse/orb/orb-births";
import type { SpellDrawing } from "../eclipse/orb/spell-flights";
import type { DrawnArrow } from "../ice/ice-arrow";
import { FACING_CAMERA } from "../view/camera";
import { createBlackHole } from "./black-hole";

/** What the wand throws, and what the barrier gives back. */
export type BoltKind = Extract<ArrowKind, "arcaneBolt" | "strongArcaneBolt" | "mirrorBolt">;

interface BoltLook {
  /** From the middle to the end of the drawing, in meters. */
  reach: number;
  /** The light behind it, in meters. */
  tail: { meters: number; width: number };
}

export const BOLT_LOOKS: Record<BoltKind, BoltLook> = {
  arcaneBolt: { reach: 0.46, tail: { meters: 2, width: 0.44 } },
  strongArcaneBolt: { reach: 0.86, tail: { meters: 3.4, width: 0.86 } },
  mirrorBolt: { reach: 0.7, tail: { meters: 4, width: 0.7 } },
};

export function isBolt(arrow: DrawnArrow): arrow is DrawnArrow & { kind: BoltKind } {
  return Object.hasOwn(BOLT_LOOKS, arrow.kind);
}

/** Prepares what every spell shares: each one is a small black hole that pulls its own light. */
export function createArcaneBoltMaker(): () => SpellDrawing<BoltKind> {
  const tailShape = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5);

  return () => {
    const age = uniform(0);
    const hole = createBlackHole();
    const tail = createTail(tailShape, age);
    const object = new Group().add(tail, hole.object);
    const way = new Vector3();

    object.rotation.order = "YXZ"; // it looks to its way, and then up or down

    return {
      object,
      show(spell) {
        const { arrow, birth, place } = spell;
        const { kind, heading, seconds, stoppedSeconds } = arrow;
        const { reach, tail: line } = BOLT_LOOKS[kind];
        const flown = flownWay(spell, line.meters, way).length();
        const lost = (stoppedSeconds ?? 0) * ARROWS[kind].metersPerSecond;

        age.value = seconds;
        hole.age.value = seconds * 6;
        hole.resize(stoppedSeconds === null ? reach : 0);
        tail.scale.set(line.width, 1, Math.max(flown - lost, 0.001));
        object.position.copy(place).addScaledVector(birth.lead, leadLeft(seconds - birth.bornAt));
        object.rotation.y = flown > 0 ? Math.atan2(way.x, way.z) : heading;
        object.rotation.x = -Math.atan2(way.y, Math.hypot(way.x, way.z));
        hole.object.quaternion.copy(object.quaternion).invert().multiply(FACING_CAMERA);
      },
    };
  };
}
