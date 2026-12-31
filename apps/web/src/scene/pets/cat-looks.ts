import { Vector3 } from "three";

import type { Dye } from "../drawing/shapes/dye";
import type { CatName } from "./chase";

const BLACK = "#37323f";
const DARK = "#241f29";
const WHITE = "#fff8ec";

export interface CatLook {
  readonly coat: Dye;
  readonly face: Dye;
  readonly muzzle: string;
  readonly nose: string;
  readonly insideEars: string;
  readonly eyes: string;
  readonly frontLegs: string;
  readonly paws: string;
  /** From the back up. */
  readonly tail: readonly Vector3[];
}

/** The cats of Gui and Haniel, as in their photos. */
export const CAT_LOOKS: Record<CatName, CatLook> = {
  black: {
    coat: BLACK,
    face: BLACK,
    muzzle: BLACK,
    nose: DARK,
    insideEars: "#6d5560",
    eyes: "#dbe457",
    frontLegs: BLACK,
    paws: BLACK,
    // Short, and folded at the tip.
    tail: [
      new Vector3(0, 0, 0),
      new Vector3(0, 0.13, -0.06),
      new Vector3(0, 0.26, -0.05),
      new Vector3(0, 0.3, -0.12),
      new Vector3(0, 0.23, -0.17),
    ],
  },
  tuxedo: {
    // The belly and the chest are white, and the white goes up behind the neck.
    coat: ({ y, z }) => (y < -0.015 || z > 0.17 ? WHITE : BLACK),
    face: ({ x, y }) => (y < -0.02 || Math.abs(x) < 0.03 ? WHITE : BLACK),
    muzzle: WHITE,
    nose: DARK,
    insideEars: "#e9a6a0",
    eyes: "#f2a51f",
    frontLegs: WHITE,
    paws: WHITE,
    tail: [
      new Vector3(0, 0, 0),
      new Vector3(0, 0.1, -0.12),
      new Vector3(0, 0.27, -0.17),
      new Vector3(0, 0.42, -0.12),
    ],
  },
};
