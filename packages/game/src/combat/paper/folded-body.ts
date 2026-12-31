import type { GroundPoint } from "../../geometry/shapes";

/** On his feet, with the wings open, or going back to where he can stand. */
export const FLIGHTS = ["grounded", "flying", "landing"] as const;

/** Everything that only the paper angel has to remember. */
export interface PaperBody {
  readonly flight: (typeof FLIGHTS)[number];
  /** The last place where he could stand. */
  readonly floor: GroundPoint;
  /** All the health that the blows took from him, which the cure does not give back. */
  readonly torn: number;
  /** Steps until his body may dissolve again instead of falling. */
  readonly rebuildWait: number;
  /** Steps in which his own ocean holds him in the air for nothing. */
  readonly oceanSteps: number;
}

export function foldBody({ x, z }: GroundPoint): PaperBody {
  return { flight: "grounded", floor: { x, z }, torn: 0, rebuildWait: 0, oceanSteps: 0 };
}
