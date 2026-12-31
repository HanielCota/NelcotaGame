import { UMBRAL_STEP } from "@nelcota/game";
import { Group, type Object3D } from "three";

import type { Pose } from "../characters/pose";
import type { StrikeEffect } from "../strikes/strike-effect";
import { createBodyPieces } from "./body-pieces";
import { ECLIPSE } from "./eclipse-paint";

/** When each shadow is left, in seconds. The first one is where she was. */
const LEFT_AT = [0, UMBRAL_STEP.slidesFor * 0.42] as const;
const LASTS = 0.6;

const TONES = {
  dark: ECLIPSE.deep,
  middle: ECLIPSE.violet,
  pale: ECLIPSE.pale,
  light: ECLIPSE.light,
};

/** The violet shadows that the step leaves behind, which break into pieces. They hurt nobody. */
export function createUmbralShadows(body: Object3D): StrikeEffect {
  const shadows = LEFT_AT.map((leavesAt) => ({ leavesAt, ...createBodyPieces(body, TONES) }));
  const object = new Group().add(...shadows.map(({ pieces }) => pieces));
  let before = Infinity;

  return {
    object,
    show({ action, actionSeconds }: Pose, seconds) {
      const now = action.kind === "umbralStep" ? actionSeconds : Infinity;
      // Another step, and not the same one a little later.
      const last = now < before ? -1 : before;

      for (const shadow of shadows) {
        const { leavesAt, pieces, age } = shadow;

        age.value = Math.min(age.value + seconds / LASTS, 1);

        if (now !== Infinity && last < leavesAt && now >= leavesAt) {
          shadow.capture();
          age.value = 0;
        }

        pieces.visible = age.value < 1;
      }

      before = now;
    },
  };
}
