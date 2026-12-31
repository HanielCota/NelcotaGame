import { InstancedMesh, MathUtils, Object3D } from "three";

import { createPaperPaint } from "../paper-look";
import { createFeatherShape } from "../paper-shapes";

/** Two rows of feathers in each wing, in the measures of the model: long ones, and short ones over them. */
const ROWS = [
  { feathers: 8, longest: 1.75, shortest: 0.75, highest: 1.05, lowest: -0.85, width: 0.36, out: 0 },
  { feathers: 6, longest: 0.95, shortest: 0.45, highest: 1.1, lowest: -0.7, width: 0.3, out: 0.05 },
] as const;
const FEATHERS = ROWS.reduce((sum, { feathers }) => sum + feathers, 0) * 2;

/** From the feet of the model, where the wings are born. */
const ROOT = { aside: 0.09, up: 1.42, behind: -0.17 } as const;

/** They go back from the shoulders, in radians. */
const SWEEP = 0.5;
/** Folded, every feather hangs down behind him. */
const FOLDED = -1.35;
const LAYER = 0.03;

export interface WingBeat {
  /** From 0, folded and gone, to 1, wide open. */
  readonly opened: number;
  /** Radians of the beat, up and down. */
  readonly strength: number;
  /** Where the beat is, in radians. */
  readonly moment: number;
  readonly size: number;
}

export interface PaperWings {
  readonly object: InstancedMesh;
  readonly show: (beat: WingBeat) => void;
}

/** The wings that he folds from many sheets. They go inside his body, so they lean with it. */
export function createPaperWings(): PaperWings {
  const object = new InstancedMesh(createFeatherShape(), createPaperPaint(), FEATHERS);
  const each = new Object3D();

  object.frustumCulled = false;
  object.castShadow = true;

  return {
    object,
    show({ opened, strength, moment, size }) {
      let index = 0;

      object.visible = opened > 0.02;

      for (const { feathers, longest, shortest, highest, lowest, width, out } of ROWS) {
        for (let feather = 0; feather < feathers * 2; feather += 1) {
          const side = feather < feathers ? 1 : -1;
          const place = feather % feathers;
          const share = place / (feathers - 1);
          // The points of the wing are late, as the ones of a real one.
          const beat = Math.sin(moment - share * 0.5) * strength;
          const angle =
            MathUtils.lerp(FOLDED, MathUtils.lerp(highest, lowest, share), opened) + beat;
          const length = MathUtils.lerp(longest, shortest, share ** 1.3) * size * opened;

          each.position.set(
            ROOT.aside * side,
            ROOT.up - share * 0.22,
            ROOT.behind - place * LAYER - out,
          );
          each.rotation.set(0, (SWEEP + beat * 0.6) * side, (angle - Math.PI / 2) * side, "YXZ");
          each.scale.set(width * size, Math.max(length, 0.001), 1);
          each.updateMatrix();
          object.setMatrixAt(index, each.matrix);
          index += 1;
        }
      }

      object.instanceMatrix.needsUpdate = object.visible;
    },
  };
}
