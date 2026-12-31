import { ASCENSION, floorHeightAt, isAscended, STEP_SECONDS } from "@nelcota/game";
import { Group, MathUtils, Vector3 } from "three";

import type { Pose } from "../../characters/pose";
import { Echoes } from "../../imperial/blades/lasting";
import type { StrikeEffect } from "../../strikes/strike-effect";
import { createStormBlast } from "../blasts/storm-blast";
import { createBolt } from "../bolt";

const ARCS = 6;
const CHANGES_PER_SECOND = 11;
const CHANGE_PER_SECOND = 7;
const BLINKS_FROM_SECONDS = 3;

/** How much of the supreme form is seen: it opens in the gesture, and blinks before it ends. */
export function auraShareOf({ action, actionSeconds, storm }: Pose): number {
  if (action.kind === "fallen") {
    return 0;
  }

  if (action.kind === "ascension") {
    return MathUtils.smoothstep(actionSeconds, 0.1, ASCENSION.opensAt);
  }

  const left = (storm?.ascendedSteps ?? 0) * STEP_SECONDS;

  if (left === 0) {
    return 0;
  }

  return left < BLINKS_FROM_SECONDS && (left * 2) % 1 < 0.4 ? 0.45 : 1;
}

/** The lightning that falls on him when the supreme form opens. */
const CALL = { tall: 11, fades: 0.45, width: 0.5, spread: 0.9 } as const;
const OPENING = { reach: 4.5, height: 3.6, seconds: 0.9, rays: 9 } as const;

/** Lightning that runs over his body in the supreme form. */
export function createThunderAura(): StrikeEffect {
  const arcs = Array.from({ length: ARCS }, () => createBolt({ width: 0.075, spread: 0.3 }));
  const call = createBolt(CALL);
  const opening = new Echoes(() => createStormBlast(OPENING), 1);
  const from = new Vector3();
  const to = new Vector3();
  let age = 0;
  let share = 0;
  let called = 0;
  let wasAscended = true;

  /** Once, in the moment when he turns into it. */
  function open(pose: Pose, seconds: number): void {
    const isNow = isAscended({ storm: pose.storm ?? null });

    if (isNow && !wasAscended) {
      const ground = floorHeightAt(pose);

      called = 1;
      opening.start({ from: pose, to: pose });
      call.stretch(
        from.set(pose.x + 1.2, ground + CALL.tall, pose.z),
        to.set(pose.x, ground + 0.6, pose.z),
      );
    }

    wasAscended = isNow;
    call.show(called, seconds);
    called = Math.max(called - seconds / CALL.fades, 0);
    opening.show(seconds);
  }

  return {
    object: new Group().add(...arcs.map(({ object }) => object), call.object, opening.object),
    show(pose, seconds) {
      const { x, z } = pose;
      const ground = floorHeightAt(pose);

      open(pose, seconds);
      age += seconds;
      share = MathUtils.damp(share, auraShareOf(pose), CHANGE_PER_SECOND, seconds);

      const moment = Math.floor(age * CHANGES_PER_SECOND);

      // Each one goes from one place of the body to another, and takes a new one many times.
      for (const [index, arc] of arcs.entries()) {
        const turn = (moment + index * 5) * 2.39996;
        const low = ground + 0.25 + ((moment * 0.618 + index * 0.31) % 1) * 1.1;

        from.set(x + Math.sin(turn) * 0.42, low, z + Math.cos(turn) * 0.42);
        to.set(x + Math.sin(turn + 1.7) * 0.5, low + 0.55, z + Math.cos(turn + 1.7) * 0.5);
        arc.stretch(from, to);
        arc.show((moment + index) % 3 === 0 ? 0 : share, seconds);
      }
    },
  };
}
