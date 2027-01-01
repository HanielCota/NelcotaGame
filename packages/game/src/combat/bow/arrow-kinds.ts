/** Everything that flies straight from a hand, as an arrow does. */
export type ArrowKind =
  | "iceArrow"
  | "strongIceArrow"
  | "volleyArrow"
  | "winterArrow"
  | "astralDart"
  | "strongDart"
  | "starCrystal"
  | "spark"
  | "strongSpark"
  | "paperStar"
  | "whiteRay"
  | "leafWave"
  | "seaWave"
  | "floatingBlade";

interface ArrowLook {
  readonly metersPerSecond: number;
  /** How far it goes when nothing stops it. */
  readonly meters: number;
  /** From its way to the skin of who it hits. */
  readonly halfWidth: number;
  readonly damage: number;
  /** It goes through everybody, and hurts each one once. */
  readonly isPiercing: boolean;
}

/** Less damage than the swords for each second, because it comes from where nobody hits back. */
export const ARROWS = {
  iceArrow: { metersPerSecond: 26, meters: 11, halfWidth: 0.35, damage: 9, isPiercing: false },
  strongIceArrow: {
    metersPerSecond: 30,
    meters: 13,
    halfWidth: 0.5,
    damage: 20,
    isPiercing: true,
  },
  volleyArrow: { metersPerSecond: 32, meters: 12, halfWidth: 0.35, damage: 5, isPiercing: false },
  winterArrow: { metersPerSecond: 24, meters: 18, halfWidth: 1.6, damage: 110, isPiercing: true },
  astralDart: { metersPerSecond: 26, meters: 11, halfWidth: 0.3, damage: 14, isPiercing: false },
  /** The third of the combo, which also hurts who is around the one that it hits. */
  strongDart: { metersPerSecond: 28, meters: 12, halfWidth: 0.45, damage: 23, isPiercing: false },
  starCrystal: { metersPerSecond: 24, meters: 14, halfWidth: 0.35, damage: 20, isPiercing: false },
  spark: { metersPerSecond: 22, meters: 11, halfWidth: 0.35, damage: 8, isPiercing: false },
  /** The third of the combo, which sets who it hits on fire. */
  strongSpark: { metersPerSecond: 24, meters: 12, halfWidth: 0.5, damage: 13, isPiercing: false },
  paperStar: { metersPerSecond: 26, meters: 12, halfWidth: 0.35, damage: 3, isPiercing: false },
  whiteRay: { metersPerSecond: 75, meters: 15, halfWidth: 0.35, damage: 18, isPiercing: true },
  /** Leaves one behind the other, as wide as a person. */
  leafWave: { metersPerSecond: 22, meters: 11, halfWidth: 0.9, damage: 7, isPiercing: true },
  seaWave: { metersPerSecond: 24, meters: 14, halfWidth: 1.7, damage: 14, isPiercing: true },
  floatingBlade: { metersPerSecond: 34, meters: 16, halfWidth: 0.5, damage: 14, isPiercing: true },
} as const satisfies Record<ArrowKind, ArrowLook>;
