import type { GroundPoint } from "@nelcota/game";
import type { Mesh, Texture } from "three";
import { mix, rotate, smoothstep, step, texture, uniform, vec2 } from "three/tsl";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { brushNoise, createGlowPaint, past, ring } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { createGroundDisc, discSpot } from "../../eclipse/ground-disc";
import { ENGRAVING } from "../paper";

const HALF_TURN = Math.PI / 2;

/** The line that shows from where a step wakes the drawing, in shares of the whole disc. */
const LINE = 0.022;
const STITCHES = 22;

interface PrintLook {
  readonly picture: Texture;
  /** From the middle to the border of the disc where everything is drawn. */
  readonly reach: number;
  /** The whole picture, in meters. */
  readonly width: number;
  readonly height: number;
  /** Beasts are drawn from the side and run to where their nose points. People go head first. */
  readonly goes: "nose" | "head";
  /** Where people have to step, from the middle. Null for who is not waiting for anybody. */
  readonly stepReach: number | null;
}

export interface PrintMoment {
  readonly place: GroundPoint;
  readonly heading: number;
  /** From 0, only paper, to 1, the whole drawing. */
  readonly drawn: number;
  readonly seconds: number;
}

export interface GroundPrint {
  object: Mesh;
  show: (moment: PrintMoment) => void;
}

/** An engraving printed on the ground, over its hills. The ink appears and goes as if it were wet. */
export function createGroundPrint(look: PrintLook): GroundPrint {
  const { picture, reach, width, height, goes, stepReach } = look;
  const turn = uniform(0);
  const drawn = uniform(0);
  const age = uniform(0);
  const spot = rotate(discSpot, turn);
  const inPicture = spot.mul(vec2(reach / width, reach / height)).add(0.5);
  const isInside = step(0, inPicture.x)
    .mul(step(inPicture.x, 1))
    .mul(step(0, inPicture.y))
    .mul(step(inPicture.y, 1));
  const colors = texture(picture, inPicture);
  const wet = past(drawn.mul(1.5).sub(brushNoise(spot.mul(5))), 0.02);
  const print = colors.a.mul(isInside).mul(wet);
  const around = spot.y.atan(spot.x).div(Math.PI * 2);
  const stitch = past(around.mul(STITCHES).add(age.mul(0.5)).sin().abs(), 0.35);
  const beat = smoothstep(0, 1, age.mul(3).sin().mul(0.5).add(0.5)).mul(0.35).add(0.5);
  const border =
    stepReach === null
      ? drawn.mul(0)
      : ring(spot.length(), drawn.mul(stepReach / reach), drawn.mul(LINE))
          .mul(stitch)
          .mul(beat);
  const { object, lay } = createGroundDisc(
    createGlowPaint({
      colorNode: mix(paint(ENGRAVING.turquoise), colors.rgb, print),
      opacityNode: print.max(border),
    }),
    reach,
  );

  object.renderOrder = DRAW_ORDER.print;

  return {
    object,
    show({ place, heading, drawn: share, seconds }) {
      // The north is up in the disc, and 0 looks to the south.
      turn.value = -heading - (goes === "nose" ? HALF_TURN : 0) - Math.PI;
      drawn.value = share;
      age.value = seconds;
      lay(place);
    },
  };
}
