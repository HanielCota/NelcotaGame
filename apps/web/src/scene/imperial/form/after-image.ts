import type { Object3D } from "three";

import { createBodyPieces, WHOLE_SHARE } from "../../eclipse/body-pieces";
import type { StrikeEffect } from "../../strikes/strike-effect";
import { IMPERIAL } from "../imperial-paint";

/** The copy comes apart in this time, and waits whole before it. */
const BREAKS_SECONDS = 0.7;

const TONES = {
  dark: IMPERIAL.amber,
  middle: IMPERIAL.gold,
  pale: IMPERIAL.gold,
  light: IMPERIAL.cream,
};

/** The copy that the enemies go after, where he was when he rolled. */
export function createAfterImage(body: Object3D): StrikeEffect {
  const { pieces, capture, age } = createBodyPieces(body, TONES);
  let steps = 0;

  return {
    object: pieces,
    show({ form }, seconds) {
      const left = form?.image?.steps ?? 0;

      if (left > steps) {
        capture();
        age.value = WHOLE_SHARE;
      }

      steps = left;

      if (left === 0) {
        age.value = Math.min(age.value + seconds / BREAKS_SECONDS, 1);
      }

      pieces.visible = age.value < 1;
    },
  };
}
