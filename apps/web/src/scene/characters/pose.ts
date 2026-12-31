import type { Action, Ailment, HeroKind, Player } from "@nelcota/game";

/** What left a body for a moment and flies around, so nobody sees it in two places. */
export interface Away {
  axe: boolean;
  bats: boolean;
}

/** Where somebody is and what they are doing now, between two steps of the match. */
export interface Pose {
  hero: HeroKind;
  x: number;
  z: number;
  /** 0 looks to the south and a quarter of a turn looks to the east. */
  heading: number;
  /** Meters per second. */
  speed: number;
  action: Action;
  /** Seconds since the action started. */
  actionSeconds: number;
  /** The night that gives health back, or null. Who only shows themselves has none. */
  night?: Player["night"];
  /** The barrier that catches what is thrown, or null. */
  mirror?: Player["mirror"];
  away?: Away;
  /** What the blade of the swordsman of the leaves is now, or null for the others. */
  form?: Player["form"];
  /** The daggers, the jumps and the supreme form of the runner of the storm, or null for the others. */
  storm?: Player["storm"];
  /** What takes the blows for them, or null. Who only shows themselves has none. */
  barrier?: Player["barrier"];
  /** What a blow of a boss left on them. */
  ailment: Ailment | null;
  /** Seconds since they got it. */
  ailmentSeconds: number;
}
