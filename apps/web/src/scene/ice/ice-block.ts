import { smoothstep } from "@nelcota/game";
import { Group } from "three";

import { createCrystals } from "./crystal";
import { createClearIce, createHardIce } from "./ice-paint";

const GROW_SECONDS = 0.12;

/** It shakes a little before it breaks, so nobody is caught close to who wakes up. */
const CRACKING_SECONDS = 0.45;
const CRACKING_TURN = 0.05;

/** How long the ice has been there, and how long it still holds. */
export interface Hold {
  readonly seconds: number;
  readonly left: number;
}

export interface IceBlock {
  object: Group;
  /** Null when nobody is inside it. */
  show: (hold: Hold | null) => void;
}

/** Prepares the shapes and the paints once, for the ice of everybody. */
export function createIceBlockMaker(): () => IceBlock {
  const block = createClearIce(
    createCrystals([
      { radius: 0.78, height: 2.3, foot: 0.92, shoulder: 0.5, sides: 5 },
      { radius: 0.36, height: 1.5, angle: 2.2, away: 0.42, lean: 0.36, sides: 5 },
      { radius: 0.32, height: 1.25, angle: 4.3, away: 0.46, lean: 0.42, sides: 5 },
    ]),
  );
  const feet = createHardIce(
    createCrystals([
      { radius: 0.19, height: 0.85, angle: 0.5, away: 0.66, lean: 0.55 },
      { radius: 0.13, height: 0.5, angle: 1.2, away: 0.72, lean: 0.8 },
      { radius: 0.17, height: 0.72, angle: 2.9, away: 0.68, lean: 0.6 },
      { radius: 0.2, height: 0.9, angle: 5.3, away: 0.66, lean: 0.5 },
      { radius: 0.12, height: 0.5, angle: 6.1, away: 0.74, lean: 0.85 },
    ]),
  );

  return () => {
    const object = new Group().add(feet.clone(), block.clone());

    return {
      object,
      show(hold) {
        object.visible = hold !== null;

        if (hold === null) {
          return;
        }

        const { seconds, left } = hold;

        object.scale.setScalar(0.5 + 0.5 * smoothstep(seconds, 0, GROW_SECONDS));
        object.rotation.z = left < CRACKING_SECONDS ? Math.sin(left * 70) * CRACKING_TURN : 0;
      },
    };
  };
}
