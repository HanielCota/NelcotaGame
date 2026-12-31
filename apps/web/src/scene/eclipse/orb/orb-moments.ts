import {
  type Action,
  CONSTELLATION,
  DART,
  SEAL_CALL,
  smoothstep,
  TOTAL_ECLIPSE,
} from "@nelcota/game";

import type { Pose } from "../../characters/pose";

/** How the black sun of the scepter is at one moment. The shares go from 0 to 1. */
export interface OrbMoment {
  /** How much of the energy is already in it. */
  readonly charge: number;
  /** The age of the light that it lets go. 1 when there is none. */
  readonly burst: number;
  /** How big that light is. */
  readonly strength: number;
}

const AT_REST: OrbMoment = { charge: 0, burst: 1, strength: 0 };

const BURST_SECONDS = 0.32;

/** The two first darts are quick and discreet. */
const DART_STRENGTHS = [0.45, 0.45, 0.85] as const;

/** When each move lets go of what it gathered, in seconds. */
function releaseOf(action: Action): { at: number; strength: number } | null {
  switch (action.kind) {
    case "astralDart":
      return { at: DART.releasesAt, strength: DART_STRENGTHS[action.combo] };
    case "lunarSeal":
      return { at: SEAL_CALL.callsAt, strength: 0.8 };
    case "constellation":
      return { at: CONSTELLATION.startsAt, strength: 0.7 };
    case "umbralStep":
      return { at: 0, strength: 0.8 };
    case "totalEclipse":
      return { at: TOTAL_ECLIPSE.firesAt, strength: 1 };
    default:
      return null;
  }
}

export function orbMomentAt({
  action,
  actionSeconds,
}: Pick<Pose, "action" | "actionSeconds">): OrbMoment {
  const release = releaseOf(action);

  if (release === null) {
    return AT_REST;
  }

  const { at, strength } = release;

  if (actionSeconds < at) {
    return { charge: smoothstep(actionSeconds, 0, at) * strength, burst: 1, strength };
  }

  return { charge: 0, burst: Math.min((actionSeconds - at) / BURST_SECONDS, 1), strength };
}
