import { ARROWS } from "@nelcota/game";

import { SPARK_LOOKS } from "../bonfire/spark-shot";
import { FLAME_LOOKS } from "../eclipse/abyss/flame-shot";
import { DART_LOOKS } from "../eclipse/dart/dart-shot";
import { FALCON_LOOKS } from "../engraving/beasts/paper-falcon";
import { LEAF_SHOT_LOOKS } from "../imperial/blades/leaf-shots";
import { ARROW_LOOKS, type DrawnArrow, type ShownArrow } from "./ice-arrow";

const LOOKS = {
  ...ARROW_LOOKS,
  ...DART_LOOKS,
  ...FLAME_LOOKS,
  ...SPARK_LOOKS,
  ...FALCON_LOOKS,
  ...LEAF_SHOT_LOOKS,
};

export interface ArrowEchoes {
  /** The arrows in the air, and the ones that stopped so recently that their tail is still there. */
  follow: (arrows: readonly ShownArrow[], seconds: number) => readonly DrawnArrow[];
}

function hasTail({ kind, stoppedSeconds }: DrawnArrow): boolean {
  const reached = (stoppedSeconds ?? 0) * ARROWS[kind].metersPerSecond;

  return reached < LOOKS[kind].tail.meters;
}

/** An arrow is gone in the instant when it hits. The cold behind it still has to get there. */
export function createArrowEchoes(): ArrowEchoes {
  let drawn: readonly DrawnArrow[] = [];

  return {
    follow(arrows, seconds) {
      const flying = new Set(arrows.map(({ id }) => id));
      const stopped = drawn
        .filter(({ id }) => !flying.has(id))
        .map((arrow) => ({ ...arrow, stoppedSeconds: (arrow.stoppedSeconds ?? 0) + seconds }))
        .filter(hasTail);

      drawn = [...arrows.map((arrow) => ({ ...arrow, stoppedSeconds: null })), ...stopped];

      return drawn;
    },
  };
}
