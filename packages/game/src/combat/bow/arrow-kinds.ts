export type ArrowKind = "iceArrow" | "strongIceArrow" | "volleyArrow" | "winterArrow";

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
  iceArrow: { metersPerSecond: 26, meters: 11, halfWidth: 0.35, damage: 7, isPiercing: false },
  strongIceArrow: {
    metersPerSecond: 30,
    meters: 13,
    halfWidth: 0.5,
    damage: 16,
    isPiercing: true,
  },
  volleyArrow: { metersPerSecond: 32, meters: 12, halfWidth: 0.35, damage: 4, isPiercing: false },
  winterArrow: { metersPerSecond: 24, meters: 18, halfWidth: 1.6, damage: 90, isPiercing: true },
} as const satisfies Record<ArrowKind, ArrowLook>;
