import type { Action, Ailment, HeroKind } from "@nelcota/game";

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
  /** What a blow of a boss left on them. */
  ailment: Ailment | null;
  /** Seconds since they got it. */
  ailmentSeconds: number;
}
