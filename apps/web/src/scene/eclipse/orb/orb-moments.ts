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

/** What a move does with the energy, in seconds. */
interface Release {
  /** Each time that something leaves the sphere. */
  readonly at: readonly number[];
  readonly strength: number;
  /** For how long the energy goes on after the last one. */
  readonly holdsUntil?: number;
}

const FLAMES_AT = Array.from(
  { length: CONSTELLATION.crystals },
  (_, crystal) => CONSTELLATION.startsAt + crystal * CONSTELLATION.secondsPerCrystal,
);

function releaseOf(action: Action): Release | null {
  switch (action.kind) {
    case "astralDart":
      return { at: [DART.releasesAt], strength: DART_STRENGTHS[action.combo] };
    case "lunarSeal":
      return { at: [SEAL_CALL.callsAt], strength: 0.8 };
    case "constellation":
      return { at: FLAMES_AT, strength: 0.9 };
    case "umbralStep":
      return { at: [0], strength: 0.8 };
    case "totalEclipse": {
      // The beam leaves the open hand, and the scepter in the ground feeds it.
      const { firesAt, implodesAt } = TOTAL_ECLIPSE;

      return { at: [firesAt], strength: 1, holdsUntil: implodesAt };
    }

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

  const { at, strength, holdsUntil = 0 } = release;
  const [first = 0] = at;
  const last = at.findLast((time) => time <= actionSeconds);

  if (last === undefined) {
    return { charge: smoothstep(actionSeconds, 0, first) * strength, burst: 1, strength };
  }

  const isHeld = actionSeconds < Math.max(at.at(-1) ?? 0, holdsUntil);

  return {
    charge: isHeld ? strength : 0,
    burst: Math.min((actionSeconds - last) / BURST_SECONDS, 1),
    strength,
  };
}
