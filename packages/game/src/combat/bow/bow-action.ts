import type { GroundPoint } from "../../geometry/shapes";
import type { ComboStep } from "../skills";
import { LEAP_SHOT, QUICK_SHOTS, RAIN_SHOT, shotTimingOf, SUN_SHOT } from "./bow-skills";

interface Underway {
  /** Steps since it started. */
  readonly steps: number;
}

/** What only the bow does. */
export type BowAction =
  | (Underway & { readonly kind: "shot"; readonly combo: ComboStep; readonly isQuick: boolean })
  | (Underway & { readonly kind: "arrowRain"; readonly target: GroundPoint })
  | (Underway & { readonly kind: "leapShot" })
  | (Underway & { readonly kind: "sunShot" })
  | (Underway & { readonly kind: "quickShots" });

const BOW_ACTIONS: ReadonlySet<string> = new Set<BowAction["kind"]>([
  "shot",
  "arrowRain",
  "leapShot",
  "sunShot",
  "quickShots",
]);

export function isBowAction(action: { readonly kind: string }): action is BowAction {
  return BOW_ACTIONS.has(action.kind);
}

/** The moments of one move, in seconds from its start. */
interface BowTiming {
  readonly seconds: number;
  /** From here on, a skill or a roll may take its place. */
  readonly cutAt: number;
  /** From here on, walking ends it. */
  readonly restsAt: number;
  /** From here on, the next shot may start. */
  readonly shootsAt: number;
}

export function bowTimingOf(action: BowAction): BowTiming {
  switch (action.kind) {
    case "shot": {
      const { seconds, restsAt } = shotTimingOf(action.combo, action.isQuick);

      return { seconds, cutAt: 0, restsAt, shootsAt: Infinity };
    }

    case "arrowRain": {
      const { seconds, releasesAt, restsAt } = RAIN_SHOT;

      return { seconds, cutAt: releasesAt, restsAt, shootsAt: restsAt };
    }

    case "leapShot": {
      const { seconds, landsAt, restsAt } = LEAP_SHOT;

      return { seconds, cutAt: landsAt, restsAt, shootsAt: landsAt };
    }

    case "sunShot": {
      const { seconds, releasesAt, restsAt } = SUN_SHOT;

      return { seconds, cutAt: releasesAt, restsAt, shootsAt: restsAt };
    }

    case "quickShots": {
      const { seconds, shootsAt } = QUICK_SHOTS;

      return { seconds, cutAt: 0, restsAt: shootsAt, shootsAt };
    }
  }
}
