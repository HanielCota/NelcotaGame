import type { SwirlLook } from "../../imperial/leaves/leaf-swirl";
import { PAPER } from "../paper-look";
import { createLooseSheet } from "../paper-shapes";

/** The sheets that turn around something, in place of the petals. */
export const LOOSE_SHEETS: SwirlLook = {
  createPiece: createLooseSheet,
  size: 1.25,
  tones: { dark: PAPER.cream, middle: PAPER.white, light: PAPER.white },
};
