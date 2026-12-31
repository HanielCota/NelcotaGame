import {
  type Action,
  type Ailment,
  type HeroKind,
  isTransformed,
  type Player,
} from "@nelcota/game";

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
  away?: Away;
  /** What the blade of the swordsman of the leaves is now, or null for the others. */
  form?: Player["form"];
  /** What the body of the paper angel is doing by itself, or null for the others. */
  paper?: Player["paper"];
  /** The daggers, the jumps and the supreme form of the runner of the storm, or null for the others. */
  storm?: Player["storm"];
  /** What takes the blows for them, or null. Who only shows themselves has none. */
  barrier?: Player["barrier"];
  /** What a blow of a boss left on them. */
  ailment: Ailment | null;
  /** Seconds since they got it. */
  ailmentSeconds: number;
}

/** Who is stronger than the ground floats over it, in meters. */
const FLOATS_AT = 0.3;

/** Wings go over the walls and the heads of the enemies. */
const FLIES_AT = 1.7;

/** He rises while he calls the ocean of sheets. */
const RISES_TO = 1.1;

function isFlying(paper: Pose["paper"] | undefined): boolean {
  return paper !== undefined && paper !== null && paper.flight !== "grounded";
}

/** If the feet of a body touch nothing. */
export function isFloating({ form, paper }: Pick<Pose, "form" | "paper">): boolean {
  return isFlying(paper) || isTransformed({ form: form ?? null });
}

/** How far over the ground a body wants to be, in meters. */
export function liftOf({ form, paper, action }: Pick<Pose, "form" | "paper" | "action">): number {
  if (isFlying(paper)) {
    return FLIES_AT;
  }

  if (action.kind === "oceanCall") {
    return RISES_TO;
  }

  return isTransformed({ form: form ?? null }) ? FLOATS_AT : 0;
}
