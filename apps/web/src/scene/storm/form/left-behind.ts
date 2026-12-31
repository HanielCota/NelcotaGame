import type { Object3D } from "three";

import { createBodyPieces, WHOLE_SHARE } from "../../eclipse/body-pieces";
import type { StrikeEffect } from "../../strikes/strike-effect";
import { STORM } from "../storm-paint";

const BREAKS_SECONDS = 0.55;

const TONES = {
  dark: STORM.amber,
  middle: STORM.gold,
  pale: STORM.gold,
  light: STORM.cream,
};

/** His shape in golden light, where he was when he jumped. */
export function createLeftBehind(body: Object3D): StrikeEffect {
  const { pieces, capture, age } = createBodyPieces(body, TONES);
  let known: object | null = null;

  return {
    object: pieces,
    show({ action }, seconds) {
      const from = action.kind === "markJump" || action.kind === "stormReturn" ? action.from : null;

      age.value = Math.min(age.value + seconds / BREAKS_SECONDS, 1);

      if (from !== null && known === null) {
        capture();
        age.value = WHOLE_SHARE;
      }

      known = from;
      pieces.visible = age.value < 1;
    },
  };
}
