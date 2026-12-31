import { floorHeightAt } from "@nelcota/game";
import { MathUtils } from "three";
import { uniform } from "three/tsl";

import type { StrikeEffect } from "../../strikes/strike-effect";
import { IMPERIAL } from "../imperial-paint";
import { createLightBall } from "../leaves/extermination-sphere";

const RADIUS = 1.8;
const MIDDLE_HEIGHT = 1.35;
const CHANGE_PER_SECOND = 12;
const SHINE_FADES_PER_SECOND = 4;

/** Nothing gets inside it. It also shines alone for a moment when the leaves stop a shot. */
export function createGoldenShell(): StrikeEffect {
  const age = uniform(0);
  const shine = uniform(0);
  const object = createLightBall({ age, shine }, [IMPERIAL.amber, IMPERIAL.gold]);
  let shown = 0;
  let waited = 0;

  return {
    object,
    show({ x, z, form }, seconds) {
      const wait = form?.deflectWait ?? 0;
      const isGuarding = (form?.guardSteps ?? 0) > 0;
      const hasStopped = wait > waited;

      waited = wait;
      age.value += seconds;
      shine.value = hasStopped ? 1 : Math.max(shine.value - SHINE_FADES_PER_SECOND * seconds, 0);
      shown = MathUtils.damp(
        hasStopped ? 0.8 : shown,
        isGuarding || shine.value > 0.4 ? 1 : 0,
        CHANGE_PER_SECOND,
        seconds,
      );
      object.visible = shown > 0.02;
      object.position.set(x, floorHeightAt({ x, z }) + MIDDLE_HEIGHT, z);
      object.scale.setScalar(RADIUS * shown);
    },
  };
}
