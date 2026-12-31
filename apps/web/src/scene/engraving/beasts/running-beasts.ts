import {
  type Beast,
  floorHeightAt,
  type GroundPoint,
  JAGUAR,
  OX,
  pointAhead,
  smoothstep as stepOf,
} from "@nelcota/game";
import type { Texture } from "three";

import { bodyMetersOf, isBoss } from "../../enemies/enemy-looks";
import type { ShownEnemy } from "../../enemies/stance";
import { GALLOP, OX_FOLD, ROCKING } from "./ox-look";
import { createPaperBeastMaker, type Fold, type PaperBeast } from "./paper-beast";

/** A beast of paper that runs by itself, at the moment of the picture. */
export type ShownBeast = Beast & { readonly seconds: number };

const JAGUAR_FOLD: Fold = {
  meters: 3.3,
  halfWidth: 0.42,
  back: [
    0.5, 0.55, 0.6, 0.64, 0.7, 0.73, 0.75, 0.75, 0.74, 0.74, 0.73, 0.73, 0.77, 0.78, 0.84, 0.81,
    0.79, 0.73, 0.5,
  ],
};

/** It gets up from the page and falls back to it in this time. */
const UNFOLDS_SECONDS = 0.12;

/** How high the leap goes, and how much it looks up at its start and down at its end. */
const LEAP_METERS = 1.7;
const LEAP_LEAN = 0.6;

/** Over a fruit it stands with the paws on it. On a boss it hangs from the side, in radians. */
const PINS = { lean: 0.35, highShare: 0.42, insideShare: 1 } as const;
const HANGS = { lean: -0.4, highShare: 0.45, insideShare: 0.6 } as const;
const BITE_LEAN = 0.3;

export interface RunningBeast {
  object: PaperBeast["object"];
  show: (beast: ShownBeast, prey: ShownEnemy | undefined) => void;
}

/** How whole it is: it grows from the page, and is only a drawing again at the end. */
function heightOf(seconds: number, endsAt: number): number {
  const up = stepOf(seconds, 0, UNFOLDS_SECONDS);
  const down = stepOf(seconds, endsAt - UNFOLDS_SECONDS, endsAt);

  return Math.max(up * (1 - down), 0.01);
}

/** Before the one that it holds, and not inside it. */
function placeOnPrey(beast: ShownBeast, prey: ShownEnemy): GroundPoint & { y: number } {
  const { radius, height } = bodyMetersOf(prey.kind);
  const { highShare, insideShare } = isBoss(prey.kind) ? HANGS : PINS;
  const { x, z } = pointAhead(
    beast,
    beast.heading,
    -(radius * insideShare + JAGUAR_FOLD.meters * 0.22),
  );

  return { x, y: prey.height + height * highShare, z };
}

/** The jaguar leaps in a curve, and stays with the teeth on who it caught. */
export function createJaguarMaker(picture: Texture): () => RunningBeast {
  const createBeast = createPaperBeastMaker(picture, JAGUAR_FOLD);

  return () => {
    const { object, walk } = createBeast();

    return {
      object,
      show(beast, prey) {
        const { x, z, heading, seconds } = beast;
        const { landsAt, holdsFor, secondsPerBite } = JAGUAR;
        const share = Math.min(seconds / landsAt, 1);
        const since = Math.max(seconds - landsAt, 0);

        object.rotation.y = heading;
        object.scale.y = heightOf(seconds, landsAt + holdsFor);

        if (share < 1 || prey === undefined) {
          const high = 4 * LEAP_METERS * share * (1 - share);

          object.position.set(x, floorHeightAt({ x, z }) + high, z);
          object.rotation.x = LEAP_LEAN * (2 * share - 1) * Number(share < 1);
          walk(share * Math.PI, 1);

          return;
        }

        const place = placeOnPrey(beast, prey);
        const bite = Math.max(Math.sin((since / secondsPerBite) * Math.PI * 2), 0);
        const { lean } = isBoss(prey.kind) ? HANGS : PINS;

        object.position.set(place.x, floorHeightAt(place) + place.y, place.z);
        object.rotation.x = lean + bite * BITE_LEAN;
        walk(since * GALLOP, 0.35);
      },
    };
  };
}

/** The ox that rises from a drawing, with nobody on its back. */
export function createOxMaker(picture: Texture): () => RunningBeast {
  const createBeast = createPaperBeastMaker(picture, OX_FOLD);

  return () => {
    const { object, walk } = createBeast();

    return {
      object,
      show({ x, z, heading, seconds }) {
        object.position.set(x, floorHeightAt({ x, z }), z);
        object.rotation.y = heading;
        object.rotation.x = Math.sin(seconds * GALLOP) * ROCKING;
        object.scale.y = heightOf(seconds, OX.meters / OX.metersPerSecond);
        walk(seconds * GALLOP, 1);
      },
    };
  };
}
