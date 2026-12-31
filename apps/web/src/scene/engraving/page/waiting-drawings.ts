import { DRAWING, type Drawing, type DrawnBeast, smoothstep as stepOf } from "@nelcota/game";
import type { Texture } from "three";

import { createGroundPrint, type GroundPrint } from "./ground-print";

/** What a beast left on the ground, at the moment of the picture. */
export type ShownDrawing = Drawing & { readonly seconds: number };

const LENGTHS: Readonly<Record<DrawnBeast, number>> = { jaguar: 3, ox: 3.2 };

const APPEARS_SECONDS = 0.25;

/** The wind takes it away slowly, so people see that there is little time left. */
const FADES_SECONDS = 1.6;

export interface WaitingDrawing {
  object: GroundPrint["object"];
  show: (drawing: ShownDrawing) => void;
}

/** Makes the drawings of one beast, with a line around the place where a step wakes it. */
export function createWaitingDrawingMaker(
  beast: DrawnBeast,
  picture: Texture,
): () => WaitingDrawing {
  const width = LENGTHS[beast];

  return () => {
    const { object, show } = createGroundPrint({
      picture,
      reach: 1.8,
      width,
      height: (width * 2) / 3,
      goes: "nose",
      stepReach: DRAWING.stepReach,
    });

    return {
      object,
      show({ x, z, heading, seconds }) {
        const { lastsFor } = DRAWING;
        const left = 1 - stepOf(seconds, lastsFor - FADES_SECONDS, lastsFor);

        show({
          place: { x, z },
          heading,
          drawn: stepOf(seconds, 0, APPEARS_SECONDS) * left,
          seconds,
        });
      },
    };
  };
}
